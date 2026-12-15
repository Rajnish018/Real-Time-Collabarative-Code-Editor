
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Code2,
  Play,
  Square,
  Zap,
  LayoutPanelLeft,
  ChevronDown,
  History,
  Download,
  Share2,
  Copy,
  Check,
  Users,
  Lock,
  Unlock,
  Pause,
  RotateCw,
  Monitor,
  Smartphone,
  Maximize2,
  PanelLeft,
  Terminal,
  Save,
  User,
} from "lucide-react";

import ThemePaletteControl from "../ThemePaletteControl";
import CollaboratorAvatar from "./CollaboratorAvatar";

/**
 * Remove duplicate collaborators using their UID.
 * Keeps the latest entry received for each user.
 */
function getUniqueCollaborators(users = []) {
  const uniqueUsers = new Map();

  users.forEach((member) => {
    if (!member?.uid) return;
    uniqueUsers.set(member.uid, member);
  });

  return Array.from(uniqueUsers.values());
}

export default function IdeNavbar({
  roomName,
  templateLabel,
  roomStatus,
  saveStatusLabel,
  saveStatusTone = "synced",
  activeFilePath,
  collabStatus = "connected",
  users = [],
  currentUser,
  isOwner = false,
  isRunning = false,
  isExecutionActive = false,
  autoRun = true,
  activeRuntime = "web",
  isLiveServerMode = true,
  layoutMode = "split",
  previewViewport = "desktop",
  showSidebar = true,
  showBottomPanel = true,
  showDrawer = false,
  canDownloadWorkspace = false,
  isDownloadingProject = false,
  allowDownload = false,
  copied = false,
  roomThemeMode = "dark",
  roomThemePalette = "blue",
  onBack,
  onRun,
  onStop,
  onToggleAutoRun,
  onChangeLayoutMode,
  onChangePreviewViewport,
  onRefreshPreview,
  onToggleSidebar,
  onToggleBottomPanel,
  onToggleHistory,
  onSaveSnapshot,
  onDownloadProject,
  onCopyRoomId,
  onShareRoom,
  onToggleDownloadPermission,
  onUpdateRoomStatus,
  onHostAppearanceChange,
  onJumpToCollaborator,
  onOpenProfile,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const navRef = useRef(null);

  // Always use unique collaborators throughout this navbar.
  const uniqueUsers = getUniqueCollaborators(users);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleMenu = (name) =>
    setOpenMenu((prev) => (prev === name ? null : name));

  const userDisplayName =
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "Account";

  return (
    <header
      ref={navRef}
      data-testid="ide-navbar"
      className="sticky top-0 z-30 h-12 border-b border-slate-200/75 dark:border-slate-800/75 glass-bar px-3 flex items-center justify-between gap-3 shrink-0"
    >
      {/* LEFT: Back, App Logo, Project Name, Save Status */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onBack}
          title="Back to dashboard"
          aria-label="Back to dashboard"
          className="h-8 w-8 rounded-md border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <Code2
            className="h-4 w-4 text-accent-text shrink-0"
            aria-hidden="true"
          />

          <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[130px] sm:max-w-[200px]">
            {roomName}
          </h1>

          <span
            className="text-slate-300 dark:text-slate-700 hidden lg:inline"
            aria-hidden="true"
          >
            ·
          </span>

          <span
            data-testid="navbar-save-status"
            className={`hidden md:inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${
              saveStatusTone === "saving"
                ? "text-accent-text"
                : saveStatusTone === "warning"
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                saveStatusTone === "saving"
                  ? "bg-accent"
                  : saveStatusTone === "warning"
                  ? "bg-amber-500"
                  : "bg-emerald-500 dark:bg-emerald-400"
              }`}
              aria-hidden="true"
            />

            <span>{saveStatusLabel}</span>
          </span>
        </div>
      </div>

      {/* CENTER: Active File, Template Context & Collaboration Status */}
      <div className="hidden xl:flex items-center gap-2 min-w-0 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono text-slate-700 dark:text-slate-200 truncate max-w-[220px]">
          {activeFilePath || "No open file"}
        </span>

        <span aria-hidden="true">·</span>

        <span className="whitespace-nowrap">{templateLabel}</span>

        <span aria-hidden="true">·</span>

        <span
          className={`whitespace-nowrap ${
            roomStatus === "paused"
              ? "text-amber-600 dark:text-amber-400"
              : collabStatus === "connected"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-amber-600 dark:text-amber-400"
          }`}
        >
          {roomStatus === "paused"
            ? "Read-only"
            : collabStatus === "connected"
            ? "Realtime"
            : collabStatus === "reconnecting"
            ? "Reconnecting"
            : "Offline"}
        </span>
      </div>

      {/* RIGHT: IDE CONTROLS */}
      <div className="flex items-center gap-1.5 shrink-0">

        {/* RUN / STOP / AUTO-RUN */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={isRunning}
            onClick={onRun}
            title="Run project (Ctrl/Cmd + Enter)"
            aria-label="Run project"
            className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            {isRunning ? (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}

            <span>{isRunning ? "Running" : "Run"}</span>
          </button>

          <button
            type="button"
            disabled={!isExecutionActive && !isRunning}
            onClick={onStop}
            title="Stop execution"
            aria-label="Stop execution"
            className="h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 hover:border-red-300 dark:hover:border-red-800 text-slate-700 dark:text-slate-200 hover:text-red-700 dark:hover:text-red-300 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Stop</span>
          </button>

          {isLiveServerMode && (
            <button
              type="button"
              onClick={() => onToggleAutoRun?.(!autoRun)}
              aria-pressed={autoRun}
              title={
                autoRun
                  ? "Auto-run enabled (click to disable)"
                  : "Auto-run disabled (click to enable)"
              }
              className={`hidden sm:inline-flex h-8 px-2 rounded-md border text-xs font-medium items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                autoRun
                  ? "border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400"
              }`}
            >
              <Zap className="h-3 w-3" aria-hidden="true" />
              <span className="hidden lg:inline">Auto</span>
            </button>
          )}
        </div>

        {/* PREVIEW & LAYOUT CONTROLS */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu("preview")}
            aria-expanded={openMenu === "preview"}
            title="Preview & layout controls"
            className="h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <LayoutPanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Layout</span>
            <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
          </button>

          {openMenu === "preview" && (
            <div className="absolute right-0 top-10 w-60 glass-panel border rounded-xl z-50 p-1.5 space-y-1 text-xs shadow-lg">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Panels
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleSidebar?.();
                  setOpenMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-slate-700 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-2">
                  <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Sidebar
                </span>

                <span className="text-[11px] text-slate-400">
                  {showSidebar ? "Shown" : "Hidden"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleBottomPanel?.();
                  setOpenMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-slate-700 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                  Terminal & Console
                </span>

                <span className="text-[11px] text-slate-400">
                  {showBottomPanel ? "Shown" : "Hidden"}
                </span>
              </button>

              <div className="border-t border-slate-200 dark:border-slate-800 my-1" />

              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Workspace Mode
              </div>

              {[
                { id: "split", label: "Split Editor & Preview" },
                { id: "editor-full", label: "Fullscreen Editor" },
                { id: "preview-full", label: "Fullscreen Preview" },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    onChangeLayoutMode?.(mode.id);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-md flex items-center justify-between ${
                    layoutMode === mode.id
                      ? "bg-accent-soft text-slate-900 dark:text-white font-medium"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {mode.label}
                  </span>

                  {layoutMode === mode.id && (
                    <Check className="h-3.5 w-3.5 text-accent-text" />
                  )}
                </button>
              ))}

              {isLiveServerMode && (
                <>
                  <div className="border-t border-slate-200 dark:border-slate-800 my-1" />

                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Preview Viewport
                  </div>

                  <div className="px-2 py-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onChangePreviewViewport?.("desktop");
                        setOpenMenu(null);
                      }}
                      className={`flex-1 h-7 rounded flex items-center justify-center gap-1 ${
                        previewViewport === "desktop"
                          ? "bg-accent text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      Desktop
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onChangePreviewViewport?.("mobile");
                        setOpenMenu(null);
                      }}
                      className={`flex-1 h-7 rounded flex items-center justify-center gap-1 ${
                        previewViewport === "mobile"
                          ? "bg-accent text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <Smartphone className="h-3 w-3" />
                      Mobile
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onRefreshPreview?.();
                      setOpenMenu(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Refresh Preview
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* HISTORY & SNAPSHOT */}
        <button
          type="button"
          onClick={onToggleHistory}
          title="Snapshots & history"
          aria-label="Snapshots and history"
          className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            showDrawer
              ? "border-accent bg-accent-soft text-slate-900 dark:text-white"
              : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">History</span>
        </button>

        {roomStatus === "active" && activeFilePath && (
          <button
            type="button"
            onClick={onSaveSnapshot}
            title="Save file snapshot"
            aria-label="Save file snapshot"
            className="hidden sm:inline-flex h-8 w-8 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 items-center justify-center transition-colors shrink-0"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {/* DOWNLOAD PROJECT */}
        {canDownloadWorkspace ? (
          <button
            type="button"
            disabled={isDownloadingProject}
            onClick={onDownloadProject}
            title="Download project ZIP"
            aria-label="Download project ZIP"
            className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />

            <span className="hidden xl:inline">
              {isDownloadingProject ? "Zipping..." : "Download"}
            </span>
          </button>
        ) : (
          <span
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2 rounded-md border border-slate-200/75 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0"
            title="Downloads restricted by host"
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
          </span>
        )}

        {/* SHARE & ROOM SETTINGS */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu("share")}
            aria-expanded={openMenu === "share"}
            title="Share & workspace access"
            className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Share</span>
          </button>

          {openMenu === "share" && (
            <div className="absolute right-0 top-10 w-64 glass-panel border rounded-xl z-50 p-1.5 space-y-1 text-xs shadow-lg">
              <button
                type="button"
                onClick={() => {
                  onCopyRoomId?.();
                  setOpenMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}

                <span>{copied ? "Room ID copied" : "Copy Room ID"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onShareRoom?.();
                  setOpenMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share Workspace Link</span>
              </button>

              {isOwner && (
                <>
                  <div className="border-t border-slate-200 dark:border-slate-800 my-1" />

                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Host Controls
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleDownloadPermission?.()}
                    className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-slate-700 dark:text-slate-200"
                  >
                    <span className="inline-flex items-center gap-2">
                      {allowDownload ? (
                        <Unlock className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}

                      <span>Collaborator ZIP</span>
                    </span>

                    <span className="text-[11px] font-medium text-slate-500">
                      {allowDownload ? "Allowed" : "Host only"}
                    </span>
                  </button>

                  {roomStatus === "active" ? (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateRoomStatus?.("paused");
                        setOpenMenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-md hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-2 text-amber-700 dark:text-amber-300"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause Room (Read-only)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateRoomStatus?.("active");
                        setOpenMenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 text-emerald-700 dark:text-emerald-300"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Resume Room</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateRoomStatus?.("disabled");
                      setOpenMenu(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 text-red-600 dark:text-red-400"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>Close Room</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* HOST THEME CONTROL */}
        {isOwner && (
          <div className="hidden md:block">
            <ThemePaletteControl
              compact
              valueTheme={roomThemeMode}
              valuePalette={roomThemePalette}
              labelPrefix="Room"
              onChangeTheme={(nextMode) =>
                onHostAppearanceChange?.({ nextThemeMode: nextMode })
              }
              onChangePalette={(nextPalette) =>
                onHostAppearanceChange?.({ nextThemePalette: nextPalette })
              }
            />
          </div>
        )}

        {/* COLLABORATORS */}
        <div className="relative flex items-center gap-1.5">
          {uniqueUsers.length > 0 && (
            <div className="hidden sm:flex items-center -space-x-1.5">
              {uniqueUsers.slice(0, 3).map((member) => (
                <CollaboratorAvatar
                  key={member.uid}
                  member={member}
                  size="sm"
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => toggleMenu("members")}
            aria-expanded={openMenu === "members"}
            title="Active collaborators"
            aria-label="Active collaborators"
            className="h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums"
          >
            <Users className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>{uniqueUsers.length}</span>
          </button>

          {openMenu === "members" && (
            <div className="absolute right-0 top-10 w-72 glass-panel border rounded-xl z-50 overflow-hidden shadow-lg">
              <div className="px-3.5 py-2.5 border-b border-slate-200/75 dark:border-slate-800/75 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Active collaborators ({uniqueUsers.length})
              </div>

              <div className="max-h-72 overflow-y-auto workspace-scroll divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {uniqueUsers.map((member) => {
                  const isSelf = member.uid === currentUser?.uid;

                  const canJump =
                    !isSelf &&
                    (member.activeFileId || member.activeFilePath);

                  return (
                    <div
                      key={member.uid}
                      onClick={() => {
                        if (canJump) {
                          onJumpToCollaborator?.(member);
                          setOpenMenu(null);
                        }
                      }}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs ${
                        canJump
                          ? "hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CollaboratorAvatar
                          member={member}
                          size="md"
                          showTooltip={false}
                        />

                        <div className="min-w-0">
                          <div className="text-slate-900 dark:text-slate-100 font-medium truncate">
                            {member.name}
                            {isSelf ? " (You)" : ""}
                          </div>

                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {member.activeFilePath
                              ? `${member.activeFilePath}${
                                  member.cursorLine
                                    ? ` · Ln ${member.cursorLine}, Col ${
                                        member.cursorColumn || 1
                                      }`
                                    : ""
                                }`
                              : "Browsing workspace"}
                          </div>
                        </div>
                      </div>

                      {member.isHost && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          Host
                        </span>
                      )}
                    </div>
                  );
                })}

                {uniqueUsers.length === 0 && (
                  <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No active collaborators.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* USER PROFILE */}
        <button
          type="button"
          onClick={onOpenProfile}
          title={`Signed in as ${userDisplayName} — Open profile`}
          aria-label="Open developer profile"
          className="h-8 w-8 rounded-md border border-slate-300 dark:border-slate-700 bg-accent text-white text-xs font-semibold inline-flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
        >
          {currentUser?.photoURL ? (
            <User className="h-4 w-4" aria-hidden="true" />
          ) : (
            userDisplayName.charAt(0).toUpperCase()
          )}
        </button>
      </div>
    </header>
  );
}
