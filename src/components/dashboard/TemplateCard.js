
"use client";

import React from "react";
import {
  Code2,
  Terminal,
  Globe,
  Server,
  ArrowUpRight,
  FolderCode,
} from "lucide-react";

function getTemplateIcon(template) {
  switch (template.id) {
    case "python":
    case "cpp":
    case "c":
    case "java":
      return Terminal;

    case "nodejs":
      return Server;

    case "html":
    case "vanilla":
      return Globe;

    default:
      return Code2;
  }
}

function getTemplateAccent(template) {
  switch (template.id) {
    case "python":
      return "bg-blue-500/10 text-blue-500 ring-blue-500/15";

    case "cpp":
    case "c":
      return "bg-indigo-500/10 text-indigo-500 ring-indigo-500/15";

    case "java":
      return "bg-orange-500/10 text-orange-500 ring-orange-500/15";

    case "nodejs":
      return "bg-emerald-500/10 text-emerald-500 ring-emerald-500/15";

    case "html":
    case "vanilla":
      return "bg-amber-500/10 text-amber-500 ring-amber-500/15";

    default:
      return "bg-violet-500/10 text-violet-500 ring-violet-500/15";
  }
}

export default function TemplateCard({ template, onLaunch }) {
  const Icon = getTemplateIcon(template);
  const accent = getTemplateAccent(template);

  return (
    <button
      type="button"
      onClick={() => onLaunch?.(template.id)}
      aria-label={`Launch ${template.label} workspace`}
      className="
        group relative flex min-h-[190px] w-full flex-col justify-between
        overflow-hidden rounded-2xl border border-slate-200/80
        bg-white/80 p-4 text-left shadow-sm
        transition-all duration-200
        hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg
        focus-visible:outline-none focus-visible:ring-2
        focus-visible:ring-accent focus-visible:ring-offset-2
        focus-visible:ring-offset-white
        dark:border-slate-800 dark:bg-slate-900/70
        dark:shadow-none dark:hover:border-accent/50
        dark:hover:bg-slate-900
        dark:focus-visible:ring-offset-slate-950
      "
    >
      {/* Subtle hover accent */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5
        origin-left scale-x-0 bg-accent transition-transform duration-300
        group-hover:scale-x-100"
      />

      <div className="space-y-4">
        {/* Icon and category */}
        <div className="flex items-start justify-between gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center
            rounded-xl ring-1 ring-inset ${accent}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <span
            className="max-w-[120px] truncate rounded-full border
            border-slate-200/80 bg-slate-50 px-2.5 py-1
            text-[10px] font-semibold uppercase tracking-wide
            text-slate-500 dark:border-slate-700
            dark:bg-slate-800/70 dark:text-slate-400"
          >
            {template.category}
          </span>
        </div>

        {/* Template information */}
        <div className="min-w-0 space-y-1.5">
          <h3
            className="truncate text-sm font-semibold tracking-tight
            text-slate-900 transition-colors
            group-hover:text-accent-text dark:text-white"
          >
            {template.label}
          </h3>

          <p
            className="line-clamp-2 min-h-[36px] text-xs leading-relaxed
            text-slate-500 dark:text-slate-400"
          >
            {template.description}
          </p>
        </div>
      </div>

      {/* Footer metadata and launch action */}
      <div
        className="mt-4 flex items-center justify-between gap-3
        border-t border-slate-200/70 pt-3
        dark:border-slate-800/80"
      >
        <div className="flex min-w-0 items-center gap-2 text-[11px]
          text-slate-500 dark:text-slate-400"
        >
          <FolderCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />

          <span className="truncate font-mono">
            {template.defaultOpenPath}
          </span>
        </div>

        <span
          className="inline-flex shrink-0 items-center gap-1.5
          text-xs font-semibold text-accent-text"
        >
          Launch
          <ArrowUpRight
            className="h-3.5 w-3.5 transition-transform
            group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </span>
      </div>

      {/* Runtime version */}
      {template.runtimeVersion && (
        <span className="sr-only">
          Runtime version: {template.runtimeVersion}
        </span>
      )}
    </button>
  );
}
