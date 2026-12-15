import { normalizeFilePath } from "./projectTemplates";

function parsePackageJson(files) {
  const pkgFile = files.find(
    (f) => f && f.kind === "file" && normalizeFilePath(f.path) === "package.json"
  );
  if (!pkgFile || typeof pkgFile.content !== "string") {
    return null;
  }
  try {
    const parsed = JSON.parse(pkgFile.content);
    const deps = {
      ...(parsed?.dependencies && typeof parsed.dependencies === "object"
        ? parsed.dependencies
        : {}),
      ...(parsed?.devDependencies && typeof parsed.devDependencies === "object"
        ? parsed.devDependencies
        : {}),
    };
    const scripts =
      parsed?.scripts && typeof parsed.scripts === "object" ? parsed.scripts : {};
    return {
      raw: parsed,
      deps,
      scripts,
      main: typeof parsed?.main === "string" ? parsed.main : "",
    };
  } catch {
    return null;
  }
}

function findFirstPath(files, candidates) {
  const fileSet = new Set(
    files
      .filter((f) => f && f.kind === "file")
      .map((f) => normalizeFilePath(f.path))
  );
  for (const candidate of candidates) {
    if (fileSet.has(candidate)) return candidate;
  }
  return "";
}

function extractPortFromScript(scriptStr) {
  if (typeof scriptStr !== "string") return null;
  const match = scriptStr.match(/(?:-p|--port)[=\s]+(\d{2,5})/i);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1024 && num <= 65535 ? num : null;
}

export function detectProjectExecution({
  files = [],
  activeFile = null,
  roomTemplate = "",
} = {}) {
  const fileOnly = Array.isArray(files)
    ? files.filter((f) => f && f.kind === "file")
    : [];
  const paths = fileOnly.map((f) => normalizeFilePath(f.path)).filter(Boolean);
  const lowerPaths = paths.map((p) => p.toLowerCase());
  const pkg = parsePackageJson(fileOnly);
  const activePath = activeFile?.path ? normalizeFilePath(activeFile.path) : "";
  const activeLower = activePath.toLowerCase();
  const reasons = [];

  const hasViteConfig = lowerPaths.some((p) =>
    /(?:^|\/)vite\.config\.(js|mjs|cjs|ts|mts)$/.test(p)
  );
  const hasNextConfig = lowerPaths.some((p) =>
    /(?:^|\/)next\.config\.(js|mjs|ts|cjs)$/.test(p)
  );
  const hasNextAppOrPages =
    lowerPaths.some((p) => /^(?:src\/)?app\/(?:page|layout)\.(js|jsx|ts|tsx)$/.test(p)) ||
    lowerPaths.some((p) => /^(?:src\/)?pages\/_app\.(js|jsx|ts|tsx)$/.test(p));
  const hasIndexHtml = lowerPaths.includes("index.html");

  const hasNextDep = Boolean(pkg?.deps?.next);
  const hasViteDep = Boolean(pkg?.deps?.vite);
  const hasReactDep = Boolean(pkg?.deps?.react || pkg?.deps?.["react-dom"]);
  const hasJsxOrTsx = lowerPaths.some(
    (p) => p.endsWith(".jsx") || p.endsWith(".tsx")
  );

  if (activeLower.endsWith(".java")) {
    return {
      mode: "terminal",
      runtime: "java",
      label: "Java (OpenJDK)",
      framework: "Java",
      entryPath: activePath,
      portConfigHint: null,
      reasons: ["Active file has .java extension"],
    };
  }
  if (
    activeLower.endsWith(".cpp") ||
    activeLower.endsWith(".cc") ||
    activeLower.endsWith(".cxx") ||
    activeLower.endsWith(".hpp") ||
    activeLower.endsWith(".hh")
  ) {
    const cppEntry =
      (activeLower.endsWith(".hpp") || activeLower.endsWith(".hh")
        ? findFirstPath(fileOnly, ["src/main.cpp", "main.cpp"])
        : activePath) ||
      paths.find((p) => p.toLowerCase().endsWith(".cpp")) ||
      activePath;
    return {
      mode: "terminal",
      runtime: "cpp",
      label: "C++ (g++ 17)",
      framework: "C++17",
      entryPath: cppEntry,
      portConfigHint: null,
      reasons: ["Active file uses C++ source/header extension"],
    };
  }
  if (activeLower.endsWith(".c") || activeLower.endsWith(".h")) {
    const isCppProject = lowerPaths.some(
      (p) => p.endsWith(".cpp") || p.endsWith(".cc") || p.endsWith(".cxx")
    );
    if (isCppProject && activeLower.endsWith(".h")) {
      const cppEntry =
        findFirstPath(fileOnly, ["src/main.cpp", "main.cpp"]) ||
        paths.find((p) => p.toLowerCase().endsWith(".cpp")) ||
        activePath;
      return {
        mode: "terminal",
        runtime: "cpp",
        label: "C++ (g++ 17)",
        framework: "C++17",
        entryPath: cppEntry,
        portConfigHint: null,
        reasons: ["Header inside C++ project"],
      };
    }
    const cEntry =
      (activeLower.endsWith(".h")
        ? findFirstPath(fileOnly, ["src/main.c", "main.c"])
        : activePath) ||
      paths.find((p) => p.toLowerCase().endsWith(".c")) ||
      activePath;
    return {
      mode: "terminal",
      runtime: "c",
      label: "C (gcc 11)",
      framework: "C11",
      entryPath: cEntry,
      portConfigHint: null,
      reasons: ["Active file uses C source/header extension"],
    };
  }
  if (activeLower.endsWith(".py")) {
    return {
      mode: "terminal",
      runtime: "python",
      label: "Python 3",
      framework: "Python 3",
      entryPath: activePath,
      portConfigHint: null,
      reasons: ["Active file has .py extension"],
    };
  }

  if (hasNextDep || hasNextConfig || (hasNextAppOrPages && !hasViteDep && !hasViteConfig)) {
    if (hasNextDep) reasons.push("package.json declares next");
    if (hasNextConfig) reasons.push("next.config.* detected");
    if (hasNextAppOrPages) reasons.push("Next.js App/Pages entry detected");
    const entryPath =
      findFirstPath(fileOnly, [
        "src/app/page.tsx",
        "src/app/page.jsx",
        "src/app/page.js",
        "app/page.tsx",
        "app/page.jsx",
        "app/page.js",
        "pages/index.tsx",
        "pages/index.jsx",
        "pages/index.js",
      ]) ||
      activePath ||
      paths[0] ||
      "app/page.js";
    return {
      mode: "live-server",
      runtime: "nextjs",
      label: "Next.js Dev Server",
      framework: "Next.js",
      entryPath,
      portConfigHint: extractPortFromScript(pkg?.scripts?.dev),
      reasons,
    };
  }

  if (
    hasViteDep ||
    hasViteConfig ||
    hasReactDep ||
    hasJsxOrTsx ||
    roomTemplate === "vite-react" ||
    roomTemplate === "react"
  ) {
    if (hasViteDep) reasons.push("package.json declares vite");
    if (hasViteConfig) reasons.push("vite.config.* detected");
    if (hasReactDep) reasons.push("package.json declares react");
    if (hasJsxOrTsx) reasons.push("JSX/TSX components detected");
    if (reasons.length === 0 && roomTemplate) {
      reasons.push(`Workspace template is ${roomTemplate}`);
    }
    const entryPath =
      findFirstPath(fileOnly, [
        "src/main.tsx",
        "src/main.jsx",
        "src/App.tsx",
        "src/App.jsx",
        "index.html",
      ]) ||
      activePath ||
      paths[0] ||
      "src/App.jsx";
    return {
      mode: "live-server",
      runtime: "react-vite",
      label: "React + Vite",
      framework: "Vite + React",
      entryPath,
      portConfigHint: extractPortFromScript(pkg?.scripts?.dev),
      reasons,
    };
  }

  const hasServerEntry = Boolean(
    findFirstPath(fileOnly, [
      "server.js",
      "server.ts",
      "src/server.js",
      "src/index.js",
      "index.js",
      "main.js",
    ])
  );
  if (
    roomTemplate === "nodejs" ||
    (!hasIndexHtml &&
      !hasReactDep &&
      !hasNextDep &&
      (Boolean(pkg?.scripts?.start) ||
        Boolean(pkg?.main) ||
        (hasServerEntry && roomTemplate !== "vanilla")))
  ) {
    if (roomTemplate === "nodejs") reasons.push("Workspace template is Node.js");
    if (pkg?.scripts?.start) reasons.push("package.json defines start script");
    if (pkg?.main) reasons.push(`package.json main: ${pkg.main}`);
    const entryPath =
      (activeLower.endsWith(".js") ||
      activeLower.endsWith(".mjs") ||
      activeLower.endsWith(".cjs")
        ? activePath
        : "") ||
      (pkg?.main ? normalizeFilePath(pkg.main) : "") ||
      findFirstPath(fileOnly, [
        "src/index.js",
        "index.js",
        "server.js",
        "src/server.js",
        "main.js",
      ]) ||
      paths.find((p) => /\.(js|mjs|cjs)$/i.test(p)) ||
      "src/index.js";
    return {
      mode: "terminal",
      runtime: "nodejs",
      label: "Node.js",
      framework: "Node.js",
      entryPath,
      portConfigHint: null,
      reasons: reasons.length ? reasons : ["Server/CLI JavaScript workspace"],
    };
  }

  if (
    hasIndexHtml ||
    roomTemplate === "html" ||
    roomTemplate === "vanilla" ||
    lowerPaths.some((p) => p.endsWith(".html") || p.endsWith(".css"))
  ) {
    if (hasIndexHtml) reasons.push("index.html detected");
    const entryPath =
      findFirstPath(fileOnly, ["index.html", "src/index.js", "src/app.js"]) ||
      paths.find((p) => p.toLowerCase().endsWith(".html")) ||
      activePath ||
      "index.html";
    return {
      mode: "live-server",
      runtime: "html",
      label: "HTML / CSS / JS",
      framework: "Static Web",
      entryPath,
      portConfigHint: null,
      reasons: reasons.length ? reasons : ["Static web assets detected"],
    };
  }

  const javaEntry =
    findFirstPath(fileOnly, ["src/Main.java", "Main.java"]) ||
    paths.find((p) => p.toLowerCase().endsWith(".java"));
  if (javaEntry || roomTemplate === "java") {
    return {
      mode: "terminal",
      runtime: "java",
      label: "Java (OpenJDK)",
      framework: "Java",
      entryPath: javaEntry || "src/Main.java",
      portConfigHint: null,
      reasons: ["Java source files detected"],
    };
  }

  const cppEntry =
    findFirstPath(fileOnly, ["src/main.cpp", "main.cpp"]) ||
    paths.find((p) => /\.(cpp|cc|cxx)$/i.test(p));
  if (cppEntry || roomTemplate === "cpp") {
    return {
      mode: "terminal",
      runtime: "cpp",
      label: "C++ (g++ 17)",
      framework: "C++17",
      entryPath: cppEntry || "src/main.cpp",
      portConfigHint: null,
      reasons: ["C++ source files detected"],
    };
  }

  const cEntry =
    findFirstPath(fileOnly, ["src/main.c", "main.c"]) ||
    paths.find((p) => p.toLowerCase().endsWith(".c"));
  if (cEntry || roomTemplate === "c") {
    return {
      mode: "terminal",
      runtime: "c",
      label: "C (gcc 11)",
      framework: "C11",
      entryPath: cEntry || "src/main.c",
      portConfigHint: null,
      reasons: ["C source files detected"],
    };
  }

  const pyEntry =
    findFirstPath(fileOnly, ["src/main.py", "main.py", "app.py"]) ||
    paths.find((p) => p.toLowerCase().endsWith(".py"));
  if (pyEntry || roomTemplate === "python") {
    return {
      mode: "terminal",
      runtime: "python",
      label: "Python 3",
      framework: "Python 3",
      entryPath: pyEntry || "src/main.py",
      portConfigHint: null,
      reasons: ["Python source files detected"],
    };
  }

  if (lowerPaths.some((p) => /\.(js|mjs|cjs)$/.test(p))) {
    const jsEntry =
      findFirstPath(fileOnly, ["src/index.js", "index.js", "main.js"]) ||
      paths.find((p) => /\.(js|mjs|cjs)$/i.test(p));
    return {
      mode: "terminal",
      runtime: "nodejs",
      label: "Node.js",
      framework: "Node.js",
      entryPath: jsEntry || "index.js",
      portConfigHint: null,
      reasons: ["JavaScript files detected without HTML entrypoint"],
    };
  }

  return {
    mode: "live-server",
    runtime: "html",
    label: "Web Workspace",
    framework: "Static Web",
    entryPath: activePath || paths[0] || "index.html",
    portConfigHint: null,
    reasons: ["Default workspace preview"],
  };
}

export function isTerminalMode(detection) {
  return detection?.mode === "terminal";
}

export function isLiveServerMode(detection) {
  return detection?.mode === "live-server";
}
