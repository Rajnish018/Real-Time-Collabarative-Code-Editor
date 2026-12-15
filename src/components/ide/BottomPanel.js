"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Terminal,
  TerminalSquare,
  AlertCircle,
  FileText,
  Trash2,
  ChevronDown,
  Maximize2,
  Minimize2,
  CornerDownLeft,
} from "lucide-react";

const QUICK_COMMANDS = ["ls", "find .", "node -v", "python3 --version", "help"];

export default function BottomPanel({
  activeTab = "terminal",
  onChangeTab,
  height = 200,
  onChangeHeight,
  logs = [],
  problems = [],
  outputLogs = [],
  terminalEntries = [],
  terminalCwd = "",
  isRunningTerminal = false,
  onExecuteTerminal,
  onClearTerminal,
  onClearLogs,
  onClearOutput,
  onClose,
  onJumpToFile,
}) {
  const [commandInput, setCommandInput] = useState("");
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [consoleFilter, setConsoleFilter] = useState("all");
  const [isMaximized, setIsMaximized] = useState(false);
  const terminalScrollRef = useRef(null);
  const commandInputRef = useRef(null);
  const draggingRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartHeightRef = useRef(height);

  useEffect(() => {
    if (activeTab === "terminal" && terminalScrollRef.current) {
      terminalScrollRef.current.scrollTop =
        terminalScrollRef.current.scrollHeight;
    }
  }, [terminalEntries, activeTab]);

  useEffect(() => {
    const onPointerMove = (e) => {
      if (!draggingRef.current) return;
      const delta = dragStartYRef.current - e.clientY;
      const nextHeight = Math.max(140, Math.min(480, dragStartHeightRef.current + delta));
      onChangeHeight?.(nextHeight);
    };
    const onPointerUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [onChangeHeight]);

  const commandHistory = terminalEntries
    .filter((entry) => entry.kind === "command")
    .map((entry) => entry.command);

  const filteredLogs =
    consoleFilter === "all"
      ? logs
      : logs.filter((item) => item.level === consoleFilter);

  const handleSubmitCommand = (e) => {
    e.preventDefault();
    const cmd = commandInput.trim();
    if (!cmd || isRunningTerminal) return;
    setCommandInput("");
    setHistoryIdx(-1);
    onExecuteTerminal?.(cmd);
  };

  const handleCommandKeyDown = (e) => {
    if (e.key === "ArrowUp") {
      if (commandHistory.length === 0) return;
      e.preventDefault();
      const nextIdx =
        historyIdx === -1
          ? commandHistory.length - 1
          : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setCommandInput(commandHistory[nextIdx] || "");
    } else if (e.key === "ArrowDown") {
      if (historyIdx === -1) return;
      e.preventDefault();
      if (historyIdx >= commandHistory.length - 1) {
        setHistoryIdx(-1);
        setCommandInput("");
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setCommandInput(commandHistory[nextIdx] || "");
      }
    }
  };

  const panelHeight = isMaximized ? 420 : height;

  return (
    <section
      data-testid="ide-bottom-panel"
      style={{ height: `${panelHeight}px` }}
      className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col shrink-0 relative"
    >
      {/* Top Drag Resizer Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize bottom panel"
        onPointerDown={(e) => {
          draggingRef.current = true;
          dragStartYRef.current = e.clientY;
          dragStartHeightRef.current = panelHeight;
        }}
        className="h-1.5 -mt-0.5 w-full cursor-row-resize hover:bg-accent/50 transition-colors shrink-0"
      />

      {/* Tabs Header */}
      <div className="h-9 px-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeTab?.("terminal")}
            className={`h-9 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "terminal"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <TerminalSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terminal</span>
            {isRunningTerminal && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeTab?.("console")}
            className={`h-9 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "console"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Console</span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              ({logs.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab?.("problems")}
            className={`h-9 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "problems"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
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
            onClick={() => onChangeTab?.("output")}
            className={`h-9 px-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "output"
                ? "border-accent text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Output</span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              ({outputLogs.length})
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === "console" && logs.length > 0 && (
            <>
              <div className="hidden sm:flex items-center gap-0.5 bg-slate-200/70 dark:bg-slate-800 rounded p-0.5 text-[11px]">
                {["all", "warn", "error"].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setConsoleFilter(level)}
                    className={`px-1.5 py-0.5 rounded capitalize transition-colors ${
                      consoleFilter === level
                        ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearLogs}
                title="Clear console"
                aria-label="Clear console"
                className="h-7 px-2 rounded text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </>
          )}

          {activeTab === "terminal" && terminalEntries.length > 0 && (
            <button
              type="button"
              onClick={onClearTerminal}
              title="Clear terminal"
              aria-label="Clear terminal"
              className="h-7 px-2 rounded text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}

          {activeTab === "output" && outputLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearOutput}
              title="Clear output"
              aria-label="Clear output"
              className="h-7 px-2 rounded text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsMaximized((v) => !v)}
            title={isMaximized ? "Restore panel size" : "Expand panel"}
            aria-label={isMaximized ? "Restore panel size" : "Expand panel"}
            className="h-7 w-7 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center"
          >
            {isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Hide panel (Ctrl/Cmd + `)"
            aria-label="Hide panel"
            className="h-7 w-7 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "terminal" ? (
        <div
          className="flex-1 min-h-0 flex flex-col bg-slate-950 text-slate-100 font-mono text-xs"
          onClick={() => commandInputRef.current?.focus()}
        >
          <div
            ref={terminalScrollRef}
            className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2"
          >
            {terminalEntries.length === 0 ? (
              <div className="space-y-2 text-slate-400">
                <p className="text-xs">
                  Workspace terminal connected. Run Node.js, Python, GCC/G++, or inspect project files.
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExecuteTerminal?.(cmd);
                      }}
                      className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
                    >
                      $ {cmd}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              terminalEntries.map((entry) => (
                <div key={entry.id} className="space-y-1">
                  {entry.kind === "command" ? (
                    <div className="flex items-center justify-between gap-2 text-emerald-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-slate-500 shrink-0">
                          /{entry.cwd || "workspace"}$
                        </span>
                        <span className="font-semibold break-all">{entry.command}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                        {entry.timestamp}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1 pl-2 border-l border-slate-800">
                      {entry.stdout && (
                        <pre className="whitespace-pre-wrap break-words text-slate-200 leading-relaxed">
                          {entry.stdout}
                        </pre>
                      )}
                      {entry.stderr && (
                        <pre className="whitespace-pre-wrap break-words text-red-400 leading-relaxed">
                          {entry.stderr}
                        </pre>
                      )}
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        exit {entry.exitCode}
                        {typeof entry.durationMs === "number" ? ` · ${entry.durationMs} ms` : ""}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Interactive Prompt Input */}
          <form
            onSubmit={handleSubmitCommand}
            className="h-9 px-3 border-t border-slate-800 bg-slate-900/90 flex items-center gap-2 shrink-0"
          >
            <span className="text-emerald-400 whitespace-nowrap shrink-0">
              {terminalCwd ? `/workspace/${terminalCwd}$` : "/workspace$"}
            </span>
            <input
              ref={commandInputRef}
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={handleCommandKeyDown}
              disabled={isRunningTerminal}
              placeholder={
                isRunningTerminal
                  ? "Running command..."
                  : "Type a command (e.g. ls, node src/index.js, python3 src/main.py, help)"
              }
              aria-label="Terminal command input"
              className="flex-1 min-w-0 bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs"
            />
            <button
              type="submit"
              disabled={!commandInput.trim() || isRunningTerminal}
              aria-label="Run command"
              className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] inline-flex items-center gap-1 shrink-0"
            >
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
              <span>Run</span>
            </button>
          </form>
        </div>
      ) : activeTab === "console" ? (
        <div className="flex-1 overflow-y-auto font-mono text-xs divide-y divide-slate-100 dark:divide-slate-900">
          {filteredLogs.length === 0 ? (
            <div className="p-4 text-slate-500">
              {logs.length === 0
                ? "No browser console output yet. Run your project to inspect logs."
                : `No ${consoleFilter} logs recorded.`}
            </div>
          ) : (
            filteredLogs.map((entry) => (
              <div
                key={entry.id}
                className={`px-3 py-1.5 flex items-start gap-3 ${
                  entry.level === "error"
                    ? "bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300"
                    : entry.level === "warn"
                    ? "bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300"
                    : "text-slate-800 dark:text-slate-200"
                }`}
              >
                <span className="text-slate-500 tabular-nums shrink-0 text-[11px] pt-0.5">
                  {entry.timestamp}
                </span>
                <span
                  className={`uppercase text-[10px] font-semibold w-10 shrink-0 pt-0.5 ${
                    entry.level === "error"
                      ? "text-red-600 dark:text-red-400"
                      : entry.level === "warn"
                      ? "text-amber-600 dark:text-amber-400"
                      : entry.level === "info"
                      ? "text-sky-600 dark:text-sky-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {entry.level}
                </span>
                <pre className="flex-1 whitespace-pre-wrap break-words font-mono">
                  {entry.message}
                </pre>
              </div>
            ))
          )}
        </div>
      ) : activeTab === "problems" ? (
        <div className="flex-1 overflow-y-auto font-mono text-xs divide-y divide-slate-100 dark:divide-slate-900">
          {problems.length === 0 ? (
            <div className="p-4 text-slate-500">No problems detected.</div>
          ) : (
            problems.map((prob, idx) => (
              <div
                key={`${prob.filePath}-${idx}`}
                className="px-3 py-2 flex items-start gap-2.5 bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  {prob.filePath && (
                    <button
                      type="button"
                      onClick={() => onJumpToFile?.(prob.filePath, prob.line)}
                      className="text-red-700 dark:text-red-300 underline hover:text-red-950 dark:hover:text-white font-semibold"
                    >
                      {prob.filePath}
                      {prob.line ? `:${prob.line}` : ""}
                    </button>
                  )}
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-red-700 dark:text-red-200/90">
                    {prob.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto font-mono text-xs divide-y divide-slate-100 dark:divide-slate-900">
          {outputLogs.length === 0 ? (
            <div className="p-4 text-slate-500">
              No build or execution lifecycle events yet.
            </div>
          ) : (
            outputLogs.map((item) => (
              <div
                key={item.id}
                className="px-3 py-1.5 flex items-start gap-3 text-slate-700 dark:text-slate-300"
              >
                <span className="text-slate-500 tabular-nums shrink-0 text-[11px]">
                  {item.timestamp}
                </span>
                <span
                  className={`text-[10px] uppercase font-semibold w-14 shrink-0 ${
                    item.level === "error"
                      ? "text-red-600 dark:text-red-400"
                      : item.level === "success"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-accent-text"
                  }`}
                >
                  {item.source || "build"}
                </span>
                <span className="flex-1 whitespace-pre-wrap break-words">
                  {item.message}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
