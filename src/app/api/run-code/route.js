import { NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { getAuthenticatedUser } from "../../../lib/serverAuth";

export const runtime = "nodejs";

const ALLOWED_RUNTIMES = new Set(["c", "cpp", "python"]);
const VALID_PATH_RE = /^[a-zA-Z0-9._\-/]+$/;
const MAX_FILES = 50;
const MAX_FILE_BYTES = 100000;
const MAX_TOTAL_BYTES = 300000;
const MAX_STDIN_BYTES = 10000;
const MAX_OUTPUT_BYTES = 65536;
const COMPILE_TIMEOUT_MS = 8000;
const RUN_TIMEOUT_MS = 5000;

function isSafeRelativePath(filePath) {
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

async function verifyRequestAuth(request) {
  return getAuthenticatedUser(request);
}

function runSubprocess({ cmd, args, cwd, stdin = "", timeoutMs }) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let stdout = "";
    let stderr = "";
    let truncated = false;
    let timedOut = false;

    const child = spawn(cmd, args, {
      cwd,
      shell: false,
      env: {
        PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
        HOME: cwd,
        PYTHONPATH: cwd,
        LANG: "C.UTF-8",
        PYTHONUNBUFFERED: "1",
      },
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    const appendChunk = (target, chunk) => {
      const str = chunk.toString("utf8");
      if (target.length + str.length > MAX_OUTPUT_BYTES) {
        truncated = true;
        return target + str.slice(0, Math.max(0, MAX_OUTPUT_BYTES - target.length));
      }
      return target + str;
    };

    child.stdout.on("data", (chunk) => {
      stdout = appendChunk(stdout, chunk);
    });

    child.stderr.on("data", (chunk) => {
      stderr = appendChunk(stderr, chunk);
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        stdout,
        stderr: stderr || err.message,
        timedOut,
        truncated,
        durationMs: Date.now() - startedAt,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) {
        stderr += `${stderr ? "\n" : ""}Process timed out after ${Math.round(
          timeoutMs / 1000
        )}s.`;
      }
      if (truncated) {
        stderr += `${stderr ? "\n" : ""}[Output truncated at 64 KB]`;
      }
      resolve({
        exitCode: code ?? (timedOut ? 124 : 1),
        stdout,
        stderr,
        timedOut,
        truncated,
        durationMs: Date.now() - startedAt,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

function parseProblems(language, stderrText, workDir) {
  if (!stderrText) return [];
  const problems = [];
  const lines = stderrText.split("\n");
  const normalizedWorkDir = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;

  if (language === "c" || language === "cpp") {
    const gccRegex = /^(.+?):(\d+):(?:\d+:)?\s*(fatal error|error|warning):\s*(.+)$/;
    for (const line of lines) {
      const cleanLine = line.replace(normalizedWorkDir, "");
      const m = cleanLine.match(gccRegex);
      if (m) {
        problems.push({
          filePath: m[1].replace(/^\.\//, ""),
          line: Number(m[2]) || null,
          message: `${m[3]}: ${m[4]}`,
        });
      }
      if (problems.length >= 20) break;
    }
  } else if (language === "python") {
    const pyRegex = /File "(.+?)", line (\d+)/g;
    let lastMatch = null;
    let m;
    while ((m = pyRegex.exec(stderrText)) !== null) {
      lastMatch = m;
    }
    if (lastMatch) {
      const lastLine = lines.filter(Boolean).slice(-1)[0] || "Python execution error";
      problems.push({
        filePath: lastMatch[1].replace(normalizedWorkDir, "").replace(/^\.\//, ""),
        line: Number(lastMatch[2]) || null,
        message: lastLine,
      });
    }
  }

  return problems;
}

export async function POST(request) {
  const user = await verifyRequestAuth(request);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to run code." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const language = typeof body?.language === "string" ? body.language.trim() : "";
  if (!ALLOWED_RUNTIMES.has(language)) {
    return NextResponse.json(
      { error: "Unsupported runtime. Expected c, cpp, or python." },
      { status: 400 }
    );
  }

  const rawFiles = Array.isArray(body?.files) ? body.files : [];
  if (rawFiles.length === 0 || rawFiles.length > MAX_FILES) {
    return NextResponse.json(
      { error: `Provide between 1 and ${MAX_FILES} project files.` },
      { status: 400 }
    );
  }

  const stdin =
    typeof body?.stdin === "string" ? body.stdin.slice(0, MAX_STDIN_BYTES) : "";
  const requestedEntry =
    typeof body?.entryPath === "string" ? body.entryPath.trim() : "";

  let totalBytes = 0;
  const sanitizedFiles = [];
  for (const f of rawFiles) {
    if (!f || f.kind === "folder") continue;
    const cleanPath = typeof f.path === "string" ? f.path.trim() : "";
    if (!isSafeRelativePath(cleanPath)) {
      return NextResponse.json(
        { error: `Invalid file path: ${cleanPath || "(empty)"}` },
        { status: 400 }
      );
    }
    const content = typeof f.content === "string" ? f.content : "";
    if (content.length > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: `File ${cleanPath} exceeds 100 KB execution limit.` },
        { status: 400 }
      );
    }
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { error: "Total project size exceeds 300 KB execution limit." },
        { status: 400 }
      );
    }
    sanitizedFiles.push({ path: cleanPath, content });
  }

  if (sanitizedFiles.length === 0) {
    return NextResponse.json(
      { error: "No source files available to run." },
      { status: 400 }
    );
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-exec-"));
  const workDirPrefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;

  try {
    for (const file of sanitizedFiles) {
      const resolved = path.resolve(workDir, file.path);
      if (!resolved.startsWith(workDirPrefix)) {
        return NextResponse.json(
          { error: "Path escapes workspace boundary." },
          { status: 400 }
        );
      }
      await fs.mkdir(path.dirname(resolved), { recursive: true });
      await fs.writeFile(resolved, file.content, "utf8");
    }

    if (language === "python") {
      const pyFiles = sanitizedFiles.filter((f) => f.path.toLowerCase().endsWith(".py"));
      if (pyFiles.length === 0) {
        return NextResponse.json(
          { error: "No .py file found in workspace." },
          { status: 400 }
        );
      }
      const entry =
        pyFiles.find((f) => f.path === requestedEntry) ||
        pyFiles.find((f) => f.path === "src/main.py") ||
        pyFiles.find((f) => f.path === "main.py") ||
        pyFiles[0];

      const resolvedEntry = path.resolve(workDir, entry.path);
      if (!resolvedEntry.startsWith(workDirPrefix)) {
        return NextResponse.json({ error: "Invalid entry path." }, { status: 400 });
      }

      const runRes = await runSubprocess({
        cmd: "python3",
        args: ["-u", entry.path],
        cwd: workDir,
        stdin,
        timeoutMs: RUN_TIMEOUT_MS,
      });

      return NextResponse.json({
        stage: "run",
        entryPath: entry.path,
        exitCode: runRes.exitCode,
        stdout: runRes.stdout,
        stderr: runRes.stderr.replaceAll(workDirPrefix, ""),
        durationMs: runRes.durationMs,
        problems: parseProblems("python", runRes.stderr, workDir),
      });
    }

    // C or C++ compilation + execution
    const isCpp = language === "cpp";
    const sourceExts = isCpp ? [".cpp", ".cc", ".cxx"] : [".c"];
    const sourceFiles = sanitizedFiles.filter((f) =>
      sourceExts.some((ext) => f.path.toLowerCase().endsWith(ext))
    );

    if (sourceFiles.length === 0) {
      return NextResponse.json(
        {
          error: isCpp
            ? "No .cpp source files found in workspace."
            : "No .c source files found in workspace.",
        },
        { status: 400 }
      );
    }

    const compiler = isCpp ? "g++" : "gcc";
    const stdFlag = isCpp ? "-std=c++17" : "-std=c11";
    const compileArgs = [
      stdFlag,
      "-O2",
      "-Wall",
      "-I",
      "include",
      "-I",
      "src",
      "-o",
      "main_bin",
      ...sourceFiles.slice(0, 25).map((f) => f.path),
    ];

    const compileRes = await runSubprocess({
      cmd: compiler,
      args: compileArgs,
      cwd: workDir,
      timeoutMs: COMPILE_TIMEOUT_MS,
    });

    if (compileRes.exitCode !== 0) {
      const cleanErr = compileRes.stderr.replaceAll(workDirPrefix, "");
      return NextResponse.json({
        stage: "compile",
        entryPath: sourceFiles[0].path,
        exitCode: compileRes.exitCode,
        stdout: compileRes.stdout,
        stderr: cleanErr,
        durationMs: compileRes.durationMs,
        problems: parseProblems(language, compileRes.stderr, workDir),
      });
    }

    const binPath = path.resolve(workDir, "main_bin");
    const runRes = await runSubprocess({
      cmd: binPath,
      args: [],
      cwd: workDir,
      stdin,
      timeoutMs: RUN_TIMEOUT_MS,
    });

    return NextResponse.json({
      stage: "run",
      entryPath: sourceFiles[0].path,
      exitCode: runRes.exitCode,
      stdout: runRes.stdout,
      stderr: [compileRes.stderr, runRes.stderr]
        .filter(Boolean)
        .join("\n")
        .replaceAll(workDirPrefix, ""),
      durationMs: compileRes.durationMs + runRes.durationMs,
      problems: [],
    });
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
