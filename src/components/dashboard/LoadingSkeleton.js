"use client";

import React from "react";

export default function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="divide-y divide-slate-200 dark:divide-slate-800">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
        >
          <div className="space-y-2 flex-1 min-w-0">
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-48 max-w-full" />
            <div className="h-3 bg-slate-100 dark:bg-slate-800/60 rounded w-64 max-w-full" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-8 bg-slate-100 dark:bg-slate-800/60 rounded w-20" />
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
