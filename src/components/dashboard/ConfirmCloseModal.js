"use client";

import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export default function ConfirmCloseModal({
  room,
  isUpdating = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!room) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isUpdating) {
        onCancel?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [room, isUpdating, onCancel]);

  if (!room) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-close-room-title"
      onClick={() => {
        if (!isUpdating) onCancel?.();
      }}
      className="fixed inset-0 bg-slate-900/45 dark:bg-black/70 backdrop-blur-sm flex justify-center items-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel border rounded-xl w-full max-w-md overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200/75 dark:border-slate-800/75 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle
              className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="confirm-close-room-title"
              className="text-base font-semibold text-slate-900 dark:text-white truncate"
            >
              Close coding room?
            </h2>
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={onCancel}
            aria-label="Cancel"
            className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Closing{" "}
            <span className="font-semibold text-slate-900 dark:text-white">
              {room.name}
            </span>{" "}
            marks the workspace as closed and disconnects active collaborators.
            You cannot reopen a closed room.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isUpdating}
              onClick={onCancel}
              className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onConfirm?.(room)}
              className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-medium whitespace-nowrap disabled:opacity-50"
            >
              {isUpdating ? "Closing..." : "Close room"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
