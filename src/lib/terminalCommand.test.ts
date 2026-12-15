import test from "node:test";
import assert from "node:assert/strict";
import path from "path";
import {
  parseTerminalCommand,
  resolveConfinedPath,
  sanitizeArgsForWorkspace,
} from "./terminalCommand.js";

test("parseTerminalCommand parses quoted commands and rejects shell operators", () => {
  const valid = parseTerminalCommand('python3 "src/main.py"');
  assert.equal(valid.ok, true);
  assert.equal(valid.command, "python3");
  assert.deepEqual(valid.args, ["src/main.py"]);

  const chained = parseTerminalCommand("ls && rm -rf /");
  assert.equal(chained.ok, false);

  const blocked = parseTerminalCommand("curl https://example.com");
  assert.equal(blocked.ok, false);

  const piped = parseTerminalCommand("cat src/App.jsx | grep App");
  assert.equal(piped.ok, false);
});

test("resolveConfinedPath and sanitizeArgsForWorkspace block directory escapes", () => {
  const root = path.resolve("/tmp/cc-term-test");
  const okSub = resolveConfinedPath(root, "src", "../package.json");
  assert.equal(okSub.ok, true);
  assert.equal(okSub.relPath, "package.json");

  const escape = resolveConfinedPath(root, "src", "../../etc/passwd");
  assert.equal(escape.ok, false);

  const absBlocked = resolveConfinedPath(root, "", "/etc/passwd");
  assert.equal(absBlocked.ok, false);

  const badArg = sanitizeArgsForWorkspace(["../../secret"], root, "src");
  assert.equal(badArg.ok, false);
});
