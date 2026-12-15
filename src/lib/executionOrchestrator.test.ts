import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeWorkspaceFiles,
  allocateFreePort,
  createExecutionSession,
  sendExecutionInput,
  syncExecutionSessionFiles,
  stopExecutionSession,
  subscribeSessionEvents,
} from "./executionOrchestrator.js";
import { PROJECT_TEMPLATES } from "./projectTemplates.js";

function waitForSessionEvent(
  session: any,
  predicate: (evt: any) => boolean,
  timeoutMs = 15000
): Promise<any> {
  return new Promise((resolve, reject) => {
    for (const evt of session.events) {
      if (predicate(evt)) {
        resolve(evt);
        return;
      }
    }
    const timer = setTimeout(() => {
      unsub();
      reject(new Error(`Timed out after ${timeoutMs}ms waiting for event`));
    }, timeoutMs);
    const unsub = subscribeSessionEvents(session, (evt: any) => {
      if (predicate(evt)) {
        clearTimeout(timer);
        unsub();
        resolve(evt);
      }
    });
  });
}

test("sanitizeWorkspaceFiles blocks traversal and node_modules writes", () => {
  const bad1 = sanitizeWorkspaceFiles([
    { kind: "file", path: "../etc/passwd", content: "" },
  ]);
  assert.equal(bad1.ok, false);

  const bad2 = sanitizeWorkspaceFiles([
    { kind: "file", path: "node_modules/evil/index.js", content: "" },
  ]);
  assert.equal(bad2.ok, false);

  const good = sanitizeWorkspaceFiles([
    { kind: "file", path: "src/main.py", content: "print(1)" },
  ]);
  assert.equal(good.ok, true);
  assert.equal(good.files?.length, 1);
});

test("allocateFreePort returns a usable ephemeral TCP port", async () => {
  const port = await allocateFreePort();
  assert.equal(typeof port, "number");
  assert.ok(port >= 1024 && port <= 65535);
});

test("executes Node.js interactively with streaming stdout and stdin", async () => {
  const session = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "nodejs",
    files: [
      {
        kind: "file",
        path: "src/index.js",
        content: `process.stdin.setEncoding("utf8");
console.log("READY");
process.stdin.once("data", (chunk) => {
  console.log("ECHO:" + chunk.trim());
  process.exit(0);
});`,
      },
    ] as any,
  });

  try {
    await waitForSessionEvent(
      session,
      (e) => e.type === "stdout" && e.data.includes("READY"),
      8000
    );
    const sent = sendExecutionInput(session.id, "hello-node\n", true);
    assert.equal(sent.ok, true);
    const exitEvt = await waitForSessionEvent(
      session,
      (e) => e.type === "exit",
      8000
    );
    assert.equal(exitEvt.exitCode, 0);
    assert.ok(session.stdoutBuffer.includes("ECHO:hello-node"));
  } finally {
    await stopExecutionSession(session.id);
  }
});

test("executes Python 3 multi-file workspace", async () => {
  const session = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "python",
    files: PROJECT_TEMPLATES.python.entries as any,
  });
  try {
    const exitEvt = await waitForSessionEvent(
      session,
      (e) => e.type === "exit",
      8000
    );
    assert.equal(exitEvt.exitCode, 0);
    assert.ok(session.stdoutBuffer.includes("Python 3 Workspace Ready"));
    assert.ok(session.stdoutBuffer.includes("Sum: 33"));
  } finally {
    await stopExecutionSession(session.id);
  }
});

test("compiles and executes C and C++ multi-file workspaces", async () => {
  const cSession = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "c",
    files: PROJECT_TEMPLATES.c.entries as any,
  });
  try {
    const cExit = await waitForSessionEvent(cSession, (e) => e.type === "exit", 12000);
    assert.equal(cExit.exitCode, 0);
    assert.ok(cSession.stdoutBuffer.includes("18 + 24 = 42"));
  } finally {
    await stopExecutionSession(cSession.id);
  }

  const cppSession = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "cpp",
    files: PROJECT_TEMPLATES.cpp.entries as any,
  });
  try {
    const cppExit = await waitForSessionEvent(cppSession, (e) => e.type === "exit", 12000);
    assert.equal(cppExit.exitCode, 0);
    assert.ok(cppSession.stdoutBuffer.includes("Total score: 120"));
  } finally {
    await stopExecutionSession(cppSession.id);
  }
});

test("reports honest error when javac/java JDK is missing on container", async () => {
  const session = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "java",
    files: PROJECT_TEMPLATES.java.entries as any,
  });
  try {
    const exitEvt = await waitForSessionEvent(session, (e) => e.type === "exit", 8000);
    assert.notEqual(exitEvt.exitCode, 0);
    assert.ok(session.stderrBuffer.includes("javac"));
  } finally {
    await stopExecutionSession(session.id);
  }
});

test("starts static HTML live server, serves updated files, and cleans up on stop", async () => {
  const session = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "html",
    files: PROJECT_TEMPLATES.html.entries as any,
  });
  try {
    const ready = await waitForSessionEvent(session, (e) => e.type === "ready", 8000);
    assert.ok(ready.port > 0);
    const res1 = await fetch(`http://127.0.0.1:${ready.port}/index.html`);
    assert.equal(res1.status, 200);
    const html1 = await res1.text();
    assert.ok(html1.includes("HTML / CSS / JS Workspace"));

    await syncExecutionSessionFiles(session.id, [
      { kind: "file", path: "index.html", content: "<h1>Updated Live Sync</h1>" },
    ]);
    const res2 = await fetch(`http://127.0.0.1:${ready.port}/index.html`);
    const html2 = await res2.text();
    assert.ok(html2.includes("Updated Live Sync"));
  } finally {
    await stopExecutionSession(session.id);
  }
});

test("starts React + Vite dev server and serves app through capability base path", async () => {
  const session = await createExecutionSession({
    ownerUid: "test-user",
    roomTemplate: "vite-react",
    files: PROJECT_TEMPLATES["vite-react"].entries as any,
  });
  try {
    const ready = await waitForSessionEvent(session, (e) => e.type === "ready", 20000);
    assert.ok(ready.port > 0);
    const baseUrl = `http://127.0.0.1:${ready.port}/api/preview/${encodeURIComponent(session.capability)}/`;
    const res = await fetch(baseUrl);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('id="root"'));
  } finally {
    await stopExecutionSession(session.id);
  }
});
