
"use client";

import React from "react";
import {
  Layers3,
  UserRound,
  Activity,
  PauseCircle,
  ArrowUpRight,
} from "lucide-react";

export default function DashboardStats({ counts }) {
  const items = [
    {
      label: "Total workspaces",
      value: counts?.total ?? 0,
      description: "All created workspaces",
      icon: Layers3,
      color: "blue",
      iconBg: "bg-blue-500/10",
      iconColor: "text-blue-600 dark:text-blue-400",
    },
    {
      label: "Hosted by you",
      value: counts?.hosted ?? 0,
      description: "Workspaces you own",
      icon: UserRound,
      color: "violet",
      iconBg: "bg-violet-500/10",
      iconColor: "text-violet-600 dark:text-violet-400",
    },
    {
      label: "Active sessions",
      value: counts?.active ?? 0,
      description: "Currently running",
      icon: Activity,
      color: "emerald",
      iconBg: "bg-emerald-500/10",
      iconColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Paused",
      value: counts?.paused ?? 0,
      description: "Temporarily inactive",
      icon: PauseCircle,
      color: "amber",
      iconBg: "bg-amber-500/10",
      iconColor: "text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <section
      aria-label="Workspace statistics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {items.map((item) => {
        const Icon = item.icon;

        return (
          <article
            key={item.label}
            className="
              group relative min-w-0 overflow-hidden
              rounded-2xl border border-slate-200/80
              bg-white/80 p-5
              shadow-sm shadow-slate-900/[0.03]
              transition-all duration-300
              hover:-translate-y-1 hover:border-slate-300
              hover:shadow-lg hover:shadow-slate-900/[0.06]
              dark:border-slate-800
              dark:bg-slate-900/70
              dark:hover:border-slate-700
              dark:hover:shadow-black/20
              backdrop-blur-xl
            "
          >
            {/* Subtle decorative accent */}
            <div
              className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full ${item.iconBg} blur-2xl transition-transform duration-500 group-hover:scale-150`}
            />

            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums">
                  {typeof item.value === "number"
                    ? item.value.toLocaleString()
                    : item.value}
                </p>
              </div>

              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor} transition-transform duration-300 group-hover:scale-110`}
              >
                <Icon size={21} strokeWidth={1.9} />
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
