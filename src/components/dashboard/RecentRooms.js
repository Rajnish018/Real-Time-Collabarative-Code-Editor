
"use client";

import React from "react";
import { ArrowRight, Clock3, Layers3 } from "lucide-react";
import RoomTable from "./RoomTable";

export default function RecentRooms({
  rooms = [],
  loading = false,
  loadError = "",
  updatingRoomId = "",
  isSubmitting = false,
  onViewAll,
  onRetry,
  onOpenRoom,
  onCopyId,
  onHostThemeToggle,
  onHostStatusChange,
  onRequestClose,
  onRemoveRecent,
  emptyStateProps,
}) {
  const recentRooms = rooms.slice(0, 6);

  return (
    <section className="space-y-4">
      {/* Section header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent-text">
            <Clock3 className="h-4 w-4" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                Recent rooms
              </h2>

              {/* {!loading && !loadError && (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {rooms.length}
                </span>
              )} */}
            </div>

            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pick up where you left off.
            </p>
          </div>
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="group inline-flex w-fit items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-accent-text transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <span>View all rooms</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {/* Room table */}
      <div className="min-w-0">
        <RoomTable
          rooms={recentRooms}
          loading={loading}
          loadError={loadError}
          updatingRoomId={updatingRoomId}
          isSubmitting={isSubmitting}
          paginate={false}
          onRetry={onRetry}
          onOpenRoom={onOpenRoom}
          onCopyId={onCopyId}
          onHostThemeToggle={onHostThemeToggle}
          onHostStatusChange={onHostStatusChange}
          onRequestClose={onRequestClose}
          onRemoveRecent={onRemoveRecent}
          emptyStateProps={emptyStateProps}
        />
      </div>
    </section>
  );
}
