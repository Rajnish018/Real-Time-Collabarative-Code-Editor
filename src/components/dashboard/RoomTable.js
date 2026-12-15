"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  PauseCircle,
  XCircle,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Lock,
} from "lucide-react";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";
import RoomActions from "./RoomActions";
import LoadingSkeleton from "./LoadingSkeleton";
import EmptyState from "./EmptyState";

const PAGE_SIZE = 8;

function renderStatus(status) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2
          className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        Active
      </span>
    );
  }
  if (status === "paused") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <PauseCircle
          className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        />
        Paused
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
      <XCircle
        className="h-3.5 w-3.5 text-red-600 dark:text-red-400"
        aria-hidden="true"
      />
      Closed
    </span>
  );
}

export default function RoomTable({
  rooms = [],
  loading = false,
  loadError = "",
  updatingRoomId = "",
  isSubmitting = false,
  paginate = true,
  onRetry,
  onOpenRoom,
  onCopyId,
  onHostThemeToggle,
  onHostStatusChange,
  onRequestClose,
  onRemoveRecent,
  emptyStateProps,
}) {
  const [page, setPage] = useState(1);

  const totalPages = paginate ? Math.max(1, Math.ceil(rooms.length / PAGE_SIZE)) : 1;
  const safePage = Math.min(page, totalPages);

  const displayedRooms = useMemo(() => {
    if (!paginate) return rooms;
    const start = (safePage - 1) * PAGE_SIZE;
    return rooms.slice(start, start + PAGE_SIZE);
  }, [rooms, paginate, safePage]);

  return (
    <div className="glass-panel border rounded-xl overflow-hidden">
      {loadError ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-sm text-red-700 dark:text-red-400 font-medium">
            {loadError}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <LoadingSkeleton rows={4} />
      ) : rooms.length === 0 ? (
        <EmptyState {...emptyStateProps} />
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 dark:border-slate-800/75 bg-slate-100/50 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Room</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Room theme</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                {displayedRooms.map((room) => {
                  const isHost = room.role === "Host";
                  const isDisabled = room.status === "disabled";
                  const isUpdating = updatingRoomId === room.id;

                  return (
                    <tr
                      key={room.id}
                      className="hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 min-w-[240px]">
                        <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                          <span className="truncate">{room.name}</span>
                          {room.hasPassword && (
                            <Lock
                              className="h-3 w-3 text-slate-400 shrink-0"
                              title="Password protected"
                              aria-label="Password protected"
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {room.id.slice(0, 12)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {PROJECT_TEMPLATES[room.template]?.label ||
                              room.language}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {isHost ? "Host (You)" : `Host: ${room.host}`}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderStatus(room.status)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isHost && !isDisabled ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onHostThemeToggle?.(room)}
                            title="Only the host can change this room's light/dark mode"
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            {room.themeMode === "light" ? (
                              <>
                                <Sun
                                  className="h-3.5 w-3.5 text-amber-500"
                                  aria-hidden="true"
                                />
                                <span>Light</span>
                              </>
                            ) : (
                              <>
                                <Moon
                                  className="h-3.5 w-3.5 text-slate-400"
                                  aria-hidden="true"
                                />
                                <span>Dark</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {room.themeMode === "light" ? (
                              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {room.themeMode === "light" ? "Light" : "Dark"} (Host)
                            </span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(room.updatedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      <td className="py-3.5 px-5">
                        <RoomActions
                          room={room}
                          isUpdating={isUpdating}
                          isSubmitting={isSubmitting}
                          onCopyId={onCopyId}
                          onPauseOrResume={onHostStatusChange}
                          onRequestClose={onRequestClose}
                          onOpenRoom={onOpenRoom}
                          onRemoveRecent={onRemoveRecent}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Card List */}
          <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {displayedRooms.map((room) => {
              const isHost = room.role === "Host";
              const isDisabled = room.status === "disabled";
              const isUpdating = updatingRoomId === room.id;

              return (
                <div key={room.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-slate-900 dark:text-white truncate">
                        {room.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono tabular-nums">
                          {room.id.slice(0, 10)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {PROJECT_TEMPLATES[room.template]?.label || room.language}
                        </span>
                      </div>
                    </div>
                    {renderStatus(room.status)}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {isHost && !isDisabled ? (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => onHostThemeToggle?.(room)}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        {room.themeMode === "light" ? (
                          <Sun className="h-3.5 w-3.5 text-amber-500" />
                        ) : (
                          <Moon className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span>{room.themeMode === "light" ? "Light" : "Dark"}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {isHost ? "Host" : `Host: ${room.host}`}
                      </span>
                    )}

                    <RoomActions
                      room={room}
                      isUpdating={isUpdating}
                      isSubmitting={isSubmitting}
                      onCopyId={onCopyId}
                      onPauseOrResume={onHostStatusChange}
                      onRequestClose={onRequestClose}
                      onOpenRoom={onOpenRoom}
                      onRemoveRecent={onRemoveRecent}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          {paginate && totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-200/75 dark:border-slate-800/75 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                Page {safePage} of {totalPages} · {rooms.length} total
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
