"use client";

import React from "react";
import { GitFork, LogIn, Plus } from "lucide-react";
import ThemePaletteControl from "../ThemePaletteControl";

export default function DashboardHeader({
  title = "Overview",
  subtitle = "",
  onOpenJoin,
  onOpenCreate,
  onOpenGitHubImport,
}) {
  return (
    <header className="h-16 shrink-0 glass-bar border-b border-slate-200/75 dark:border-slate-800/75 px-6 lg:px-8 flex items-center justify-between gap-4 z-20">
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
          Workspace
        </span>
        <span
          className="text-slate-300 dark:text-slate-700 hidden sm:inline"
          aria-hidden="true"
        >
          /
        </span>
        <h1 className="font-semibold text-slate-900 dark:text-white truncate">
          {title}
        </h1>
        {subtitle && (
          <>
            <span
              className="text-slate-300 dark:text-slate-700 hidden lg:inline"
              aria-hidden="true"
            >
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden lg:inline truncate">
              {subtitle}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden md:block">
          <ThemePaletteControl />
        </div>
        {onOpenJoin && (
          <button
            type="button"
            onClick={onOpenJoin}
            className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogIn
              className="h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <span>Join by ID</span>
          </button>
        )}
        {onOpenCreate && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New room</span>
          </button>
        )}
        {onOpenGitHubImport && (
          <button type="button" onClick={onOpenGitHubImport} className="hidden h-9 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-xs font-medium sm:inline-flex items-center gap-1.5">
            <GitFork className="h-4 w-4" /><span>Import</span>
          </button>
        )}
      </div>
    </header>
  );
}
