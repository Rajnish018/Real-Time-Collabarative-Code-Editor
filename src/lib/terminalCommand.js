import path from "path";

const SHELL_META_RE = /[;&|`$<>\n\r]/;
const ALLOWED_COMMANDS = new Set([
  "help",
  "pwd",
  "cd",
  "ls",
  "dir",
  "cat",
  "head",
  "tail",
  "wc",
  "find",
  "grep",
  "echo",
  "node",
  "python",
  "python3",
  "gcc",
  "g++",
]);

export function parseTerminalCommand(rawCommand) {
  const input = typeof rawCommand === "string" ? rawCommand.trim() : "";
  if (!input) {
    return { ok: false, error: "Enter a command to execute." };
  }
  if (input.length > 512) {
    return { ok: false, error: "Command exceeds 512 character limit." };
  }
  if (SHELL_META_RE.test(input)) {
    return {
      ok: false,
      error:
        "Shell chaining and redirection operators (;, &, |, >, <, $, `) are not permitted. Run one workspace command at a time.",
    };
  }

  const tokens = [];
  let current = "";
  let quote = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }

  if (quote) {
    return { ok: false, error: "Unterminated quote in command." };
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  if (tokens.length === 0) {
    return { ok: false, error: "Enter a command to execute." };
  }

  const command = tokens[0];
  if (!ALLOWED_COMMANDS.has(command)) {
    return {
      ok: false,
      error: `Command '${command}' is not allowed. Type 'help' to see supported workspace commands.`,
    };
  }

  return {
    ok: true,
    command,
    args: tokens.slice(1),
  };
}

export function resolveConfinedPath(workDir, currentRelCwd = "", targetRel = ".") {
  const basePrefix = workDir.endsWith(path.sep) ? workDir : workDir + path.sep;
  const cleanCwd = String(currentRelCwd || "")
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "");
  const cwdAbs = cleanCwd ? path.resolve(workDir, cleanCwd) : workDir;

  if (cwdAbs !== workDir && !cwdAbs.startsWith(basePrefix)) {
    return { ok: false, error: "Working directory escapes workspace boundary." };
  }

  const requested = String(targetRel || ".").trim();
  if (!requested || requested === ".") {
    const rel = path.relative(workDir, cwdAbs).replace(/\\/g, "/");
    return { ok: true, absPath: cwdAbs, relPath: rel };
  }

  if (requested.startsWith("/")) {
    return { ok: false, error: "Absolute paths outside the workspace are blocked." };
  }

  const resolved = path.resolve(cwdAbs, requested);
  if (resolved !== workDir && !resolved.startsWith(basePrefix)) {
    return { ok: false, error: "Path escapes workspace boundary." };
  }

  const rel = path.relative(workDir, resolved).replace(/\\/g, "/");
  return { ok: true, absPath: resolved, relPath: rel };
}

export function sanitizeArgsForWorkspace(args, workDir, currentRelCwd) {
  for (const arg of args) {
    if (arg.startsWith("-")) continue;
    if (arg.includes("..") || arg.startsWith("/")) {
      const check = resolveConfinedPath(workDir, currentRelCwd, arg);
      if (!check.ok) {
        return check;
      }
    }
  }
  return { ok: true };
}
