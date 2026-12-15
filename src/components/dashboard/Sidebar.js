
"use client";

import React from "react";
import {
  LayoutGrid,
  FolderGit2,
  Blocks,
  Users,
  Activity,
  User,
  Settings,
  LogOut,
  X,
  Code2,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
} from "lucide-react";

const NAV_ITEMS = [
  { path: "/dashboard", label: "Overview", icon: LayoutGrid },
  { path: "/dashboard/my-rooms", label: "My Rooms", icon: FolderGit2 },
  { path: "/dashboard/templates", label: "Templates", icon: Blocks },
  { path: "/dashboard/shared", label: "Shared With Me", icon: Users },
  { path: "/dashboard/activity", label: "Activity", icon: Activity },
  { path: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  pathname,
  collapsed = false,
  mobileOpen = false,
  displayName = "Developer",
  email = "",
  onNavigate,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}) {
  const initial = displayName?.trim()?.charAt(0)?.toUpperCase() || "D";

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        data-testid="dashboard-sidebar"
        aria-label="Dashboard sidebar"
        className={`
          fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col
          border-r border-slate-200/75 glass-bar
          transition-[width,transform] duration-200 ease-in-out
          dark:border-slate-800/75
          md:static md:z-0 md:translate-x-0
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          ${collapsed ? "w-64 md:w-[76px]" : "w-64"}
        `}
      >
        {/* Brand header */}
        <div
          className={`
            flex h-16 shrink-0 items-center border-b
            border-slate-200/75 dark:border-slate-800/75
            ${collapsed ? "justify-between px-4 md:justify-center" : "justify-between px-5"}
          `}
        >
          <button
            type="button"
            onClick={() => onNavigate?.("/dashboard")}
            title="CodeCollab Workspace"
            className="group flex min-w-0 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm shadow-accent/20 transition-transform group-hover:scale-105">
              <Code2 className="h-[19px] w-[19px]" aria-hidden="true" />
            </div>

            <div className={`min-w-0 ${collapsed ? "md:hidden" : ""}`}>
              <div className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
                CodeCollab
              </div>
              <div className="text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
                DEVELOPER WORKSPACE
              </div>
            </div>
          </button>

          {/* Mobile close */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white md:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Desktop collapse */}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white md:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Expand collapsed sidebar */}
        {collapsed && (
          <div className="hidden px-3 pt-4 md:block">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-10 w-full items-center justify-center rounded-xl border border-slate-200/70 text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav
          className="workspace-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5"
          aria-label="Workspace navigation"
        >
          <div
            className={`mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500 ${
              collapsed ? "md:hidden" : ""
            }`}
          >
            Workspace
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            const active =
              item.path === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.path ||
                  pathname?.startsWith(`${item.path}/`);

            return (
              <button
                key={item.path}
                type="button"
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  onNavigate?.(item.path);
                  onCloseMobile?.();
                }}
                className={`
                  group relative flex h-10 w-full items-center
                  rounded-xl border text-[13px] font-medium
                  transition-all duration-150
                  focus-visible:outline-none focus-visible:ring-2
                  focus-visible:ring-accent
                  ${
                    collapsed
                      ? "justify-start gap-3 px-3 md:justify-center md:px-0"
                      : "gap-3 px-3"
                  }
                  ${
                    active
                      ? "border-accent/15 bg-accent-soft text-slate-900 dark:border-accent/20 dark:text-white"
                      : "border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
                  }
                `}
              >
                {/* Active indicator */}
                {active && (
                  <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-accent md:group-hover:opacity-100" />
                )}

                <Icon
                  className={`
                    h-[18px] w-[18px] shrink-0 transition-colors
                    ${
                      active
                        ? "text-accent-text"
                        : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-300"
                    }
                  `}
                  aria-hidden="true"
                />

                <span className={`min-w-0 flex-1 truncate ${collapsed ? "md:hidden" : ""}`}>
                  {item.label}
                </span>

                {active && !collapsed && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-accent-text/70"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Account footer */}
        <div className="shrink-0 border-t border-slate-200/75 p-3 dark:border-slate-800/75">
          <button
            type="button"
            title={collapsed ? `${displayName} (${email || "Signed in"})` : undefined}
            aria-label="Open profile"
            onClick={() => {
              onNavigate?.("/dashboard/profile");
              onCloseMobile?.();
            }}
            className={`
              flex w-full items-center rounded-xl p-2 text-left
              transition-colors hover:bg-slate-100
              focus-visible:outline-none focus-visible:ring-2
              focus-visible:ring-accent
              dark:hover:bg-slate-800/70
              ${collapsed ? "gap-3 md:justify-center" : "gap-3"}
            `}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-xs font-bold text-white shadow-sm">
              {initial}
            </div>

            <div className={`min-w-0 flex-1 ${collapsed ? "md:hidden" : ""}`}>
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {displayName}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                {email || "Signed in"}
              </div>
            </div>
          </button>

          <button
            type="button"
            title={collapsed ? "Sign out" : undefined}
            aria-label="Sign out"
            onClick={onLogout}
            className={`
              mt-2 flex h-10 w-full items-center rounded-xl
              text-[13px] font-medium text-slate-600
              transition-colors hover:bg-red-500/10 hover:text-red-600
              focus-visible:outline-none focus-visible:ring-2
              focus-visible:ring-red-500
              dark:text-slate-400 dark:hover:text-red-400
              ${collapsed ? "gap-3 px-3 md:justify-center md:px-0" : "gap-3 px-3"}
            `}
          >
            <LogOut className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            <span className={collapsed ? "md:hidden" : ""}>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
