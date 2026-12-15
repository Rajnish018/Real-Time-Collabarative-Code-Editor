import { NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { getAuthenticatedUser } from "../../../lib/serverAuth";
import {
  parseTerminalCommand,
  resolveConfinedPath,
  sanitizeArgsForWorkspace,
} from "../../../lib/terminalCommand";

export const runtime = "nodejs";

const VALID_PATH_RE = /^[a-zA-Z0-9._\-/]+$/;
const MAX_FILES = 60;
const MAX_FILE_BYTES = 100000;
const MAX_TOTAL_BYTES = 350000;
const MAX_OUTPUT_BYTES = 65536;
const COMMAND_TIMEOUT_MS = 8000;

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

function runSubprocess({ cmd, args, cwd, workDirRoot, timeoutMs = COMMAND_TIMEOUT_MS }) {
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
        HOME: workDirRoot,
        PYTHONPATH: workDirRoot,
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
        exitCode: 127,
        stdout,
        stderr: stderr || err.message,
        durationMs: Date.now() - startedAt,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) {
        stderr += `${stderr ? "\n" : ""}Command timed out after ${Math.round(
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
        durationMs: Date.now() - startedAt,
      });
    });

    child.stdin.end();
  });
}

const HELP_TEXT = [
  "Workspace Terminal (sandboxed project snapshot)",
  "Supported commands:",
  "  ls [path]         List files and folders",
  "  cd <dir>          Change working directory inside workspace",
  "  pwd               Print current virtual workspace directory",
  "  cat <file>        Print file contents",
  "  head / tail       Inspect start or end of a file",
  "  grep <pat> [path] Search text in workspace files",
  "  find [path]       List nested files",
  "  wc <file>         Count lines, words, bytes",
  "  node <file|-v>    Run Node.js against workspace JS files",
  "  python3 <file>    Run Python 3 against workspace PY files",
  "  gcc / g++         Check compiler or compile C/C++ files",
  "  clear             Clear terminal output",
].join("\n");

export async function POST(request) {
  const user = await verifyRequestAuth(request);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to run terminal commands." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = parseTerminalCommand(body?.command);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        exitCode: 2,
        stdout: "",
        stderr: parsed.error,
        cwd: typeof body?.cwd === "string" ? body.cwd : "",
        durationMs: 0,
      },
      { status: 200 }
    );
  }

  const rawFiles = Array.isArray(body?.files) ? body.files : [];
  if (rawFiles.length > MAX_FILES) {
    return NextResponse.json(
      { error: `Maximum ${MAX_FILES} files supported in terminal snapshot.` },
      { status: 400 }
    );
  }

  const sanitizedFiles = [];
  let totalBytes = 0;
  for (const f of rawFiles) {
    if (!f || f.kind === "folder") continue;
    const cleanPath = typeof f.path === "string" ? f.path.trim() : "";
    if (!isSafeRelativePath(cleanPath)) continue;
    const content = typeof f.content === "string" ? f.content : "";
    if (content.length > MAX_FILE_BYTES) continue;
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { error: "Total project size exceeds 350 KB terminal snapshot limit." },
        { status: 400 }
      );
    }
    sanitizedFiles.push({ path: cleanPath, content });
  }

  const requestedCwd = typeof body?.cwd === "string" ? body.cwd.trim() : "";

  if (parsed.command === "help") {
    return NextResponse.json({
      exitCode: 0,
      stdout: HELP_TEXT,
      stderr: "",
      cwd: requestedCwd,
      durationMs: 0,
    });
  }

  if (parsed.command === "echo") {
    return NextResponse.json({
      exitCode: 0,
      stdout: parsed.args.join(" "),
      stderr: "",
      cwd: requestedCwd,
      durationMs: 0,
    });
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-term-"));
  const workDirPrefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;

  try {
    for (const file of sanitizedFiles) {
      const resolved = path.resolve(workDir, file.path);
      if (!resolved.startsWith(workDirPrefix)) continue;
      await fs.mkdir(path.dirname(resolved), { recursive: true });
      await fs.writeFile(resolved, file.content, "utf8");
    }

    const cwdCheck = resolveConfinedPath(workDir, requestedCwd, ".");
    const effectiveCwd = cwdCheck.ok ? cwdCheck.absPath : workDir;
    const effectiveRelCwd = cwdCheck.ok ? cwdCheck.relPath : "";

    if (parsed.command === "pwd") {
      return NextResponse.json({
        exitCode: 0,
        stdout: effectiveRelCwd ? `/workspace/${effectiveRelCwd}` : "/workspace",
        stderr: "",
        cwd: effectiveRelCwd,
        durationMs: 0,
      });
    }

    if (parsed.command === "cd") {
      const target = parsed.args[0] || "";
      if (!target || target === "/" || target === "~") {
        return NextResponse.json({
          exitCode: 0,
          stdout: "",
          stderr: "",
          cwd: "",
          durationMs: 0,
        });
      }
      const nextCheck = resolveConfinedPath(workDir, effectiveRelCwd, target);
      if (!nextCheck.ok) {
        return NextResponse.json({
          exitCode: 1,
          stdout: "",
          stderr: nextCheck.error,
          cwd: effectiveRelCwd,
          durationMs: 0,
        });
      }
      const stat = await fs.stat(nextCheck.absPath).catch(() => null);
      if (!stat || !stat.isDirectory()) {
        return NextResponse.json({
          exitCode: 1,
          stdout: "",
          stderr: `cd: no such directory: ${target}`,
          cwd: effectiveRelCwd,
          durationMs: 0,
        });
      }
      return NextResponse.json({
        exitCode: 0,
        stdout: "",
        stderr: "",
        cwd: nextCheck.relPath,
        durationMs: 0,
      });
    }

    const argsCheck = sanitizeArgsForWorkspace(parsed.args, workDir, effectiveRelCwd);
    if (!argsCheck.ok) {
      return NextResponse.json({
        exitCode: 1,
        stdout: "",
        stderr: argsCheck.error,
        cwd: effectiveRelCwd,
        durationMs: 0,
      });
    }

    // Block inline code flags with host escape helpers or sensitive operations while allowing normal execution
    const cmd = parsed.command === "dir" ? "ls" : parsed.command === "python" ? "python3" : parsed.command;
    const finalArgs = parsed.command === "dir" ? ["-la", ...parsed.args] : parsed.args;

    const res = await runSubprocess({
      cmd,
      args: finalArgs,
      cwd: effectiveCwd,
      workDirRoot: workDir,
    });

    const cleanStdout = res.stdout.replaceAll(workDirPrefix, "").replaceAll(workDir, "/workspace");
    const cleanStderr = res.stderr.replaceAll(workDirPrefix, "").replaceAll(workDir, "/workspace");

    return NextResponse.json({
      exitCode: res.exitCode,
      stdout: cleanStdout,
      stderr: cleanStderr,
      cwd: effectiveRelCwd,
      durationMs: res.durationMs,
    });
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
