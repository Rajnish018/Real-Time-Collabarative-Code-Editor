"use client";

import React, { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../../context/authcontext.js";
import ThemePaletteControl from "../../components/ThemePaletteControl";
import Sidebar from "../../components/dashboard/Sidebar";
import { Menu, Code2 } from "lucide-react";

const SIDEBAR_STORAGE_KEY = "codecollab_sidebar_collapsed";

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout, user, authReady } = useAuth();
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage unavailability
    }
  }, []);

  useEffect(() => {
    if (authReady && !user) {
      router.replace("/auth/login");
    }
  }, [authReady, user, router]);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (!authReady || !user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Loading workspace...</span>
        </div>
      </div>
    );
  }

  const displayName =
    user.displayName || user.email?.split("@")[0] || "Developer";

  return (
    <div className="h-dvh w-full overflow-hidden workspace-ambient-bg text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Mobile Header Bar */}
      <header className="md:hidden h-14 shrink-0 glass-bar border-b border-slate-200/75 dark:border-slate-800/75 px-4 flex items-center justify-between z-30">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-accent-text" aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            CodeCollab
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemePaletteControl compact />
          <button
            type="button"
            onClick={() => setShowMobileSidebar(true)}
            aria-label="Open navigation"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <Sidebar
        pathname={pathname}
        collapsed={collapsed}
        mobileOpen={showMobileSidebar}
        displayName={displayName}
        email={user.email || ""}
        onNavigate={(target) => router.push(target)}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={() => setShowMobileSidebar(false)}
        onLogout={logout}
      />

      {/* Main Content Area (Header fixed inside page, content scrolls internally) */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}
