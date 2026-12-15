"use client";

import React from "react";
import { FolderCode, Plus, LogIn } from "lucide-react";

export default function EmptyState({
  icon: Icon = FolderCode,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon: ActionIcon = Plus,
  secondaryLabel,
  onSecondaryAction,
  secondaryIcon: SecondaryIcon = LogIn,
}) {
  return (
    <div className="p-10 sm:p-12 text-center max-w-md mx-auto space-y-4">
      <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          {title}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {description}
        </p>
      </div>
      {(actionLabel || secondaryLabel) && (
        <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
            >
              {ActionIcon && <ActionIcon className="h-4 w-4" aria-hidden="true" />}
              <span>{actionLabel}</span>
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
            >
              {SecondaryIcon && (
                <SecondaryIcon className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{secondaryLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
