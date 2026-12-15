import test from "node:test";
import assert from "node:assert/strict";
import { detectProjectExecution, isTerminalMode, isLiveServerMode } from "./projectDetector.js";
import { PROJECT_TEMPLATES } from "./projectTemplates.js";

test("detects React + Vite projects from template and package.json", () => {
  const det = detectProjectExecution({
    files: PROJECT_TEMPLATES["vite-react"].entries as any,
    roomTemplate: "vite-react",
  });
  assert.equal(det.mode, "live-server");
  assert.equal(det.runtime, "react-vite");
  assert.equal(isLiveServerMode(det), true);
  assert.equal(isTerminalMode(det), false);
});

test("detects Next.js projects from package.json and next.config.mjs", () => {
  const det = detectProjectExecution({
    files: PROJECT_TEMPLATES.nextjs.entries as any,
    roomTemplate: "nextjs",
  });
  assert.equal(det.mode, "live-server");
  assert.equal(det.runtime, "nextjs");
});

test("detects static HTML/CSS/JS projects as live-server", () => {
  const det = detectProjectExecution({
    files: PROJECT_TEMPLATES.html.entries as any,
    roomTemplate: "html",
  });
  assert.equal(det.mode, "live-server");
  assert.equal(det.runtime, "html");
});

test("detects Node.js CLI/server project as terminal mode", () => {
  const det = detectProjectExecution({
    files: PROJECT_TEMPLATES.nodejs.entries as any,
    roomTemplate: "nodejs",
  });
  assert.equal(det.mode, "terminal");
  assert.equal(det.runtime, "nodejs");
  assert.equal(det.entryPath, "src/index.js");
});

test("detects Python, C, C++, and Java projects in terminal mode", () => {
  assert.equal(
    detectProjectExecution({ files: PROJECT_TEMPLATES.python.entries as any, roomTemplate: "python" }).runtime,
    "python"
  );
  assert.equal(
    detectProjectExecution({ files: PROJECT_TEMPLATES.c.entries as any, roomTemplate: "c" }).runtime,
    "c"
  );
  assert.equal(
    detectProjectExecution({ files: PROJECT_TEMPLATES.cpp.entries as any, roomTemplate: "cpp" }).runtime,
    "cpp"
  );
  assert.equal(
    detectProjectExecution({ files: PROJECT_TEMPLATES.java.entries as any, roomTemplate: "java" }).runtime,
    "java"
  );
});

test("detects configured custom dev port in Next.js or Vite scripts", () => {
  const det = detectProjectExecution({
    files: [
      {
        kind: "file",
        path: "package.json",
        content: JSON.stringify({
          scripts: { dev: "next dev -p 4123" },
          dependencies: { next: "15.5.6" },
        }),
      },
      { kind: "file", path: "app/page.js", content: "export default function P(){return null}" },
    ] as any,
  });
  assert.equal(det.portConfigHint, 4123);
});
