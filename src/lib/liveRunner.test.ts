import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLivePreview,
  parsePackageDependencies,
  resolveBarePackageSpec,
} from "./liveRunner.js";

test("parsePackageDependencies extracts and normalizes dependency versions", () => {
  const pkgJson = JSON.stringify({
    name: "demo",
    dependencies: {
      react: "^19.1.0",
      "lucide-react": "~1.4.0",
      clsx: "2.1.1",
    },
    devDependencies: {
      "invalid space": "1.0.0",
    },
  });

  const deps = parsePackageDependencies(pkgJson);
  assert.equal(deps.react, "19.1.0");
  assert.equal(deps["lucide-react"], "1.4.0");
  assert.equal(deps.clsx, "2.1.1");
  assert.equal(deps["invalid space"], undefined);
});

test("resolveBarePackageSpec maps scoped, versioned, and subpath imports", () => {
  const depMap = { "lucide-react": "1.91.0", "@tanstack/react-table": "8.20.0" };
  assert.equal(
    resolveBarePackageSpec("lucide-react", depMap),
    "https://esm.sh/lucide-react@1.91.0?deps=react@19.1.0,react-dom@19.1.0"
  );
  assert.equal(
    resolveBarePackageSpec("@tanstack/react-table", depMap),
    "https://esm.sh/@tanstack/react-table@8.20.0?deps=react@19.1.0,react-dom@19.1.0"
  );
  assert.equal(
    resolveBarePackageSpec("lodash/debounce", {}),
    "https://esm.sh/lodash/debounce?deps=react@19.1.0,react-dom@19.1.0"
  );
  assert.equal(resolveBarePackageSpec("javascript:alert(1)", {}), null);
});

test("buildLivePreview compiles multi-file React TSX/JSX with CSS and captures errors cleanly", () => {
  const okResult = buildLivePreview({
    template: "react",
    runId: 7,
    files: [
      { kind: "file", path: "package.json", content: '{"dependencies":{"clsx":"2.1.1"}}' },
      { kind: "file", path: "src/styles.css", content: ".box { color: red; }" },
      {
        kind: "file",
        path: "src/App.tsx",
        content: `import "./styles.css";\nimport clsx from "clsx";\nexport default function App() { return <div className={clsx("box")}>Hi</div>; }`,
      },
      {
        kind: "file",
        path: "src/main.tsx",
        content: `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);`,
      },
    ] as any,
  });

  assert.equal(okResult.compileErrors.length, 0);
  assert.equal(okResult.moduleCount, 2);
  assert.equal(okResult.cssCount, 1);
  assert.deepEqual(okResult.entryPaths, ["src/main.tsx"]);
  assert.ok(okResult.htmlDoc.includes("https://esm.sh/clsx@2.1.1"));
  assert.ok(okResult.htmlDoc.includes("codecollab-preview"));

  const errResult = buildLivePreview({
    template: "react",
    runId: 8,
    files: [
      {
        kind: "file",
        path: "src/App.jsx",
        content: `export default function App() { return <div><span>broken</div>; }`,
      },
    ] as any,
  });

  assert.equal(errResult.compileErrors.length, 1);
  assert.equal(errResult.compileErrors[0].filePath, "src/App.jsx");
  assert.ok(errResult.htmlDoc.includes("compile-failed"));
});
