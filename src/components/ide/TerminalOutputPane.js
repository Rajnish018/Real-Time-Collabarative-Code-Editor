
"use client";

import React from "react";
import {
  Play,
  Square,
  Trash2,
  TerminalSquare,
  Maximize2,
  Minimize2,
  ChevronDown,
  Circle,
  Command,
  ArrowDownToLine,
} from "lucide-react";

export default function TerminalOutputPane({
  runtime = "python",
  entryPath = "",
  stdin = "",
  onChangeStdin,
  isRunning = false,
  wasStopped = false,
  result = null,
  isFullscreen = false,
  onRun,
  onStop,
  onClear,
  onToggleFullscreen,
}) {
  const hasOutput = Boolean(
    result?.stdout || result?.stderr
  );

  return (
    <section className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#0d1117] text-slate-200">

      {/* Terminal Toolbar */}
      <div className="h-10 px-3 flex items-center justify-between gap-3 shrink-0 bg-[#161b22] border-b border-[#30363d]">

        <div className="flex items-center gap-2 min-w-0">
          <TerminalSquare className="w-4 h-4 text-emerald-400 shrink-0" />

          <span className="text-[11px] font-semibold tracking-wide uppercase text-slate-200">
            Terminal
          </span>

          <ChevronDown className="w-3 h-3 text-slate-500" />

          <div className="h-4 w-px bg-[#30363d] mx-1" />

          <span className="text-[11px] text-slate-400 truncate">
            {runtime}
          </span>

          {entryPath && (
            <>
              <span className="text-slate-600 text-[10px]">/</span>
              <span className="text-[11px] text-slate-500 font-mono truncate">
                {entryPath}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">

          {/* Execution Status */}
          <div className="flex items-center gap-1.5 mr-2">
            <Circle
              className={`w-2 h-2 fill-current ${
                isRunning
                  ? "text-amber-400"
                  : result?.exitCode === 0
                    ? "text-emerald-400"
                    : result?.exitCode != null
                      ? "text-red-400"
                      : "text-slate-600"
              }`}
            />
            <span className="text-[10px] text-slate-500 hidden sm:inline">
              {isRunning ? "Running" : "Ready"}
            </span>
          </div>

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning}
            title="Run code"
            className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Play className="w-3 h-3 fill-current" />
            Run
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={onStop}
              title="Stop execution"
              className="h-7 px-2 rounded-md border border-[#484f58] hover:bg-red-500/10 hover:border-red-500/50 text-slate-300 hover:text-red-400 text-[11px] inline-flex items-center gap-1.5 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop
            </button>
          )}

          <div className="w-px h-4 bg-[#30363d] mx-1" />

          <button
            type="button"
            onClick={onClear}
            title="Clear terminal"
            aria-label="Clear output"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#30363d] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit fullscreen" : "Maximize terminal"}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#30363d] transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">

        {/* Stdin Panel */}
        <div className="shrink-0 px-3 py-2.5 border-b border-[#30363d] bg-[#0d1117]">

          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Command className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Standard Input
              </span>
            </div>

            <span className="text-[10px] text-slate-600">
              stdin
            </span>
          </div>

          <textarea
            rows={2}
            value={stdin}
            onChange={(e) => onChangeStdin?.(e.target.value)}
            placeholder="Enter program input here..."
            spellCheck={false}
            className="w-full resize-y min-h-[48px] max-h-32 rounded-md bg-[#161b22] border border-[#30363d] px-3 py-2 font-mono text-xs leading-5 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/20 transition-colors"
          />
        </div>

        {/* Output Header */}
        <div className="h-8 px-3 shrink-0 flex items-center justify-between border-b border-[#30363d]/70 bg-[#0d1117]">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Output
            </span>
            {hasOutput && (
              <span className="px-1.5 py-0.5 rounded bg-[#21262d] text-[9px] text-slate-400">
                Result
              </span>
            )}
          </div>

          {result && !isRunning && (
            <span className="text-[10px] text-slate-500 font-mono">
              Exit: {result.exitCode ?? 0}
            </span>
          )}
        </div>

        {/* Output Area */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-xs leading-6">

          {isRunning && (
            <div className="flex items-center gap-2 text-amber-400 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              <span>
                Executing {entryPath || runtime}...
              </span>
            </div>
          )}

          {wasStopped && !isRunning && (
            <div className="text-slate-500 mb-2">
              <span className="text-amber-400">Process stopped</span>
              {" — "}
              Execution stopped by user.
            </div>
          )}

          {result?.stdout && (
            <pre className="whitespace-pre-wrap break-words text-emerald-300">
              {result.stdout}
            </pre>
          )}

          {result?.stderr && (
            <pre className="whitespace-pre-wrap break-words text-red-400 mt-2">
              {result.stderr}
            </pre>
          )}

          {result && !isRunning && (
            <div className="mt-3 pt-2 border-t border-[#30363d] flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Circle
                  className={`w-2 h-2 fill-current ${
                    result.exitCode === 0
                      ? "text-emerald-400"
                      : "text-red-400"
                  }`}
                />
                {result.exitCode === 0 ? "Process completed" : "Process failed"}
              </span>

              <span>
                Exit code: {result.exitCode ?? 0}
              </span>

              <span>
                {result.durationMs ?? 0} ms
              </span>
            </div>
          )}

          {!isRunning && !result && !wasStopped && (
            <div className="h-full min-h-28 flex flex-col items-center justify-center text-center gap-2">
              <TerminalSquare className="w-7 h-7 text-slate-700" />

              <p className="text-[11px] text-slate-500">
                Terminal is ready
              </p>

              <p className="text-[10px] text-slate-600">
                Run your code to see the output here.
              </p>

              <span className="mt-1 px-2 py-1 rounded bg-[#161b22] border border-[#30363d] text-[10px] text-slate-500">
                Ctrl / Cmd + Enter
              </span>
            </div>
          )}

          {isRunning && !result && !wasStopped && (
            <div className="text-slate-600 text-[10px] mt-3">
              Waiting for process output...
            </div>
          )}

          {wasStopped && !result && !isRunning && (
            <div className="text-slate-600 text-[10px] mt-3">
              Run the program again when ready.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="h-6 px-3 shrink-0 flex items-center justify-between bg-[#161b22] border-t border-[#30363d] text-[10px] text-slate-500">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <TerminalSquare className="w-3 h-3" />
            Terminal
          </span>
          <span>{runtime}</span>
        </div>

        <div className="flex items-center gap-2">
          <ArrowDownToLine className="w-3 h-3" />
          <span>Output</span>
        </div>
      </div>
    </section>
  );
}
