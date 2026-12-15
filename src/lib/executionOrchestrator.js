import { spawn } from "child_process";
import crypto from "crypto";
import fs from "fs/promises";
import http from "http";
import net from "net";
import os from "os";
import path from "path";
import { detectProjectExecution } from "./projectDetector";
import { signSessionCapability } from "./executionAuth";

const VALID_PATH_RE = /^[a-zA-Z0-9._\-/]+$/;
const MAX_FILES = 100;
const MAX_FILE_BYTES = 150000;
const MAX_TOTAL_BYTES = 1500000;
const MAX_OUTPUT_BYTES = 128 * 1024;
const TERMINAL_TIMEOUT_MS = 30000;
const COMPILE_TIMEOUT_MS = 12000;
const LIVE_SERVER_IDLE_MS = 15 * 60 * 1000;
const CLEANUP_SWEEP_MS = 60 * 1000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".cjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
};

function getGlobalStore() {
  const key = "__ccExecutionSessions";
  if (!globalThis[key]) {
    globalThis[key] = new Map();
  }
  return globalThis[key];
}

function ensureCleanupInterval() {
  const key = "__ccExecutionCleanupInterval";
  if (!globalThis[key]) {
    const timer = setInterval(() => {
      const store = getGlobalStore();
      const now = Date.now();
      for (const [id, session] of store.entries()) {
        const age = now - session.lastTouchedAt;
        const maxAge =
          session.mode === "live-server"
            ? LIVE_SERVER_IDLE_MS
            : TERMINAL_TIMEOUT_MS * 4;
        if (age > maxAge) {
          stopExecutionSession(id, "Session expired due to inactivity").catch(() => {});
        }
      }
    }, CLEANUP_SWEEP_MS);
    timer.unref?.();
    globalThis[key] = timer;
  }
}

export function isSafeRelativePath(filePath) {
  return (
    typeof filePath === "string" &&
    filePath.length >= 1 &&
    filePath.length <= 240 &&
    VALID_PATH_RE.test(filePath) &&
    !filePath.includes("..") &&
    !filePath.startsWith("/") &&
    !filePath.endsWith("/") &&
    !filePath.includes("//")
  );
}

export function sanitizeWorkspaceFiles(rawFiles) {
  if (!Array.isArray(rawFiles)) {
    return { ok: false, error: "Expected an array of workspace files." };
  }
  if (rawFiles.length === 0 || rawFiles.length > MAX_FILES) {
    return {
      ok: false,
      error: `Provide between 1 and ${MAX_FILES} workspace files.`,
    };
  }

  let totalBytes = 0;
  const files = [];
  for (const item of rawFiles) {
    if (!item || item.kind === "folder") continue;
    const cleanPath = typeof item.path === "string" ? item.path.trim() : "";
    if (!isSafeRelativePath(cleanPath)) {
      return {
        ok: false,
        error: `Invalid file path: ${cleanPath || "(empty)"}`,
      };
    }
    if (
      cleanPath === "node_modules" ||
      cleanPath.startsWith("node_modules/") ||
      cleanPath.includes("/node_modules/") ||
      cleanPath === ".next" ||
      cleanPath.startsWith(".next/")
    ) {
      return {
        ok: false,
        error: `Reserved build path cannot be modified: ${cleanPath}`,
      };
    }
    const content = typeof item.content === "string" ? item.content : "";
    if (content.length > MAX_FILE_BYTES) {
      return {
        ok: false,
        error: `File ${cleanPath} exceeds 150 KB limit.`,
      };
    }
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return {
        ok: false,
        error: "Workspace size exceeds 1.5 MB execution limit.",
      };
    }
    files.push({ path: cleanPath, content });
  }

  if (files.length === 0) {
    return { ok: false, error: "No source files available to execute." };
  }
  return { ok: true, files };
}

export function allocateFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

function pushEvent(session, type, payload = {}) {
  const evt = {
    seq: ++session.seq,
    type,
    ts: Date.now(),
    ...payload,
  };
  session.events.push(evt);
  if (session.events.length > 500) {
    session.events.shift();
  }
  session.lastTouchedAt = Date.now();
  for (const listener of session.listeners) {
    try {
      listener(evt);
    } catch {
      // Ignore subscriber errors
    }
  }
  return evt;
}

export function subscribeSessionEvents(session, listener) {
  session.listeners.add(listener);
  return () => {
    session.listeners.delete(listener);
  };
}

function parseTerminalProblems(runtime, stderrText, workDir) {
  if (!stderrText) return [];
  const problems = [];
  const lines = stderrText.split("\n");
  const prefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;

  if (runtime === "c" || runtime === "cpp") {
    const gccRegex = /^(.+?):(\d+):(?:\d+:)?\s*(fatal error|error|warning):\s*(.+)$/;
    for (const line of lines) {
      const cleanLine = line.replaceAll(prefix, "");
      const m = cleanLine.match(gccRegex);
      if (m) {
        problems.push({
          filePath: m[1].replace(/^\.\//, ""),
          line: Number(m[2]) || null,
          message: `${m[3]}: ${m[4]}`,
        });
      }
      if (problems.length >= 25) break;
    }
  } else if (runtime === "python") {
    const pyRegex = /File "(.+?)", line (\d+)/g;
    let lastMatch = null;
    let m;
    while ((m = pyRegex.exec(stderrText)) !== null) {
      lastMatch = m;
    }
    if (lastMatch) {
      const lastLine = lines.filter(Boolean).slice(-1)[0] || "Python runtime error";
      problems.push({
        filePath: lastMatch[1].replaceAll(prefix, "").replace(/^\.\//, ""),
        line: Number(lastMatch[2]) || null,
        message: lastLine,
      });
    }
  } else if (runtime === "java") {
    const javaRegex = /^(.+\.java):(\d+):\s*(error|warning):\s*(.+)$/;
    for (const line of lines) {
      const cleanLine = line.replaceAll(prefix, "");
      const m = cleanLine.match(javaRegex);
      if (m) {
        problems.push({
          filePath: m[1].replace(/^\.\//, ""),
          line: Number(m[2]) || null,
          message: `${m[3]}: ${m[4]}`,
        });
      }
      if (problems.length >= 25) break;
    }
  }

  return problems;
}

async function writeFilesToWorkDir(workDir, files, options = {}) {
  const skipFiles = options.skipFiles || new Set();
  const prefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;
  const keepPaths = new Set(files.map((f) => f.path));

  for (const file of files) {
    if (skipFiles.has(file.path)) continue;
    const resolved = path.resolve(workDir, file.path);
    if (!resolved.startsWith(prefix)) continue;
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, file.content, "utf8");
  }

  async function pruneRemoved(dirAbs, relPrefix = "") {
    const entries = await fs.readdir(dirAbs, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".next" ||
        entry.name === ".cc-next-wrapped.mjs"
      ) {
        continue;
      }
      const abs = path.join(dirAbs, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (skipFiles.has(rel)) continue;
      if (entry.isDirectory()) {
        await pruneRemoved(abs, rel);
      } else if (!keepPaths.has(rel)) {
        await fs.unlink(abs).catch(() => {});
      }
    }
  }

  await pruneRemoved(workDir);
}

async function linkAppNodeModules(workDir) {
  const hostNodeModules = path.resolve(process.cwd(), "node_modules");
  const targetNodeModules = path.join(workDir, "node_modules");
  try {
    await fs.access(hostNodeModules);
    await fs.symlink(hostNodeModules, targetNodeModules, "dir").catch(() => {});
  } catch {
    // Ignore if unavailable
  }
}

function buildStaticHtmlServer(session) {
  const reloadClients = new Set();
  session.reloadStaticClients = () => {
    for (const res of reloadClients) {
      try {
        res.write(`data: reload\n\n`);
      } catch {
        reloadClients.delete(res);
      }
    }
  };

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      if (reqUrl.pathname === "/__cc_reload") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res.write("retry: 1000\n\n");
        reloadClients.add(res);
        req.on("close", () => reloadClients.delete(res));
        return;
      }

      let rel = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
      if (!rel || rel.endsWith("/")) rel += "index.html";
      const prefix = session.workDir.endsWith(path.sep)
        ? session.workDir
        : session.workDir + path.sep;
      let targetAbs = path.resolve(session.workDir, rel);
      if (!targetAbs.startsWith(prefix)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        res.end("Forbidden");
        return;
      }

      let stat = await fs.stat(targetAbs).catch(() => null);
      if (!stat || stat.isDirectory()) {
        if (!path.extname(rel)) {
          const fallbackHtml = path.resolve(session.workDir, "index.html");
          stat = await fs.stat(fallbackHtml).catch(() => null);
          if (stat && stat.isFile()) {
            targetAbs = fallbackHtml;
            rel = "index.html";
          }
        }
      }

      if (!stat || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end(`Not Found: ${rel}`);
        return;
      }

      const ext = path.extname(targetAbs).toLowerCase();
      const mime = MIME_TYPES[ext] || "application/octet-stream";
      const data = await fs.readFile(targetAbs);

      if (ext === ".html" || ext === ".htm") {
        const baseHref = `/api/preview/${encodeURIComponent(session.capability)}/`;
        const reloadSnippet = `<base href="${baseHref}" /><script>(function(){try{var es=new EventSource("${baseHref}__cc_reload");es.onmessage=function(e){if(e.data==="reload")location.reload();};}catch(_){}})();</script>`;
        let html = data.toString("utf8");
        if (/<head[^>]*>/i.test(html)) {
          html = html.replace(/<head([^>]*)>/i, `<head$1>${reloadSnippet}`);
        } else {
          html = `${reloadSnippet}${html}`;
        }
        res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-store" });
        res.end(html);
        return;
      }

      res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-store" });
      res.end(data);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(err?.message || "Static server error");
    }
  });

  return server;
}

function runSyncCommand({ cmd, args, cwd, env, timeoutMs }) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const child = spawn(cmd, args, {
      cwd,
      shell: false,
      env,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (c) => {
      if (stdout.length < MAX_OUTPUT_BYTES) stdout += c.toString("utf8");
    });
    child.stderr.on("data", (c) => {
      if (stderr.length < MAX_OUTPUT_BYTES) stderr += c.toString("utf8");
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: err.code === "ENOENT" ? 127 : 1,
        stdout,
        stderr:
          err.code === "ENOENT"
            ? `${cmd} is not installed in this container (${err.message}).`
            : err.message,
        durationMs: Date.now() - startedAt,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) {
        stderr += `\nTimed out after ${Math.round(timeoutMs / 1000)}s.`;
      }
      resolve({
        exitCode: code ?? (timedOut ? 124 : 1),
        stdout,
        stderr,
        durationMs: Date.now() - startedAt,
      });
    });

    child.stdin.end();
  });
}

function attachStreamingChild(session, child, startedAt, workDirPrefix) {
  session.child = child;
  let outputBytes = 0;

  const cleanText = (txt) =>
    txt.replaceAll(workDirPrefix, "").replaceAll(session.workDir, "/workspace");

  const timeoutTimer =
    session.mode === "terminal"
      ? setTimeout(() => {
          if (session.status === "running") {
            pushEvent(session, "stderr", {
              data: `\nProcess timed out after ${Math.round(
                TERMINAL_TIMEOUT_MS / 1000
              )}s.\n`,
            });
            try {
              child.kill("SIGKILL");
            } catch {
              // ignore
            }
          }
        }, TERMINAL_TIMEOUT_MS)
      : null;

  child.stdout?.on("data", (chunk) => {
    const raw = chunk.toString("utf8");
    outputBytes += raw.length;
    if (outputBytes <= MAX_OUTPUT_BYTES) {
      const cleaned = cleanText(raw);
      session.stdoutBuffer += cleaned;
      pushEvent(session, "stdout", { data: cleaned });
    }
  });

  child.stderr?.on("data", (chunk) => {
    const raw = chunk.toString("utf8");
    outputBytes += raw.length;
    if (outputBytes <= MAX_OUTPUT_BYTES) {
      const cleaned = cleanText(raw);
      session.stderrBuffer += cleaned;
      pushEvent(session, "stderr", { data: cleaned });
    }
  });

  child.on("error", (err) => {
    if (timeoutTimer) clearTimeout(timeoutTimer);
    const msg =
      err.code === "ENOENT"
        ? `Executable not found in container: ${err.message}`
        : err.message;
    session.status = "error";
    session.exitCode = err.code === "ENOENT" ? 127 : 1;
    pushEvent(session, "stderr", { data: `${msg}\n` });
    pushEvent(session, "status", {
      status: "error",
      exitCode: session.exitCode,
      error: msg,
    });
    pushEvent(session, "exit", {
      exitCode: session.exitCode,
      durationMs: Date.now() - startedAt,
      problems: parseTerminalProblems(
        session.runtime,
        session.stderrBuffer,
        session.workDir
      ),
    });
  });

  child.on("close", (code) => {
    if (timeoutTimer) clearTimeout(timeoutTimer);
    if (session.status === "stopped") {
      return;
    }
    const exitCode = code ?? 1;
    session.exitCode = exitCode;
    session.child = null;

    if (session.mode === "live-server") {
      session.status = exitCode === 0 ? "stopped" : "error";
      pushEvent(session, "status", {
        status: session.status,
        exitCode,
        error: exitCode !== 0 ? "Dev server exited unexpectedly." : "",
      });
    } else {
      session.status = exitCode === 0 ? "completed" : "error";
      const problems = parseTerminalProblems(
        session.runtime,
        session.stderrBuffer,
        session.workDir
      );
      pushEvent(session, "exit", {
        exitCode,
        durationMs: Date.now() - startedAt,
        problems,
      });
      pushEvent(session, "status", {
        status: session.status,
        exitCode,
      });
    }
  });
}

async function waitForHttpReady(port, probePath = "/", timeoutMs = 25000, session = null) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (session && (session.status === "stopped" || session.status === "error")) {
      return false;
    }
    try {
      const res = await fetch(`http://127.0.0.1:${port}${probePath}`, {
        method: "GET",
      });
      if (res.status < 500) {
        return true;
      }
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function startTerminalRunner(session, files) {
  const startedAt = Date.now();
  const workDir = session.workDir;
  const workDirPrefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;
  const env = {
    PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
    HOME: workDir,
    PYTHONPATH: workDir,
    LANG: "C.UTF-8",
    PYTHONUNBUFFERED: "1",
    NODE_PATH: path.join(workDir, "node_modules"),
  };

  const { runtime, entryPath } = session;
  pushEvent(session, "status", {
    status: "starting",
    runtime,
    mode: "terminal",
    entryPath,
  });

  if (runtime === "python") {
    const pyFiles = files.filter((f) => f.path.toLowerCase().endsWith(".py"));
    const target =
      pyFiles.find((f) => f.path === entryPath) ||
      pyFiles.find((f) => f.path === "src/main.py") ||
      pyFiles.find((f) => f.path === "main.py") ||
      pyFiles[0];
    if (!target) {
      throw new Error("No .py file found in workspace.");
    }
    session.status = "running";
    pushEvent(session, "status", { status: "running", entryPath: target.path });
    const child = spawn("python3", ["-u", target.path], {
      cwd: workDir,
      shell: false,
      env,
    });
    attachStreamingChild(session, child, startedAt, workDirPrefix);
    return;
  }

  if (runtime === "nodejs") {
    const jsFiles = files.filter((f) => /\.(js|mjs|cjs)$/i.test(f.path));
    const target =
      jsFiles.find((f) => f.path === entryPath) ||
      jsFiles.find((f) => f.path === "src/index.js") ||
      jsFiles.find((f) => f.path === "index.js") ||
      jsFiles[0];
    if (!target) {
      throw new Error("No Node.js entry script found in workspace.");
    }
    session.status = "running";
    pushEvent(session, "status", { status: "running", entryPath: target.path });
    const child = spawn("node", [target.path], {
      cwd: workDir,
      shell: false,
      env,
    });
    attachStreamingChild(session, child, startedAt, workDirPrefix);
    return;
  }

  if (runtime === "c" || runtime === "cpp") {
    const isCpp = runtime === "cpp";
    const exts = isCpp ? [".cpp", ".cc", ".cxx"] : [".c"];
    const sourceFiles = files.filter((f) =>
      exts.some((ext) => f.path.toLowerCase().endsWith(ext))
    );
    if (sourceFiles.length === 0) {
      throw new Error(
        isCpp ? "No .cpp source files found." : "No .c source files found."
      );
    }
    const compiler = isCpp ? "g++" : "gcc";
    const stdFlag = isCpp ? "-std=c++17" : "-std=c11";
    pushEvent(session, "stdout", {
      data: `$ ${compiler} ${stdFlag} ${sourceFiles.map((f) => f.path).join(" ")} -o main_bin\n`,
    });

    const compileRes = await runSyncCommand({
      cmd: compiler,
      args: [
        stdFlag,
        "-O2",
        "-Wall",
        "-I",
        "include",
        "-I",
        "src",
        "-o",
        "main_bin",
        ...sourceFiles.slice(0, 30).map((f) => f.path),
      ],
      cwd: workDir,
      env,
      timeoutMs: COMPILE_TIMEOUT_MS,
    });

    if (compileRes.stderr) {
      const cleanErr = compileRes.stderr.replaceAll(workDirPrefix, "");
      session.stderrBuffer += cleanErr;
      pushEvent(session, "stderr", { data: cleanErr });
    }

    if (compileRes.exitCode !== 0) {
      session.status = "error";
      session.exitCode = compileRes.exitCode;
      const problems = parseTerminalProblems(runtime, compileRes.stderr, workDir);
      pushEvent(session, "exit", {
        stage: "compile",
        exitCode: compileRes.exitCode,
        durationMs: compileRes.durationMs,
        problems,
      });
      pushEvent(session, "status", {
        status: "error",
        exitCode: compileRes.exitCode,
      });
      return;
    }

    session.status = "running";
    pushEvent(session, "status", { status: "running", entryPath: sourceFiles[0].path });
    const child = spawn(path.resolve(workDir, "main_bin"), [], {
      cwd: workDir,
      shell: false,
      env,
    });
    attachStreamingChild(session, child, startedAt, workDirPrefix);
    return;
  }

  if (runtime === "java") {
    const javaFiles = files.filter((f) => f.path.toLowerCase().endsWith(".java"));
    if (javaFiles.length === 0) {
      throw new Error("No .java source files found in workspace.");
    }
    const outDir = path.join(workDir, ".cc-java-out");
    await fs.mkdir(outDir, { recursive: true });
    pushEvent(session, "stdout", {
      data: `$ javac -d .cc-java-out ${javaFiles.map((f) => f.path).join(" ")}\n`,
    });

    const compileRes = await runSyncCommand({
      cmd: "javac",
      args: ["-d", ".cc-java-out", ...javaFiles.slice(0, 30).map((f) => f.path)],
      cwd: workDir,
      env,
      timeoutMs: COMPILE_TIMEOUT_MS,
    });

    if (compileRes.stderr) {
      const cleanErr = compileRes.stderr.replaceAll(workDirPrefix, "");
      session.stderrBuffer += cleanErr;
      pushEvent(session, "stderr", { data: cleanErr });
    }

    if (compileRes.exitCode !== 0) {
      session.status = "error";
      session.exitCode = compileRes.exitCode;
      const problems = parseTerminalProblems("java", compileRes.stderr, workDir);
      pushEvent(session, "exit", {
        stage: "compile",
        exitCode: compileRes.exitCode,
        durationMs: compileRes.durationMs,
        problems,
      });
      pushEvent(session, "status", {
        status: "error",
        exitCode: compileRes.exitCode,
      });
      return;
    }

    const mainFile =
      javaFiles.find((f) => /public\s+static\s+void\s+main\b/.test(f.content)) ||
      javaFiles.find((f) => f.path === entryPath) ||
      javaFiles[0];
    const pkgMatch = mainFile.content.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;/m);
    const className = path.basename(mainFile.path, ".java");
    const mainClass = pkgMatch ? `${pkgMatch[1]}.${className}` : className;

    session.status = "running";
    pushEvent(session, "status", { status: "running", entryPath: mainFile.path });
    const child = spawn("java", ["-cp", ".cc-java-out", mainClass], {
      cwd: workDir,
      shell: false,
      env,
    });
    attachStreamingChild(session, child, startedAt, workDirPrefix);
    return;
  }

  throw new Error(`Unsupported terminal runtime: ${runtime}`);
}

async function startLiveServerRunner(session) {
  const workDir = session.workDir;
  const workDirPrefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;
  const { runtime } = session;
  const port = await allocateFreePort();
  session.port = port;
  session.previewUrl = `/api/preview/${encodeURIComponent(session.capability)}/`;
  session.status = "starting";

  pushEvent(session, "status", {
    status: "starting",
    runtime,
    mode: "live-server",
    port,
    previewUrl: session.previewUrl,
  });

  if (runtime === "html") {
    const server = buildStaticHtmlServer(session);
    session.httpServer = server;
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    session.status = "ready";
    pushEvent(session, "stdout", {
      data: `[live-server] Serving static workspace on 127.0.0.1:${port}\n`,
    });
    pushEvent(session, "ready", {
      port,
      previewUrl: session.previewUrl,
      runtime,
    });
    return;
  }

  const baseEnv = {
    ...process.env,
    HOME: workDir,
    PORT: String(port),
    HOSTNAME: "127.0.0.1",
    BROWSER: "none",
    NEXT_TELEMETRY_DISABLED: "1",
  };

  if (runtime === "react-vite") {
    const basePath = `/api/preview/${encodeURIComponent(session.capability)}/`;
    const viteBin = path.resolve(process.cwd(), "node_modules", ".bin", "vite");
    let hasLocalViteConfig = false;
    for (const cfgName of [
      "vite.config.mjs",
      "vite.config.js",
      "vite.config.ts",
      "vite.config.mts",
    ]) {
      const exists = await fs
        .stat(path.join(workDir, cfgName))
        .then((s) => s.isFile())
        .catch(() => false);
      if (exists) {
        hasLocalViteConfig = true;
        break;
      }
    }

    if (!hasLocalViteConfig) {
      await fs.writeFile(
        path.join(workDir, "vite.config.mjs"),
        `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [react()] });
`,
        "utf8"
      );
    }

    pushEvent(session, "stdout", {
      data: `$ vite --host 127.0.0.1 --port ${port} --strictPort --base ${basePath}\n`,
    });

    const child = spawn(
      viteBin,
      [
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
        "--base",
        basePath,
      ],
      {
        cwd: workDir,
        shell: false,
        env: baseEnv,
      }
    );
    attachStreamingChild(session, child, Date.now(), workDirPrefix);

    const ready = await waitForHttpReady(port, basePath, 25000, session);
    if (!ready) {
      if (session.status !== "stopped") {
        session.status = "error";
        pushEvent(session, "status", {
          status: "error",
          error: "Vite dev server failed to become ready within 25s.",
        });
      }
      return;
    }

    session.status = "ready";
    pushEvent(session, "ready", {
      port,
      previewUrl: session.previewUrl,
      runtime,
    });
    return;
  }

  if (runtime === "nextjs") {
    const basePath = `/api/preview/${encodeURIComponent(session.capability)}`;
    const nextBin = path.resolve(process.cwd(), "node_modules", ".bin", "next");

    let userConfigFile = "";
    for (const candidate of ["next.config.mjs", "next.config.js"]) {
      const exists = await fs
        .stat(path.join(workDir, candidate))
        .then((s) => s.isFile())
        .catch(() => false);
      if (exists) {
        userConfigFile = candidate;
        break;
      }
    }

    if (userConfigFile) {
      await fs
        .rename(
          path.join(workDir, userConfigFile),
          path.join(workDir, `.cc-user-${userConfigFile}`)
        )
        .catch(() => {});
    }

    await fs.writeFile(
      path.join(workDir, "next.config.mjs"),
      `const nextConfig = {
  basePath: ${JSON.stringify(basePath)},
  images: { unoptimized: true },
};
export default nextConfig;
`,
      "utf8"
    );

    pushEvent(session, "stdout", {
      data: `$ next dev -H 127.0.0.1 -p ${port}\n`,
    });

    const child = spawn(nextBin, ["dev", "-H", "127.0.0.1", "-p", String(port)], {
      cwd: workDir,
      shell: false,
      env: baseEnv,
    });
    attachStreamingChild(session, child, Date.now(), workDirPrefix);

    const ready = await waitForHttpReady(port, `${basePath}/`, 45000, session);
    if (!ready) {
      if (session.status !== "stopped") {
        session.status = "error";
        pushEvent(session, "status", {
          status: "error",
          error: "Next.js dev server failed to become ready within 45s.",
        });
      }
      return;
    }

    session.status = "ready";
    pushEvent(session, "ready", {
      port,
      previewUrl: session.previewUrl,
      runtime,
    });
    return;
  }

  throw new Error(`Unsupported live-server runtime: ${runtime}`);
}

export async function createExecutionSession({
  ownerUid,
  roomId = "workspace",
  roomTemplate = "",
  activeFile = null,
  files = [],
  stdin = "",
}) {
  ensureCleanupInterval();
  const sanitized = sanitizeWorkspaceFiles(files);
  if (!sanitized.ok) {
    throw new Error(sanitized.error);
  }

  const detection = detectProjectExecution({
    files: sanitized.files.map((f) => ({ ...f, kind: "file" })),
    activeFile,
    roomTemplate,
  });

  const sessionId = crypto.randomUUID();
  const capability = signSessionCapability(sessionId, ownerUid);
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-exec-"));

  await writeFilesToWorkDir(workDir, sanitized.files);
  if (
    detection.runtime === "react-vite" ||
    detection.runtime === "nextjs" ||
    detection.runtime === "nodejs"
  ) {
    await linkAppNodeModules(workDir);
  }

  const session = {
    id: sessionId,
    capability,
    ownerUid,
    roomId,
    mode: detection.mode,
    runtime: detection.runtime,
    framework: detection.framework,
    label: detection.label,
    entryPath: detection.entryPath,
    reasons: detection.reasons,
    workDir,
    status: "starting",
    port: null,
    previewUrl: "",
    child: null,
    httpServer: null,
    reloadStaticClients: null,
    stdoutBuffer: "",
    stderrBuffer: "",
    exitCode: null,
    seq: 0,
    events: [],
    listeners: new Set(),
    createdAt: Date.now(),
    lastTouchedAt: Date.now(),
  };

  getGlobalStore().set(sessionId, session);

  if (detection.mode === "terminal") {
    startTerminalRunner(session, sanitized.files)
      .then(() => {
        if (stdin && session.child?.stdin?.writable) {
          session.child.stdin.write(String(stdin).slice(0, 16384));
          if (!String(stdin).endsWith("\n")) {
            session.child.stdin.write("\n");
          }
          session.child.stdin.end();
        }
      })
      .catch((err) => {
        session.status = "error";
        pushEvent(session, "stderr", { data: `${err?.message || "Execution error"}\n` });
        pushEvent(session, "status", {
          status: "error",
          error: err?.message || "Execution error",
        });
      });
  } else {
    startLiveServerRunner(session).catch((err) => {
      session.status = "error";
      pushEvent(session, "stderr", { data: `${err?.message || "Live Server error"}\n` });
      pushEvent(session, "status", {
        status: "error",
        error: err?.message || "Live Server error",
      });
    });
  }

  return session;
}

export function getExecutionSession(sessionId) {
  return getGlobalStore().get(sessionId) || null;
}

export async function syncExecutionSessionFiles(sessionId, files = []) {
  const session = getExecutionSession(sessionId);
  if (!session) {
    return { ok: false, error: "Execution session not found." };
  }
  const sanitized = sanitizeWorkspaceFiles(files);
  if (!sanitized.ok) {
    return { ok: false, error: sanitized.error };
  }

  const skipFiles =
    session.runtime === "nextjs"
      ? new Set(["next.config.mjs", "next.config.js"])
      : undefined;

  await writeFilesToWorkDir(session.workDir, sanitized.files, { skipFiles });
  session.lastTouchedAt = Date.now();
  if (session.runtime === "html" && session.reloadStaticClients) {
    session.reloadStaticClients();
  }
  pushEvent(session, "sync", { fileCount: sanitized.files.length });
  return { ok: true, fileCount: sanitized.files.length };
}

export function sendExecutionInput(sessionId, data = "", closeStdin = false) {
  const session = getExecutionSession(sessionId);
  if (!session || !session.child?.stdin) {
    return { ok: false, error: "No active stdin stream for this session." };
  }
  if (!session.child.stdin.writable) {
    return { ok: false, error: "Process stdin is closed." };
  }
  const text = String(data).slice(0, 16384);
  if (text) {
    session.child.stdin.write(text);
    pushEvent(session, "stdin", { data: text });
  }
  if (closeStdin) {
    session.child.stdin.end();
  }
  session.lastTouchedAt = Date.now();
  return { ok: true };
}

export async function stopExecutionSession(sessionId, reason = "Stopped by user") {
  const store = getGlobalStore();
  const session = store.get(sessionId);
  if (!session) return { ok: false };

  session.status = "stopped";
  pushEvent(session, "status", { status: "stopped", reason });

  if (session.child) {
    const child = session.child;
    session.child = null;
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (!child.killed) child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }, 800).unref?.();
  }

  if (session.httpServer) {
    await new Promise((resolve) => {
      session.httpServer.close(() => resolve());
    }).catch(() => {});
    session.httpServer = null;
  }

  for (const listener of session.listeners) {
    try {
      listener({ seq: ++session.seq, type: "closed", ts: Date.now() });
    } catch {
      // ignore
    }
  }
  session.listeners.clear();
  store.delete(sessionId);

  if (session.workDir) {
    await fs.rm(session.workDir, { recursive: true, force: true }).catch(() => {});
  }

  return { ok: true };
}
