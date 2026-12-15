"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  History,
  FolderGit2,
  ArrowUpRight,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";
import LoadingSkeleton from "./LoadingSkeleton";
import EmptyState from "./EmptyState";

function formatActivityTimestamp(timestamp) {
  if (!timestamp) return "Recently";
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  return parsed.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ActivityFeed({
  items = [],
  loading = false,
  onRefresh,
  onOpenRoomId,
}) {
  const [filterTab, setFilterTab] = useState("all");

  const counts = useMemo(() => {
    const snapshots = items.filter((item) => item.kind === "snapshot").length;
    const rooms = items.filter((item) => item.kind !== "snapshot").length;
    return {
      all: items.length,
      snapshots,
      rooms,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filterTab === "snapshots") {
      return items.filter((item) => item.kind === "snapshot");
    }
    if (filterTab === "rooms") {
      return items.filter((item) => item.kind !== "snapshot");
    }
    return items;
  }, [items, filterTab]);

  const activityTabs = [
    { id: "all", label: "All Activity", count: counts.all },
    { id: "snapshots", label: "Snapshots", count: counts.snapshots },
    { id: "rooms", label: "Rooms", count: counts.rooms },
  ];

  return (
    <section aria-label="Workspace activity" className="space-y-6">
      {/* Top Title Block */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 dark:text-rose-400">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Workspace activity
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Recent file snapshots and workspace updates across your coding rooms.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="self-start sm:self-auto h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b0f17] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{loading ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* Segmented Pill Filter Bar */}
      <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Filter events</span>
        </div>

        <div
          role="tablist"
          aria-label="Activity filters"
          className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-slate-100/80 dark:bg-[#0b0f17] p-1.5"
        >
          {activityTabs.map((tab) => {
            const isSelected = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => setFilterTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? "bg-white dark:bg-[#161b26] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-slate-700/70"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected
                      ? "text-rose-500 dark:text-rose-400"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feed List */}
      <div className="glass-panel border border-slate-200/80 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-2">
            <LoadingSkeleton rows={4} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-10 px-4">
            <EmptyState
              icon={Activity}
              title={
                filterTab === "all"
                  ? "No recorded activity yet"
                  : `No ${filterTab} activity found`
              }
              description="Save file snapshots inside any coding room or create a workspace to see real-time history here."
              actionLabel={filterTab !== "all" ? "Show all activity" : undefined}
              onAction={filterTab !== "all" ? () => setFilterTab("all") : undefined}
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {filteredItems.map((item) => {
              const isSnapshot = item.kind === "snapshot";
              const Icon = isSnapshot ? History : FolderGit2;
              const tplLabel =
                PROJECT_TEMPLATES[item.template]?.label ||
                item.language ||
                "Workspace";
              const canOpen =
                item.status !== "disabled" && typeof onOpenRoomId === "function";

              return (
                <li
                  key={item.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                        isSnapshot
                          ? "bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400"
                          : "bg-slate-100 dark:bg-slate-800/90 border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {item.title}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                            isSnapshot
                              ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {isSnapshot ? "Snapshot" : "Room"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {item.actor}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[180px]">
                          {item.roomName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] rounded bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                          {isSnapshot ? item.filePath || "Snapshot" : tplLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                    <time
                      dateTime={item.timestamp || undefined}
                      className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap"
                    >
                      {formatActivityTimestamp(item.timestamp)}
                    </time>

                    {canOpen && (
                      <button
                        type="button"
                        onClick={() => onOpenRoomId(item.roomId)}
                        className="h-8 px-3 rounded-lg border border-slate-200/90 dark:border-slate-700/90 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      >
                        <span>Open</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}