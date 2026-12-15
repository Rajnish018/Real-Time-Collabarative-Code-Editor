export const COLLABORATOR_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f97316",
  "#84cc16",
];

export function getCollaboratorColor(uid) {
  if (!uid || typeof uid !== "string") return COLLABORATOR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return COLLABORATOR_COLORS[hash % COLLABORATOR_COLORS.length];
}

export const TEMPLATE_CATEGORIES = [
  { id: "all", label: "All Templates" },
  { id: "Web", label: "Web" },
  { id: "Frontend", label: "Frontend" },
  { id: "Backend", label: "Backend" },
  { id: "Programming", label: "Programming" },
];

export const PROJECT_TEMPLATES = {
  html: {
    id: "html",
    label: "HTML / CSS / JS",
    category: "Web",
    runtimeVersion: "HTML5 · ES2023",
    executionMode: "Live Server / Browser Preview",
    description: "Static web starter with modular CSS, ES modules, and live reload.",
    defaultLanguage: "html",
    defaultOpenPath: "index.html",
    entries: [
      { kind: "folder", path: "src", content: "" },
      {
        kind: "file",
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Web Workspace</title>
    <link rel="stylesheet" href="./src/styles.css" />
  </head>
  <body>
    <main class="container">
      <h1>HTML / CSS / JS Workspace</h1>
      <p>Edit <code>index.html</code>, <code>src/styles.css</code>, and <code>src/app.js</code> to update the live server preview.</p>
      <button id="ping-btn" type="button">Log Timestamp</button>
      <pre id="output"></pre>
    </main>
    <script type="module" src="./src/app.js"></script>
  </body>
</html>
`,
      },
      {
        kind: "file",
        path: "src/styles.css",
        content: `body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

.container {
  max-width: 560px;
  margin: 48px auto;
  padding: 24px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

button {
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

pre {
  margin-top: 16px;
  padding: 12px;
  background: #0f172a;
  color: #e2e8f0;
  border-radius: 8px;
  font-size: 12px;
}
`,
      },
      {
        kind: "file",
        path: "src/app.js",
        content: `const btn = document.getElementById("ping-btn");
const output = document.getElementById("output");

function renderTime() {
  const now = new Date().toLocaleTimeString();
  output.textContent = \`Last clicked at \${now}\`;
  console.log("Clicked at", now);
}

if (btn && output) {
  btn.addEventListener("click", renderTime);
  renderTime();
}
`,
      },
    ],
  },
  vanilla: {
    id: "vanilla",
    label: "Vanilla JavaScript",
    category: "Web",
    runtimeVersion: "ES2023 Browser",
    executionMode: "Live Server / Browser Preview",
    description: "Multi-module browser JavaScript workspace with DOM rendering.",
    defaultLanguage: "javascript",
    defaultOpenPath: "src/index.js",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "src/utils", content: "" },
      {
        kind: "file",
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Vanilla JS Workspace</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="./src/index.js"></script>
  </body>
</html>
`,
      },
      {
        kind: "file",
        path: "src/utils/helpers.js",
        content: `export function formatGreeting(name) {
  return \`Hello, \${name}! Workspace modules are linked.\`;
}

export function sum(values) {
  return values.reduce((acc, n) => acc + n, 0);
}
`,
      },
      {
        kind: "file",
        path: "src/index.js",
        content: `import { formatGreeting, sum } from "./utils/helpers.js";

const message = formatGreeting("Developer");
const total = sum([10, 20, 30, 40]);

console.log(message);
console.log("Calculated total:", total);

const root = document.getElementById("app") || document.body;
root.innerHTML = \`
  <div style="font-family: system-ui, sans-serif; padding: 32px; color: #0f172a;">
    <h2 style="margin: 0 0 8px;">\${message}</h2>
    <p style="margin: 0; color: #475569;">Calculated total: <strong>\${total}</strong></p>
  </div>
\`;
`,
      },
    ],
  },
  react: {
    id: "react",
    label: "React App",
    category: "Frontend",
    runtimeVersion: "React 19.1",
    executionMode: "Live Server / Browser Preview",
    description: "Multi-file React 19 workspace with components, CSS, and Vite HMR.",
    defaultLanguage: "javascript",
    defaultOpenPath: "src/App.jsx",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "src/components", content: "" },
      {
        kind: "file",
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>React Workspace</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`,
      },
      {
        kind: "file",
        path: "vite.config.mjs",
        content: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
`,
      },
      {
        kind: "file",
        path: "package.json",
        content: `{
  "name": "collaborative-react-app",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "dependencies": {
    "react": "19.1.0",
    "react-dom": "19.1.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.0.0"
  }
}
`,
      },
      {
        kind: "file",
        path: "src/styles.css",
        content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

.app-shell {
  max-width: 640px;
  margin: 40px auto;
  padding: 24px;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px;
}

.title {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
}

.subtitle {
  margin: 0 0 20px;
  font-size: 14px;
  color: #475569;
  line-height: 1.5;
}

.counter-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn {
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.btn-primary {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.count-value {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  min-width: 32px;
  text-align: center;
}
`,
      },
      {
        kind: "file",
        path: "src/components/Counter.jsx",
        content: `import { useState } from "react";

export default function Counter({ initial = 0, label = "Shared Counter" }) {
  const [count, setCount] = useState(initial);

  const updateCount = (next) => {
    setCount(next);
    console.log(\`\${label} updated to \${next}\`);
  };

  return (
    <div className="counter-row">
      <button
        type="button"
        className="btn"
        onClick={() => updateCount(count - 1)}
      >
        -1
      </button>
      <span className="count-value">{count}</span>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => updateCount(count + 1)}
      >
        +1
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => updateCount(initial)}
      >
        Reset
      </button>
    </div>
  );
}
`,
      },
      {
        kind: "file",
        path: "src/App.jsx",
        content: `import Counter from "./components/Counter";

export default function App() {
  return (
    <main className="app-shell">
      <section className="card">
        <h1 className="title">React Collaborative Workspace</h1>
        <p className="subtitle">
          Edit files across folders in the explorer and click Run to start the live preview server.
        </p>
        <Counter initial={1} label="Session counter" />
      </section>
    </main>
  );
}
`,
      },
      {
        kind: "file",
        path: "src/main.jsx",
        content: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";

const rootElement = document.getElementById("root");
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
      },
    ],
  },
  "vite-react": {
    id: "vite-react",
    label: "React + Vite",
    category: "Frontend",
    runtimeVersion: "Vite · React 19",
    executionMode: "Live Server / Browser Preview",
    description: "Vite dev server workspace with fast HMR, modular components, and CSS.",
    defaultLanguage: "javascript",
    defaultOpenPath: "src/App.jsx",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "src/components", content: "" },
      {
        kind: "file",
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Vite + React Workspace</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`,
      },
      {
        kind: "file",
        path: "vite.config.mjs",
        content: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
`,
      },
      {
        kind: "file",
        path: "package.json",
        content: `{
  "name": "vite-react-workspace",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "dependencies": {
    "react": "19.1.0",
    "react-dom": "19.1.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.0.0"
  }
}
`,
      },
      {
        kind: "file",
        path: "src/index.css",
        content: `:root {
  color-scheme: light;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

body {
  margin: 0;
  min-height: 100vh;
  background: #f1f5f9;
  color: #0f172a;
}

.shell {
  max-width: 720px;
  margin: 48px auto;
  padding: 0 20px;
}

.panel {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 24px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.metric {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  background: #f8fafc;
}

.btn {
  margin-top: 16px;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
`,
      },
      {
        kind: "file",
        path: "src/components/StatusCard.jsx",
        content: `export default function StatusCard({ title, value }) {
  return (
    <div className="metric">
      <div style={{ fontSize: "12px", color: "#64748b" }}>{title}</div>
      <div style={{ fontSize: "18px", fontWeight: 600, marginTop: "4px" }}>
        {value}
      </div>
    </div>
  );
}
`,
      },
      {
        kind: "file",
        path: "src/App.jsx",
        content: `import { useState } from "react";
import StatusCard from "./components/StatusCard";

export default function App() {
  const [ticks, setTicks] = useState(1);

  return (
    <main className="shell">
      <section className="panel">
        <h1 style={{ margin: "0 0 8px", fontSize: "20px" }}>
          React + Vite Live Server
        </h1>
        <p style={{ margin: 0, fontSize: "14px", color: "#475569" }}>
          Running with Vite dev server and Hot Module Replacement.
        </p>

        <div className="grid">
          <StatusCard title="Renderer" value="React 19" />
          <StatusCard title="HMR Updates" value={ticks} />
        </div>

        <button
          type="button"
          className="btn"
          onClick={() => setTicks((n) => n + 1)}
        >
          Increment state ({ticks})
        </button>
      </section>
    </main>
  );
}
`,
      },
      {
        kind: "file",
        path: "src/main.jsx",
        content: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
      },
    ],
  },
  nextjs: {
    id: "nextjs",
    label: "Next.js App",
    category: "Frontend",
    runtimeVersion: "Next.js 15 App Router",
    executionMode: "Live Server / Browser Preview",
    description: "App Router Next.js workspace running a dedicated dev server.",
    defaultLanguage: "javascript",
    defaultOpenPath: "app/page.js",
    entries: [
      { kind: "folder", path: "app", content: "" },
      {
        kind: "file",
        path: "package.json",
        content: `{
  "name": "nextjs-collab-workspace",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "15.5.6",
    "react": "19.1.0",
    "react-dom": "19.1.0"
  }
}
`,
      },
      {
        kind: "file",
        path: "next.config.mjs",
        content: `/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
`,
      },
      {
        kind: "file",
        path: "app/globals.css",
        content: `body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f8fafc;
  color: #0f172a;
}
`,
      },
      {
        kind: "file",
        path: "app/layout.js",
        content: `import "./globals.css";

export const metadata = {
  title: "Next.js Workspace",
  description: "Collaborative Next.js sandbox",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`,
      },
      {
        kind: "file",
        path: "app/page.js",
        content: `export default function HomePage() {
  return (
    <main style={{ maxWidth: 640, margin: "48px auto", padding: "0 20px" }}>
      <section
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          padding: 24,
        }}
      >
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>
          Next.js App Router Live Preview
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: "#475569", lineHeight: 1.5 }}>
          Served from a dedicated Next.js development server. Edit{" "}
          <code>app/page.js</code> to see updates in the preview pane.
        </p>
      </section>
    </main>
  );
}
`,
      },
    ],
  },
  nodejs: {
    id: "nodejs",
    label: "Node.js Runtime",
    category: "Backend",
    runtimeVersion: "Node.js 20 LTS",
    executionMode: "Integrated Terminal",
    description: "Server & CLI JavaScript workspace streaming stdout to Terminal.",
    defaultLanguage: "javascript",
    defaultOpenPath: "src/index.js",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "src/utils", content: "" },
      {
        kind: "file",
        path: "package.json",
        content: `{
  "name": "nodejs-collab-workspace",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js"
  }
}
`,
      },
      {
        kind: "file",
        path: "src/utils/math.js",
        content: `export function factorial(n) {
  let result = 1;
  for (let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
}
`,
      },
      {
        kind: "file",
        path: "src/index.js",
        content: `import { factorial } from "./utils/math.js";

console.log("Node.js Runtime Ready:", process.version);
for (const n of [4, 5, 6]) {
  console.log(\`factorial(\${n}) = \${factorial(n)}\`);
}
`,
      },
    ],
  },
  python: {
    id: "python",
    label: "Python 3",
    category: "Programming",
    runtimeVersion: "Python 3.x",
    executionMode: "Integrated Terminal",
    description: "Multi-file Python 3 workspace with interactive stdin & stdout.",
    defaultLanguage: "python",
    defaultOpenPath: "src/main.py",
    entries: [
      { kind: "folder", path: "src", content: "" },
      {
        kind: "file",
        path: "src/helpers.py",
        content: `def fibonacci(n: int) -> list[int]:
    seq = []
    a, b = 0, 1
    for _ in range(max(0, n)):
        seq.append(a)
        a, b = b, a + b
    return seq
`,
      },
      {
        kind: "file",
        path: "src/main.py",
        content: `from helpers import fibonacci


def main():
    nums = fibonacci(8)
    print("Python 3 Workspace Ready")
    print("Fibonacci sequence:", nums)
    print("Sum:", sum(nums))


if __name__ == "__main__":
    main()
`,
      },
    ],
  },
  cpp: {
    id: "cpp",
    label: "C++ (g++ 17)",
    category: "Programming",
    runtimeVersion: "g++ C++17",
    executionMode: "Integrated Terminal",
    description: "Multi-file C++17 workspace with headers and terminal output.",
    defaultLanguage: "cpp",
    defaultOpenPath: "src/main.cpp",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "include", content: "" },
      {
        kind: "file",
        path: "include/math_utils.hpp",
        content: `#pragma once
#include <numeric>
#include <vector>

inline int sum_values(const std::vector<int>& values) {
  return std::accumulate(values.begin(), values.end(), 0);
}
`,
      },
      {
        kind: "file",
        path: "src/main.cpp",
        content: `#include <iostream>
#include <vector>
#include "../include/math_utils.hpp"

int main() {
  std::vector<int> scores = {12, 24, 36, 48};
  std::cout << "C++17 Workspace Ready\\n";
  std::cout << "Total score: " << sum_values(scores) << "\\n";
  return 0;
}
`,
      },
    ],
  },
  c: {
    id: "c",
    label: "C (gcc 11)",
    category: "Programming",
    runtimeVersion: "gcc C11",
    executionMode: "Integrated Terminal",
    description: "Multi-file C11 workspace with headers and terminal output.",
    defaultLanguage: "c",
    defaultOpenPath: "src/main.c",
    entries: [
      { kind: "folder", path: "src", content: "" },
      { kind: "folder", path: "include", content: "" },
      {
        kind: "file",
        path: "include/utils.h",
        content: `#ifndef UTILS_H
#define UTILS_H

static inline int add_ints(int a, int b) {
  return a + b;
}

#endif
`,
      },
      {
        kind: "file",
        path: "src/main.c",
        content: `#include <stdio.h>
#include "../include/utils.h"

int main(void) {
  int result = add_ints(18, 24);
  printf("C11 Workspace Ready\\n");
  printf("18 + 24 = %d\\n", result);
  return 0;
}
`,
      },
    ],
  },
  java: {
    id: "java",
    label: "Java (OpenJDK)",
    category: "Programming",
    runtimeVersion: "Java 17+",
    executionMode: "Integrated Terminal",
    description: "Multi-class Java workspace compiled via javac and executed on JVM.",
    defaultLanguage: "java",
    defaultOpenPath: "src/Main.java",
    entries: [
      { kind: "folder", path: "src", content: "" },
      {
        kind: "file",
        path: "src/MathUtils.java",
        content: `public class MathUtils {
  public static int sumArray(int[] values) {
    int total = 0;
    for (int value : values) {
      total += value;
    }
    return total;
  }
}
`,
      },
      {
        kind: "file",
        path: "src/Main.java",
        content: `public class Main {
  public static void main(String[] args) {
    int[] values = {10, 20, 30, 40};
    System.out.println("Java Workspace Ready");
    System.out.println("Total: " + MathUtils.sumArray(values));
  }
}
`,
      },
    ],
  },
};

export function inferLanguageFromPath(filePath) {
  const lower = (filePath || "").toLowerCase();
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".java")) return "java";
  if (
    lower.endsWith(".cpp") ||
    lower.endsWith(".cc") ||
    lower.endsWith(".cxx") ||
    lower.endsWith(".hpp") ||
    lower.endsWith(".hh")
  ) {
    return "cpp";
  }
  if (lower.endsWith(".c") || lower.endsWith(".h")) return "c";
  if (lower.endsWith(".tsx")) return "tsx";
  if (lower.endsWith(".jsx")) return "jsx";
  if (lower.endsWith(".ts")) return "typescript";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".md")) return "markdown";
  return "javascript";
}

export function getMonacoLanguage(language) {
  if (language === "jsx") return "javascript";
  if (language === "tsx") return "typescript";
  return language || "javascript";
}

export function detectExecutionRuntime(activeFile, roomTemplate) {
  const lang = activeFile?.language;
  if (lang === "python" || lang === "c" || lang === "cpp" || lang === "java") {
    return lang;
  }
  if (
    roomTemplate === "python" ||
    roomTemplate === "c" ||
    roomTemplate === "cpp" ||
    roomTemplate === "java" ||
    roomTemplate === "nodejs"
  ) {
    return roomTemplate;
  }
  return "web";
}

export function normalizeFilePath(rawPath) {
  return String(rawPath || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
}

export function buildFileTree(entries) {
  const root = {
    name: "",
    path: "",
    kind: "folder",
    file: null,
    childrenMap: new Map(),
  };

  for (const entry of entries) {
    const cleanPath = normalizeFilePath(entry.path);
    if (!cleanPath) continue;
    const segments = cleanPath.split("/");
    let current = root;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const segPath = segments.slice(0, i + 1).join("/");
      const isLeaf = i === segments.length - 1;

      if (!current.childrenMap.has(seg)) {
        current.childrenMap.set(seg, {
          name: seg,
          path: segPath,
          kind: isLeaf ? entry.kind : "folder",
          file: isLeaf ? entry : null,
          childrenMap: new Map(),
        });
      } else if (isLeaf) {
        const existingNode = current.childrenMap.get(seg);
        existingNode.kind = entry.kind;
        existingNode.file = entry;
      }

      current = current.childrenMap.get(seg);
    }
  }

  function toSortedArray(node) {
    const nodes = Array.from(node.childrenMap.values()).map((child) => ({
      name: child.name,
      path: child.path,
      kind: child.kind,
      file: child.file,
      children: child.kind === "folder" ? toSortedArray(child) : [],
    }));
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) {
        return a.kind === "folder" ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
    return nodes;
  }

  return toSortedArray(root);
}
