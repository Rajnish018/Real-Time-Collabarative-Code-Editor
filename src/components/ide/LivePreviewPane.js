"use client";

import React from "react";
import {
  Play,
  Square,
  RotateCw,
  Monitor,
  Smartphone,
  Globe,
  Maximize2,
  Minimize2,
  AlertTriangle,
} from "lucide-react";

export default function LivePreviewPane({
  status = "idle",
  srcDoc = "",
  runId = 1,
  refreshKey = 0,
  iframeRef,
  compileErrors = [],
  runtimeErrors = [],
  serverError = "",
  templateLabel = "Web Workspace",
  entryPoint = "",
  autoRun = true,
  viewport = "desktop",
  isFullscreen = false,
  onChangeViewport,
  onToggleAutoRun,
  onRun,
  onStop,
  onRefresh,
  onToggleFullscreen,
  onJumpToFile,
}) {
  const isError =
    status === "error" ||
    Boolean(serverError) ||
    compileErrors.length > 0 ||
    runtimeErrors.length > 0;

  return (
    <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-white dark:bg-slate-950">
      <div className="h-10 px-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-3.5 w-3.5 text-accent-text shrink-0" />
          <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
            {templateLabel}
          </span>
          {entryPoint && (
            <span className="hidden sm:inline text-[11px] font-mono text-slate-500 truncate">
              {entryPoint}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleAutoRun?.(!autoRun)}
            className={`h-6 px-2 rounded text-[11px] font-medium border transition-colors ${
              autoRun
                ? "border-accent/40 bg-accent/10 text-accent-text"
                : "border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400"
            }`}
          >
            Auto
          </button>

          <div className="hidden sm:flex items-center rounded border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeViewport?.("desktop")}
              aria-label="Desktop viewport"
              className={`h-6 w-6 inline-flex items-center justify-center ${
                viewport === "desktop"
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              <Monitor className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewport?.("mobile")}
              aria-label="Mobile viewport"
              className={`h-6 w-6 inline-flex items-center justify-center ${
                viewport === "mobile"
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              <Smartphone className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRun}
            className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center gap-1"
          >
            <Play className="h-3 w-3" />
            <span>Run</span>
          </button>

          {status !== "stopped" && (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop preview"
              className="h-6 w-6 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 inline-flex items-center justify-center"
            >
              <Square className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh preview"
            className="h-6 w-6 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="h-6 w-6 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {isError && (serverError || compileErrors.length > 0) && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 space-y-1.5 max-h-40 overflow-y-auto">
          {serverError && (
            <div className="flex items-start gap-2 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}
          {compileErrors.map((err, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => err.filePath && onJumpToFile?.(err.filePath, err.line)}
              className="block w-full text-left font-mono text-[11px] hover:underline"
            >
              {err.filePath ? `${err.filePath}${err.line ? `:${err.line}` : ""} — ` : ""}
              {err.message}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 min-h-0 flex items-center justify-center bg-slate-100 dark:bg-slate-950 overflow-auto p-2">
        {status === "stopped" ? (
          <div className="text-center space-y-2 p-6">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Preview stopped
            </p>
            <button
              type="button"
              onClick={onRun}
              className="h-8 px-3 rounded-md bg-accent text-white text-xs font-medium"
            >
              Start preview
            </button>
          </div>
        ) : srcDoc ? (
          <iframe
            key={`${runId}-${refreshKey}`}
            ref={iframeRef}
            title="Live Workspace Preview"
            sandbox="allow-scripts allow-modals allow-forms"
            srcDoc={srcDoc}
            className={`bg-white rounded border border-slate-200 dark:border-slate-800 transition-all ${
              viewport === "mobile"
                ? "w-[390px] max-w-full h-full shadow-lg"
                : "w-full h-full"
            }`}
          />
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Click Run to build and preview this workspace.
          </div>
        )}
      </div>
    </section>
  );
}
