"use client";

import React, { useMemo, useState } from "react";
import { Search, FileCode2, CaseSensitive, X } from "lucide-react";

export default function FileSearchPane({
  files = [],
  drafts = {},
  onJumpToMatch,
}) {
  const [queryText, setQueryText] = useState("");
  const [matchCase, setMatchCase] = useState(false);

  const groupedResults = useMemo(() => {
    const q = queryText.trim();
    if (!q) return { groups: [], totalMatches: 0 };

    const needle = matchCase ? q : q.toLowerCase();
    const groups = [];
    let totalMatches = 0;

    for (const entry of files) {
      if (!entry || entry.kind !== "file") continue;
      const content =
        drafts[entry.fileId] !== undefined
          ? drafts[entry.fileId]
          : entry.content ?? "";
      if (!content) continue;

      const lines = content.split("\n");
      const matches = [];

      for (let idx = 0; idx < lines.length; idx++) {
        const lineText = lines[idx];
        const haystack = matchCase ? lineText : lineText.toLowerCase();
        const colIdx = haystack.indexOf(needle);
        if (colIdx !== -1) {
          matches.push({
            lineNumber: idx + 1,
            column: colIdx + 1,
            preview: lineText.trim().slice(0, 140),
          });
          totalMatches += 1;
          if (matches.length >= 25) break;
        }
      }

      if (matches.length > 0) {
        groups.push({
          file: entry,
          matches,
        });
      }
      if (groups.length >= 40) break;
    }

    return { groups, totalMatches };
  }, [files, drafts, queryText, matchCase]);

  return (
    <aside
      data-testid="file-search-pane"
      className="flex-1 min-w-0 min-h-0 flex flex-col select-none bg-slate-50/95 dark:bg-slate-900/95"
    >
      {/* Header */}
      <div className="h-9 px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Search
        </span>
        {queryText && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {groupedResults.totalMatches} matches
          </span>
        )}
      </div>

      {/* Search Input */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <div className="relative flex items-center">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search across files..."
            aria-label="Search across files"
            autoFocus
            className="w-full h-8 pl-8 pr-14 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
          />
          <div className="absolute right-1 flex items-center gap-0.5">
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText("")}
                title="Clear search"
                aria-label="Clear search"
                className="h-6 w-6 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMatchCase((v) => !v)}
              title="Match Case"
              aria-label="Match Case"
              aria-pressed={matchCase}
              className={`h-6 w-6 rounded inline-flex items-center justify-center transition-colors ${
                matchCase
                  ? "bg-accent text-white"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <CaseSensitive className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Matches List */}
      <div className="flex-1 min-h-0 overflow-y-auto py-1.5 workspace-scroll">
        {!queryText.trim() ? (
          <div className="px-3 py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
            Type to search across all project files.
          </div>
        ) : groupedResults.groups.length === 0 ? (
          <div className="px-3 py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
            No results found for &ldquo;{queryText}&rdquo;.
          </div>
        ) : (
          groupedResults.groups.map(({ file, matches }) => (
            <div key={file.fileId} className="mb-1.5">
              <div className="px-2.5 py-1 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100/70 dark:bg-slate-800/40">
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileCode2
                    className="h-3.5 w-3.5 text-accent-text shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate font-mono text-[11px]" title={file.path}>
                    {file.path}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                  {matches.length}
                </span>
              </div>
              <div>
                {matches.map((m) => (
                  <button
                    key={`${file.fileId}-${m.lineNumber}-${m.column}`}
                    type="button"
                    onClick={() =>
                      onJumpToMatch?.(file, {
                        lineNumber: m.lineNumber,
                        column: m.column,
                      })
                    }
                    className="w-full px-3 py-1 text-left hover:bg-slate-200/70 dark:hover:bg-slate-800/70 flex items-baseline gap-2 text-[11px] font-mono transition-colors"
                  >
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums shrink-0 w-7 text-right">
                      {m.lineNumber}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 truncate">
                      {m.preview || " "}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
