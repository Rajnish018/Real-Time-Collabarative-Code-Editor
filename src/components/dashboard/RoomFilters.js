"use client";

import React from "react";
import { Search, RefreshCw } from "lucide-react";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";

export default function RoomFilters({
  showOwnershipTabs = false,
  ownershipTab = "all",
  onChangeOwnershipTab,
  counts = { total: 0, hosted: 0, joined: 0 },
  searchQuery = "",
  onChangeSearchQuery,
  statusFilter = "all",
  onChangeStatusFilter,
  runtimeFilter = "all",
  onChangeRuntimeFilter,
  sortBy = "updated",
  onChangeSortBy,
  loading = false,
  onRefresh,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {showOwnershipTabs ? (
          <div
            role="tablist"
            aria-label="Room ownership filter"
            className="inline-flex items-center p-1 glass-subtle rounded-lg border border-slate-200/75 dark:border-slate-800/75 self-start"
          >
            {[
              { id: "hosted", label: `Hosted by me (${counts.hosted})` },
              { id: "joined", label: `Joined (${counts.joined})` },
              { id: "all", label: `All (${counts.total})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={ownershipTab === tab.id}
                onClick={() => onChangeOwnershipTab?.(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  ownershipTab === tab.id
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {counts.filtered ?? counts.total} workspace{(counts.filtered ?? counts.total) === 1 ? "" : "s"}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[190px] sm:w-52">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery?.(e.target.value)}
              placeholder="Search name, ID, runtime..."
              aria-label="Filter rooms"
              className="w-full h-9 pl-9 pr-3 glass-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            />
          </div>

          <select
            aria-label="Filter by runtime"
            value={runtimeFilter}
            onChange={(e) => onChangeRuntimeFilter?.(e.target.value)}
            className="h-9 px-2.5 glass-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="all">All runtimes</option>
            {Object.values(PROJECT_TEMPLATES).map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex items-center p-1 glass-subtle rounded-lg border border-slate-200/75 dark:border-slate-800/75"
          >
            {[
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "paused", label: "Paused" },
              { id: "disabled", label: "Closed" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeStatusFilter?.(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort rooms"
            value={sortBy}
            onChange={(e) => onChangeSortBy?.(e.target.value)}
            className="h-9 px-2.5 glass-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name (A–Z)</option>
            <option value="active">Active first</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-9 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </div>
  );
}
