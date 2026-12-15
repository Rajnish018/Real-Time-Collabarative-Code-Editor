import { transform } from "sucrase";
import { normalizeFilePath } from "./projectTemplates";

const JS_EXTENSIONS = [".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"];
const VALID_NPM_SPEC_RE = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+(?:\/[a-z0-9._-]+)*$/i;

function getSucraseTransforms(filePath) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".tsx")) return ["jsx", "typescript", "imports"];
  if (lower.endsWith(".ts")) return ["typescript", "imports"];
  return ["jsx", "imports"];
}

function isJsLikeFile(filePath) {
  const lower = filePath.toLowerCase();
  return JS_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function safeInlineJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function resolveRelativeVirtualPath(fromPath, request) {
  const cleanReq = String(request || "").split("?")[0].split("#")[0];
  const fromDir = fromPath.includes("/")
    ? fromPath.slice(0, fromPath.lastIndexOf("/"))
    : "";
  const baseParts = cleanReq.startsWith("/")
    ? []
    : fromDir
    ? fromDir.split("/")
    : [];
  const reqParts = cleanReq.split("/");

  for (const part of reqParts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }
  return baseParts.join("/");
}

export function parsePackageDependencies(packageJsonContent) {
  if (!packageJsonContent || typeof packageJsonContent !== "string") {
    return {};
  }
  try {
    const parsed = JSON.parse(packageJsonContent);
    const deps = {
      ...(parsed?.dependencies && typeof parsed.dependencies === "object"
        ? parsed.dependencies
        : {}),
      ...(parsed?.devDependencies && typeof parsed.devDependencies === "object"
        ? parsed.devDependencies
        : {}),
    };
    const sanitized = {};
    for (const [name, version] of Object.entries(deps)) {
      if (
        typeof name === "string" &&
        VALID_NPM_SPEC_RE.test(name) &&
        typeof version === "string" &&
        version.trim().length > 0 &&
        version.trim().length <= 40
      ) {
        sanitized[name] = version.trim().replace(/^[\^~>=<\s]+/, "");
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

export function resolveBarePackageSpec(specifier, dependencyMap = {}) {
  if (!specifier || !VALID_NPM_SPEC_RE.test(specifier)) {
    return null;
  }
  const parts = specifier.split("/");
  const pkgName = specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : parts[0];
  const subpath = specifier.startsWith("@")
    ? parts.slice(2).join("/")
    : parts.slice(1).join("/");

  const version = dependencyMap[pkgName];
  const versionSuffix = version ? `@${encodeURIComponent(version)}` : "";
  const subpathSuffix = subpath ? `/${subpath}` : "";
  return `https://esm.sh/${pkgName}${versionSuffix}${subpathSuffix}?deps=react@19.1.0,react-dom@19.1.0`;
}

function parseIndexHtml(htmlContent) {
  const raw = htmlContent || "";
  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const headMatch = raw.match(/<head[^>]*>([\s\S]*?)<\/head>/i);

  let bodyHtml = bodyMatch ? bodyMatch[1] : raw;
  const headHtml = headMatch ? headMatch[1] : "";

  const linkedCssPaths = [];
  const linkedScriptPaths = [];
  const inlineScripts = [];

  const linkRegex = /<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi;
  const cleanedHead = headHtml.replace(linkRegex, (tag) => {
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    if (
      hrefMatch &&
      (hrefMatch[1].startsWith("./") || !hrefMatch[1].includes("://"))
    ) {
      linkedCssPaths.push(resolveRelativeVirtualPath("index.html", hrefMatch[1]));
      return "";
    }
    return tag;
  });

  const extractScripts = (html) =>
    html.replace(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
      (full, attrs, inner) => {
        const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
        if (srcMatch) {
          const src = srcMatch[1];
          if (src.startsWith("./") || !src.includes("://")) {
            linkedScriptPaths.push(resolveRelativeVirtualPath("index.html", src));
            return "";
          }
          return full;
        }
        if (inner && inner.trim()) {
          inlineScripts.push(inner);
        }
        return "";
      }
    );

  const finalHead = extractScripts(cleanedHead);
  bodyHtml = extractScripts(bodyHtml);

  if (!bodyMatch) {
    bodyHtml = bodyHtml
      .replace(/<!DOCTYPE[^>]*>/gi, "")
      .replace(/<\/?html[^>]*>/gi, "")
      .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, "");
  }

  return {
    headHtml: finalHead,
    bodyHtml: bodyHtml.trim() || '<div id="root"></div>',
    linkedCssPaths,
    linkedScriptPaths,
    inlineScripts,
  };
}

function discoverBareImports(code) {
  const found = new Set();
  const regex = /require\(\s*["']([^"']+)["']\s*\)/g;
  let match;
  while ((match = regex.exec(code)) !== null) {
    const spec = match[1];
    if (
      spec &&
      !spec.startsWith(".") &&
      !spec.startsWith("/") &&
      spec !== "react" &&
      spec !== "react-dom" &&
      spec !== "react-dom/client" &&
      spec !== "react/jsx-runtime" &&
      spec !== "react/jsx-dev-runtime"
    ) {
      found.add(spec);
    }
  }
  return Array.from(found);
}

export function buildLivePreview({ files = [], template = "react", runId = 1 }) {
  const fileEntries = files.filter((f) => f && f.kind === "file");
  const fileMap = new Map();
  for (const f of fileEntries) {
    const cleanPath = normalizeFilePath(f.path);
    if (cleanPath) {
      fileMap.set(cleanPath, f.content ?? "");
    }
  }

  const compileErrors = [];
  const compiledModules = {};
  const cssModules = {};
  const jsonModules = {};
  const barePackages = new Set();

  for (const [filePath, content] of fileMap.entries()) {
    const lower = filePath.toLowerCase();
    if (isJsLikeFile(filePath)) {
      try {
        const result = transform(content, {
          transforms: getSucraseTransforms(filePath),
          jsxRuntime: "automatic",
          production: true,
          filePath,
        });
        compiledModules[filePath] = result.code;
        for (const pkg of discoverBareImports(result.code)) {
          barePackages.add(pkg);
        }
      } catch (err) {
        compileErrors.push({
          filePath,
          message: err?.message || "Syntax error during compilation",
          line: err?.loc?.line ?? null,
        });
      }
    } else if (lower.endsWith(".css")) {
      cssModules[filePath] = content;
    } else if (lower.endsWith(".json")) {
      try {
        jsonModules[filePath] = JSON.parse(content || "{}");
      } catch (err) {
        compileErrors.push({
          filePath,
          message: `Invalid JSON: ${err?.message || "Parse error"}`,
          line: null,
        });
      }
    }
  }

  const dependencyMap = parsePackageDependencies(fileMap.get("package.json") || "");
  const htmlSource = fileMap.get("index.html") || "";
  const parsedHtml = parseIndexHtml(htmlSource);

  const entryCandidates = [
    ...parsedHtml.linkedScriptPaths,
    "src/main.tsx",
    "src/main.jsx",
    "src/main.ts",
    "src/main.js",
    "src/index.tsx",
    "src/index.jsx",
    "src/index.ts",
    "src/index.js",
    "main.tsx",
    "main.jsx",
    "main.js",
    "index.tsx",
    "index.jsx",
    "index.js",
  ];

  const entryPaths = [];
  if (parsedHtml.linkedScriptPaths.length > 0) {
    for (const p of parsedHtml.linkedScriptPaths) {
      if (compiledModules[p] && !entryPaths.includes(p)) {
        entryPaths.push(p);
      }
    }
  } else {
    for (const candidate of entryCandidates) {
      if (compiledModules[candidate]) {
        entryPaths.push(candidate);
        break;
      }
    }
  }

  let autoMountAppPath = null;
  if (entryPaths.length === 0) {
    for (const appCandidate of [
      "src/App.tsx",
      "src/App.jsx",
      "App.tsx",
      "App.jsx",
    ]) {
      if (compiledModules[appCandidate]) {
        autoMountAppPath = appCandidate;
        break;
      }
    }
  }

  const linkedCssTags = parsedHtml.linkedCssPaths
    .filter((cssPath) => typeof cssModules[cssPath] === "string")
    .map(
      (cssPath) =>
        `<style data-virtual-path="${cssPath.replace(/"/g, "&quot;")}">${cssModules[
          cssPath
        ].replace(/<\/style/gi, "<\\/style")}</style>`
    )
    .join("\n");

  const extraExternalPackages = Array.from(barePackages)
    .slice(0, 16)
    .map((spec) => ({
      spec,
      url: resolveBarePackageSpec(spec, dependencyMap),
    }))
    .filter((item) => Boolean(item.url));

  const usesReact =
    template === "react" ||
    Boolean(autoMountAppPath) ||
    Boolean(dependencyMap.react) ||
    Object.values(compiledModules).some(
      (code) =>
        code.includes('require("react') || code.includes("require('react")
    );

  const bundlePayload = {
    runId,
    compiledModules,
    cssModules,
    jsonModules,
    entryPaths,
    autoMountAppPath,
    inlineScripts: parsedHtml.inlineScripts,
    extraExternalPackages,
    usesReact,
    compileErrors,
  };

  const htmlDoc = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${parsedHtml.headHtml}
    ${linkedCssTags}
  </head>
  <body>
    ${parsedHtml.bodyHtml}
    <script>
      (function () {
        var RUN_ID = ${Number(runId) || 1};
        function safeSerialize(val, depth) {
          if (depth === undefined) depth = 0;
          if (val === null) return "null";
          if (val === undefined) return "undefined";
          var t = typeof val;
          if (t === "string") return val;
          if (t === "number" || t === "boolean" || t === "bigint") return String(val);
          if (t === "function") return "[Function " + (val.name || "anonymous") + "]";
          if (val instanceof Error) return val.stack || (val.name + ": " + val.message);
          if (depth >= 2) return Object.prototype.toString.call(val);
          try {
            var seen = [];
            return JSON.stringify(val, function (_k, v) {
              if (typeof v === "object" && v !== null) {
                if (seen.indexOf(v) !== -1) return "[Circular]";
                seen.push(v);
              }
              if (typeof v === "function") return "[Function]";
              return v;
            }, 2);
          } catch (_e) {
            return String(val);
          }
        }

        function post(payload) {
          try {
            window.parent.postMessage(Object.assign({ source: "codecollab-preview", runId: RUN_ID }, payload), "*");
          } catch (_e) {}
        }

        ["log", "info", "warn", "error"].forEach(function (level) {
          var original = console[level];
          console[level] = function () {
            var args = Array.prototype.slice.call(arguments).map(function (a) {
              return safeSerialize(a, 0);
            });
            post({ type: "console", level: level, message: args.join(" ") });
            if (original) {
              original.apply(console, arguments);
            }
          };
        });

        window.addEventListener("error", function (event) {
          post({
            type: "runtime-error",
            level: "error",
            message: event.message || "Uncaught runtime error",
            line: event.lineno || null
          });
        });

        window.addEventListener("unhandledrejection", function (event) {
          var reason = event.reason;
          post({
            type: "runtime-error",
            level: "error",
            message: "Unhandled promise rejection: " + safeSerialize(reason, 0)
          });
        });
      })();
    </script>
    <script type="module">
      const PAYLOAD = ${safeInlineJson(bundlePayload)};

      function post(payload) {
        try {
          window.parent.postMessage({ source: "codecollab-preview", runId: PAYLOAD.runId, ...payload }, "*");
        } catch (_e) {}
      }

      async function boot() {
        if (Array.isArray(PAYLOAD.compileErrors) && PAYLOAD.compileErrors.length > 0) {
          post({ type: "compile-failed", count: PAYLOAD.compileErrors.length });
          return;
        }

        const externalModules = {};

        if (PAYLOAD.usesReact) {
          const [ReactMod, ReactDOMClientMod, JsxRuntimeMod] = await Promise.all([
            import("https://esm.sh/react@19.1.0"),
            import("https://esm.sh/react-dom@19.1.0/client?deps=react@19.1.0"),
            import("https://esm.sh/react@19.1.0/jsx-runtime"),
          ]);
          const ReactExport = ReactMod.default || ReactMod;
          externalModules["react"] = { ...ReactMod, default: ReactExport };
          externalModules["react-dom"] = ReactDOMClientMod;
          externalModules["react-dom/client"] = ReactDOMClientMod;
          externalModules["react/jsx-runtime"] = JsxRuntimeMod;
          externalModules["react/jsx-dev-runtime"] = JsxRuntimeMod;
        }

        if (PAYLOAD.extraExternalPackages.length > 0) {
          await Promise.all(
            PAYLOAD.extraExternalPackages.map(async (entry) => {
              if (externalModules[entry.spec]) return;
              try {
                const mod = await import(entry.url);
                externalModules[entry.spec] = mod;
              } catch (err) {
                console.warn("Could not load external package '" + entry.spec + "':", err?.message || err);
              }
            })
          );
        }

        const moduleCache = {};
        const injectedCss = new Set();

        function resolvePath(fromPath, request) {
          if (!request.startsWith(".") && !request.startsWith("/")) {
            return { external: true, key: request };
          }
          const fromDir = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
          const baseParts = request.startsWith("/") ? [] : (fromDir ? fromDir.split("/") : []);
          const reqParts = request.split("?")[0].split("#")[0].split("/");
          for (const part of reqParts) {
            if (!part || part === ".") continue;
            if (part === "..") baseParts.pop();
            else baseParts.push(part);
          }
          const rawTarget = baseParts.join("/");
          const candidates = [
            rawTarget,
            rawTarget + ".jsx",
            rawTarget + ".tsx",
            rawTarget + ".js",
            rawTarget + ".ts",
            rawTarget + ".mjs",
            rawTarget + ".json",
            rawTarget + ".css",
            rawTarget + "/index.jsx",
            rawTarget + "/index.tsx",
            rawTarget + "/index.js",
            rawTarget + "/index.ts",
          ];
          for (const candidate of candidates) {
            if (
              Object.prototype.hasOwnProperty.call(PAYLOAD.compiledModules, candidate) ||
              Object.prototype.hasOwnProperty.call(PAYLOAD.cssModules, candidate) ||
              Object.prototype.hasOwnProperty.call(PAYLOAD.jsonModules, candidate)
            ) {
              return { external: false, key: candidate };
            }
          }
          return { external: false, key: null, rawTarget };
        }

        function createRequire(currentPath) {
          return function localRequire(specifier) {
            const resolved = resolvePath(currentPath, specifier);
            if (resolved.external) {
              if (externalModules[resolved.key]) return externalModules[resolved.key];
              throw new Error("Package '" + resolved.key + "' is not available in preview.");
            }
            if (!resolved.key) {
              throw new Error("Cannot find module '" + specifier + "' from '" + currentPath + "'");
            }
            const target = resolved.key;

            if (Object.prototype.hasOwnProperty.call(PAYLOAD.cssModules, target)) {
              if (!injectedCss.has(target)) {
                injectedCss.add(target);
                const style = document.createElement("style");
                style.setAttribute("data-virtual-path", target);
                style.textContent = PAYLOAD.cssModules[target];
                document.head.appendChild(style);
              }
              return {};
            }

            if (Object.prototype.hasOwnProperty.call(PAYLOAD.jsonModules, target)) {
              return PAYLOAD.jsonModules[target];
            }

            if (moduleCache[target]) {
              return moduleCache[target].exports;
            }

            const mod = { exports: {} };
            moduleCache[target] = mod;
            const code = PAYLOAD.compiledModules[target];
            const fn = new Function("require", "module", "exports", code);
            fn(createRequire(target), mod, mod.exports);
            return mod.exports;
          };
        }

        const rootRequire = createRequire("index.html");

        for (const entry of PAYLOAD.entryPaths) {
          rootRequire("./" + entry);
        }

        if (PAYLOAD.autoMountAppPath) {
          const appMod = rootRequire("./" + PAYLOAD.autoMountAppPath);
          const AppComp = appMod.default || appMod;
          const ReactDOMClient = externalModules["react-dom/client"];
          const ReactRuntime = externalModules["react"];
          let rootEl = document.getElementById("root");
          if (!rootEl) {
            rootEl = document.createElement("div");
            rootEl.id = "root";
            document.body.appendChild(rootEl);
          }
          if (ReactDOMClient && ReactRuntime && typeof AppComp === "function") {
            class PreviewErrorBoundary extends ReactRuntime.Component {
              constructor(props) {
                super(props);
                this.state = { error: null };
              }
              static getDerivedStateFromError(error) {
                return { error };
              }
              componentDidCatch(error) {
                post({
                  type: "runtime-error",
                  level: "error",
                  message: error?.stack || error?.message || String(error),
                });
              }
              render() {
                if (this.state.error) {
                  return ReactRuntime.createElement(
                    "div",
                    {
                      style: {
                        padding: "20px",
                        fontFamily: "ui-monospace, monospace",
                        color: "#b91c1c",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: "8px",
                        margin: "16px",
                      },
                    },
                    ReactRuntime.createElement("strong", null, "React Render Error"),
                    ReactRuntime.createElement(
                      "pre",
                      { style: { whiteSpace: "pre-wrap", marginTop: "8px", fontSize: "12px" } },
                      String(this.state.error?.message || this.state.error)
                    )
                  );
                }
                return this.props.children;
              }
            }

            ReactDOMClient.createRoot(rootEl).render(
              ReactRuntime.createElement(
                PreviewErrorBoundary,
                null,
                ReactRuntime.createElement(AppComp)
              )
            );
          }
        }

        for (const inlineCode of PAYLOAD.inlineScripts) {
          const fn = new Function(inlineCode);
          fn();
        }

        post({ type: "ready" });
      }

      boot().catch((err) => {
        post({
          type: "runtime-error",
          level: "error",
          message: err?.stack || err?.message || String(err),
        });
      });
    </script>
  </body>
</html>`;

  return {
    htmlDoc,
    compileErrors,
    moduleCount: Object.keys(compiledModules).length,
    cssCount: Object.keys(cssModules).length,
    entryPaths,
    autoMountAppPath,
  };
}
