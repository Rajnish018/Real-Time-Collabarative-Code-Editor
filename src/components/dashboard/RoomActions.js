"use client";

import React from "react";
import { Copy, Pause, Play, Square, ArrowUpRight, Trash2 } from "lucide-react";

export default function RoomActions({
  room,
  isUpdating = false,
  isSubmitting = false,
  onCopyId,
  onPauseOrResume,
  onRequestClose,
  onOpenRoom,
  onRemoveRecent,
}) {
  const isHost = room.role === "Host";
  const isDisabled = room.status === "disabled";

  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => onCopyId?.(room.id)}
        title="Copy room ID"
        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden xl:inline">Copy ID</span>
      </button>

      {isHost && !isDisabled && (
        <>
          {room.status === "active" ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onPauseOrResume?.(room, "paused")}
              className="h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onPauseOrResume?.(room, "active")}
              className="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>
          )}

          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onRequestClose?.(room)}
            title="Close room permanently"
            className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-700 dark:text-red-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            <span>Close</span>
          </button>
        </>
      )}

      {!isDisabled && (
        <button
          type="button"
          onClick={() => onOpenRoom?.(room)}
          disabled={isSubmitting}
          className="h-8 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <span>{room.status === "paused" ? "View" : "Open"}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {!isHost && (
        <button
          type="button"
          onClick={() => onRemoveRecent?.(room.id)}
          title="Remove from list"
          aria-label="Remove from list"
          className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center transition-colors shrink-0"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
