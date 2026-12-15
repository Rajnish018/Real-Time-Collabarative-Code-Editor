"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  RotateCw,
  ExternalLink,
  Monitor,
  Smartphone,
  Globe,
  TerminalSquare,
  AlertCircle,
  Bug,
  Maximize2,
  Minimize2,
  CornerDownLeft,
  Trash2,
  PauseCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";

const STATUS_BADGE = {
  idle: { label: "Standby", className: "text-slate-500 dark:text-slate-400" },
  starting: {
    label: "Starting server",
    className: "text-amber-600 dark:text-amber-400",
  },
  running: {
    label: "Running",
    className: "text-emerald-600 dark:text-emerald-400",
  },
  ready: {
    label: "Live",
    className: "text-emerald-600 dark:text-emerald-400",
  },
  completed: {
    label: "Finished",
    className: "text-emerald-600 dark:text-emerald-400",
  },
  error: { label: "Error", className: "text-red-600 dark:text-red-400" },
  stopped: { label: "Stopped", className: "text-slate-500 dark:text-slate-400" },
};

export default function UnifiedExecutionPane({
  activeTab = "preview",
  onChangeTab,
  detection,
  sessionStatus = "idle",
  sessionInfo = null,
  previewUrl = "",
  refreshKey = 0,
  viewport = "desktop",
  isFullscreen = false,
  autoRun = true,
  isRunning = false,
  streamChunks = [],
  exitInfo = null,
  problems = [],
  consoleLogs = [],
  serverError = "",
  stdinDraft = "",
  onChangeStdinDraft,
  onSendInteractiveInput,
  onSendStdinEof,
  onRun,
  onStop,
  onRefreshPreview,
  onChangeViewport,
  onToggleAutoRun,
  onToggleFullscreen,
  onClearTerminal,
  onClearConsole,
  onJumpToFile,
  onExecuteWorkspaceCommand,
  terminalEntries = [],
  isRunningTerminalCmd = false,
  terminalCwd = "",
}) {
  const [liveInput, setLiveInput] = useState("");
  const terminalEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (activeTab === "terminal" && terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [streamChunks, terminalEntries, activeTab]);

  const badge = STATUS_BADGE[sessionStatus] || STATUS_BADGE.idle;
  const isLiveServer = detection?.mode === "live-server";
  const isActiveProcess =
    sessionStatus === "starting" ||
    sessionStatus === "running" ||
    sessionStatus === "ready";
  const canSendLiveStdin =
    !isLiveServer && sessionStatus === "running" && Boolean(sessionInfo?.sessionId);

  const showIframe =
    isLiveServer &&
    Boolean(previewUrl) &&
    (sessionStatus === "ready" || sessionStatus === "running") &&
    !serverError;

  const handleSubmitTerminalInput = (e) => {
    e.preventDefault();
    const val = liveInput;
    if (canSendLiveStdin) {
      setLiveInput("");
      onSendInteractiveInput?.(val + "\n");
      return;
    }
    const trimmed = val.trim();
    if (!trimmed || isRunningTerminalCmd) return;
    setLiveInput("");
    onExecuteWorkspaceCommand?.(trimmed);
  };

  return (
    <section
      data-testid="unified-execution-pane"
      data-execution-mode={detection?.mode || "live-server"}
      data-execution-status={sessionStatus}
      className="flex-1 min-w-0 min-h-0 flex flex-col bg-white dark:bg-slate-950 border-l border-slate-200/80 dark:border-slate-800/80"
    >
      {/* Unified Workspace Tab Bar */}
      <div className="h-10 px-2.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "preview"}
            onClick={() => onChangeTab?.("preview")}
            className={`h-10 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "preview"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
            {isLiveServer && sessionStatus === "ready" && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "terminal"}
            onClick={() => onChangeTab?.("terminal")}
            className={`h-10 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "terminal"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <TerminalSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terminal</span>
            {isRunning && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "problems"}
            onClick={() => onChangeTab?.("problems")}
            className={`h-10 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "problems"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <AlertCircle
              className={`h-3.5 w-3.5 ${
                problems.length > 0 ? "text-red-500 dark:text-red-400" : ""
              }`}
              aria-hidden="true"
            />
            <span>Problems</span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              ({problems.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "debug"}
            onClick={() => onChangeTab?.("debug")}
            className={`h-10 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "debug"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Debug</span>
            {consoleLogs.length > 0 && (
              <span className="text-[11px] text-slate-500 tabular-nums">
                ({consoleLogs.length})
              </span>
            )}
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            data-testid="execution-status-label"
            className={`hidden sm:inline text-xs font-medium whitespace-nowrap ${badge.className}`}
          >
            {badge.label}
          </span>

          <button
            type="button"
            onClick={onRun}
            disabled={sessionStatus === "starting"}
            className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>{sessionStatus === "stopped" ? "Restart" : "Run"}</span>
          </button>

          {isActiveProcess && (
            <button
              type="button"
              onClick={onStop}
              title="Stop execution"
              aria-label="Stop execution"
              className="h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-700 dark:text-slate-200 hover:text-red-700 dark:hover:text-red-300 text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              <span className="hidden md:inline">Stop</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit fullscreen pane" : "Fullscreen pane"}
              aria-label={isFullscreen ? "Exit fullscreen pane" : "Fullscreen pane"}
              className="h-7 w-7 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center"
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

      {/* TAB 1: BROWSER PREVIEW */}
      {activeTab === "preview" && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Embedded Browser Address & Viewport Bar */}
          <div className="h-9 px-2.5 bg-slate-100/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshPreview}
              disabled={!showIframe}
              title="Reload preview"
              aria-label="Reload preview"
              className="h-6 w-6 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center justify-center disabled:opacity-40"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <div className="flex-1 min-w-0 h-6 px-2.5 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  sessionStatus === "ready"
                    ? "bg-emerald-500"
                    : sessionStatus === "starting"
                    ? "bg-amber-500 animate-pulse"
                    : "bg-slate-400"
                }`}
              />
              <span className="truncate">
                {previewUrl
                  ? previewUrl
                  : `${detection?.label || "Workspace"} · ${
                      detection?.entryPath || "index.html"
                    }`}
              </span>
            </div>

            {showIframe && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open preview in new browser tab"
                aria-label="Open preview in new tab"
                className="h-6 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="hidden lg:inline">New Tab</span>
              </a>
            )}

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onChangeViewport?.("desktop")}
                title="Desktop viewport"
                aria-label="Desktop viewport"
                className={`h-6 w-6 rounded inline-flex items-center justify-center ${
                  viewport === "desktop"
                    ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Monitor className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewport?.("mobile")}
                title="Mobile viewport (390px)"
                aria-label="Mobile viewport"
                className={`h-6 w-6 rounded inline-flex items-center justify-center ${
                  viewport === "mobile"
                    ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Smartphone className="h-3 w-3" />
              </button>
            </div>

            {isLiveServer && (
              <label className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={autoRun}
                  onChange={(e) => onToggleAutoRun?.(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 accent-current text-accent"
                />
                <span>Live Sync</span>
              </label>
            )}
          </div>

          {/* Preview Body */}
          <div className="flex-1 min-h-0 relative bg-slate-200/60 dark:bg-slate-900/60 flex justify-center overflow-hidden">
            {!isLiveServer ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-950 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 flex items-center justify-center">
                  <TerminalSquare className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {detection?.label || "Terminal"} runs in Terminal Mode
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Browser preview applies to web projects (HTML, React + Vite, Next.js). Click Run or switch to Terminal to inspect stdout and interactive stdin.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRun}
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Run in Terminal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTab?.("terminal")}
                    className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Open Terminal
                  </button>
                </div>
              </div>
            ) : serverError ? (
              <div className="w-full h-full p-5 bg-red-50 dark:bg-red-950/90 overflow-y-auto space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-200">
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                    <span>Live Server Error</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRun}
                    className="h-7 px-2.5 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <RotateCw className="h-3 w-3" />
                    <span>Restart Server</span>
                  </button>
                </div>
                <pre className="text-xs font-mono text-red-900 dark:text-red-200 bg-white dark:bg-slate-950 border border-red-200 dark:border-red-900/70 rounded-md p-3 whitespace-pre-wrap break-words">
                  {serverError}
                </pre>
              </div>
            ) : sessionStatus === "starting" ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-950 space-y-3">
                <span className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Starting {detection?.label || "Live Server"}...
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Waiting for server readiness on isolated loopback port. Check the Terminal tab for server logs.
                  </p>
                </div>
              </div>
            ) : sessionStatus === "idle" ? (
              <div
                data-testid="preview-welcome-screen"
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-950 space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-accent-soft text-accent-text flex items-center justify-center">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {detection?.label || "Web Workspace"} Ready
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Detected entrypoint{" "}
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      {detection?.entryPath || "index.html"}
                    </span>
                    . Click Run to launch an isolated live preview server.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRun}
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Start Live Server</span>
                </button>
              </div>
            ) : sessionStatus === "stopped" ? (
              <div
                data-testid="preview-stopped-screen"
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-950 space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-500 flex items-center justify-center">
                  <PauseCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Live server stopped
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Workspace files are preserved. Click Restart to launch the dev server again.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRun}
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restart Server</span>
                </button>
              </div>
            ) : showIframe ? (
              <div
                className={`h-full bg-white transition-all relative ${
                  viewport === "mobile"
                    ? "w-[390px] max-w-full border-x border-slate-300 dark:border-slate-700 shadow-sm"
                    : "w-full"
                }`}
              >
                <iframe
                  key={`${previewUrl}-${refreshKey}`}
                  title="Live Server Browser Preview"
                  sandbox="allow-scripts allow-forms allow-modals allow-popups"
                  src={previewUrl}
                  className="w-full h-full border-0 bg-white"
                />
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* TAB 2: INTEGRATED TERMINAL & SERVER LOGS */}
      {activeTab === "terminal" && (
        <div
          data-testid="unified-terminal-pane"
          className="flex-1 min-h-0 flex flex-col bg-slate-950 text-slate-100 font-mono text-xs"
          onClick={() => inputRef.current?.focus()}
        >
          {/* Terminal Meta Strip */}
          <div className="h-8 px-3 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between gap-2 shrink-0 font-sans">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-0 truncate">
              <span className="text-slate-200 font-medium">
                {detection?.label || "Terminal"}
              </span>
              {detection?.entryPath && (
                <>
                  <span>·</span>
                  <span className="font-mono truncate">{detection.entryPath}</span>
                </>
              )}
              {exitInfo && (
                <>
                  <span>·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      exitInfo.exitCode === 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {exitInfo.exitCode === 0 ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    exit {exitInfo.exitCode}
                    {typeof exitInfo.durationMs === "number"
                      ? ` (${exitInfo.durationMs}ms)`
                      : ""}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canSendLiveStdin && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSendStdinEof?.();
                  }}
                  className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] whitespace-nowrap"
                >
                  Send EOF
                </button>
              )}
              {(streamChunks.length > 0 || terminalEntries.length > 0) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearTerminal?.();
                  }}
                  title="Clear terminal"
                  className="h-6 px-2 rounded text-slate-400 hover:text-white hover:bg-slate-800 inline-flex items-center gap-1 text-[11px]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Optional pre-launch stdin box when idle */}
          {!isLiveServer && sessionStatus !== "running" && (
            <div
              className="px-3 py-2 border-b border-slate-800/80 bg-slate-900/40 flex items-center gap-2 font-sans"
              onClick={(e) => e.stopPropagation()}
            >
              <label
                htmlFor="prelaunch-stdin"
                className="text-[11px] text-slate-400 whitespace-nowrap"
              >
                Pre-fill stdin:
              </label>
              <input
                id="prelaunch-stdin"
                type="text"
                value={stdinDraft}
                onChange={(e) => onChangeStdinDraft?.(e.target.value)}
                placeholder="Optional initial input lines before clicking Run..."
                className="flex-1 min-w-0 h-7 px-2 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-[11px] focus:outline-none focus:border-accent"
              />
            </div>
          )}

          {/* Output stream */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5 workspace-scroll">
            {streamChunks.length === 0 && terminalEntries.length === 0 ? (
              <div className="text-slate-400 space-y-2">
                <p>
                  Click <span className="text-emerald-400 font-semibold">Run</span> to{" "}
                  {isLiveServer
                    ? `start ${detection?.label || "the dev server"} and inspect server logs here.`
                    : `compile & execute ${detection?.label || "your program"} with interactive stdin/stdout.`}
                </p>
                <p className="text-[11px] text-slate-500">
                  Or type a workspace shell command below (e.g.{" "}
                  <code className="text-slate-300">ls</code>,{" "}
                  <code className="text-slate-300">node -v</code>,{" "}
                  <code className="text-slate-300">python3 --version</code>).
                </p>
              </div>
            ) : (
              <>
                {streamChunks.map((chunk) => (
                  <pre
                    key={chunk.id}
                    className={`whitespace-pre-wrap break-words leading-relaxed ${
                      chunk.stream === "stderr"
                        ? "text-red-400"
                        : chunk.stream === "stdin"
                        ? "text-sky-400"
                        : chunk.stream === "system"
                        ? "text-slate-500"
                        : "text-slate-100"
                    }`}
                  >
                    {chunk.text}
                  </pre>
                ))}

                {terminalEntries.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    {entry.kind === "command" ? (
                      <div className="text-emerald-400">
                        <span className="text-slate-500">
                          /{entry.cwd || "workspace"}${" "}
                        </span>
                        <span>{entry.command}</span>
                      </div>
                    ) : (
                      <div className="pl-2 border-l border-slate-800 space-y-0.5">
                        {entry.stdout && (
                          <pre className="whitespace-pre-wrap break-words text-slate-200">
                            {entry.stdout}
                          </pre>
                        )}
                        {entry.stderr && (
                          <pre className="whitespace-pre-wrap break-words text-red-400">
                            {entry.stderr}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
            <div ref={terminalEndRef} />
          </div>

          {/* Interactive Stdin / Shell Prompt */}
          <form
            onSubmit={handleSubmitTerminalInput}
            className="h-9 px-3 border-t border-slate-800 bg-slate-900 flex items-center gap-2 shrink-0"
          >
            <span className="text-emerald-400 whitespace-nowrap shrink-0">
              {canSendLiveStdin
                ? "stdin>"
                : terminalCwd
                ? `/workspace/${terminalCwd}$`
                : "/workspace$"}
            </span>
            <input
              ref={inputRef}
              type="text"
              value={liveInput}
              onChange={(e) => setLiveInput(e.target.value)}
              disabled={isRunningTerminalCmd}
              placeholder={
                canSendLiveStdin
                  ? "Type input for running process and press Enter..."
                  : "Run a workspace command (ls, grep, node, python3, help)..."
              }
              aria-label={canSendLiveStdin ? "Process standard input" : "Workspace command"}
              className="flex-1 min-w-0 bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs"
            />
            <button
              type="submit"
              disabled={!liveInput.trim() && !canSendLiveStdin}
              className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] inline-flex items-center gap-1 shrink-0"
            >
              <CornerDownLeft className="h-3 w-3" />
              <span>{canSendLiveStdin ? "Send" : "Exec"}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PROBLEMS */}
      {activeTab === "problems" && (
        <div className="flex-1 min-h-0 overflow-y-auto font-mono text-xs divide-y divide-slate-200 dark:divide-slate-800">
          {problems.length === 0 ? (
            <div className="p-6 text-slate-500 font-sans">
              No compiler or runtime problems detected.
            </div>
          ) : (
            problems.map((prob, idx) => (
              <div
                key={`${prob.filePath || "prob"}-${idx}`}
                className="px-3.5 py-2.5 flex items-start gap-2.5 bg-red-50/70 dark:bg-red-950/20 text-red-800 dark:text-red-200"
              >
                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  {prob.filePath && (
                    <button
                      type="button"
                      onClick={() => onJumpToFile?.(prob.filePath, prob.line)}
                      className="text-red-700 dark:text-red-300 underline font-semibold text-left"
                    >
                      {prob.filePath}
                      {prob.line ? `:${prob.line}` : ""}
                    </button>
                  )}
                  <p className="mt-0.5 whitespace-pre-wrap break-words">
                    {prob.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: DEBUG & DETECTION TELEMETRY */}
      {activeTab === "debug" && (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 space-y-2">
            <div className="font-semibold text-slate-900 dark:text-white">
              Project Detection &amp; Execution Session
            </div>
            <dl className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-[11px]">
              <dt className="text-slate-500">Detected mode</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {detection?.mode || "live-server"}
              </dd>
              <dt className="text-slate-500">Runtime / Framework</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {detection?.label || "Web"}
              </dd>
              <dt className="text-slate-500">Entrypoint</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">
                {detection?.entryPath || "-"}
              </dd>
              <dt className="text-slate-500">Session status</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {sessionStatus}
              </dd>
              {sessionInfo?.sessionId && (
                <>
                  <dt className="text-slate-500">Session ID</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">
                    {sessionInfo.sessionId}
                  </dd>
                </>
              )}
            </dl>
            {detection?.reasons?.length > 0 && (
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                Detection signals: {detection.reasons.join(" · ")}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">
                Browser Console Bridge ({consoleLogs.length})
              </span>
              {consoleLogs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearConsole}
                  className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            {consoleLogs.length === 0 ? (
              <div className="text-slate-500 py-2">
                No console messages captured from preview iframe yet.
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 font-mono text-[11px]">
                {consoleLogs.map((log) => (
                  <div key={log.id} className="px-3 py-1.5 flex items-start gap-2.5">
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {log.timestamp}
                    </span>
                    <span
                      className={`uppercase font-semibold w-10 shrink-0 ${
                        log.level === "error"
                          ? "text-red-500"
                          : log.level === "warn"
                          ? "text-amber-500"
                          : "text-sky-500"
                      }`}
                    >
                      {log.level}
                    </span>
                    <span className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
