"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import {
  ArrowLeft,
  RotateCcw,
  X,
  FileCode2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  FolderTree,
  Search,
  Wand2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import toast from "react-hot-toast";
import { v4 as uuidv4 } from "uuid";
import { useAuth } from "../../../context/authcontext";
import { useTheme } from "../../../context/themecontext";
import {
  BLUEPRINT_LIMITS,
  isValidBlueprintId,
  isValidFilePath,
} from "../../../lib/validation";
import {
  COLLABORATOR_COLORS,
  PROJECT_TEMPLATES,
  detectExecutionRuntime,
  getCollaboratorColor,
  getMonacoLanguage,
  inferLanguageFromPath,
  normalizeFilePath,
} from "../../../lib/projectTemplates";
import { buildLivePreview } from "../../../lib/liveRunner";
import {
  downloadProjectArchive,
  downloadSingleFile,
  isRoomAccessVerified,
  markRoomAccessVerified,
  verifyRoomPassword,
} from "../../../lib/roomSecurity";
import FileExplorer from "../../../components/ide/FileExplorer";
import FileSearchPane from "../../../components/ide/FileSearchPane";
import IdeNavbar from "../../../components/ide/IdeNavbar";
import LivePreviewPane from "../../../components/ide/LivePreviewPane";
import TerminalOutputPane from "../../../components/ide/TerminalOutputPane";
import BottomPanel from "../../../components/ide/BottomPanel";
import CollaboratorAvatar from "../../../components/ide/CollaboratorAvatar";

function getColorIndex(colorHex) {
  const idx = COLLABORATOR_COLORS.indexOf(colorHex);
  return idx >= 0 ? idx : 0;
}

// Keep one presence record per user. If the API returns duplicate UIDs,
// the latest record in the response is retained.
function normalizeCollaborators(members = []) {
  const unique = new Map();

  for (const member of members) {
    if (!member?.uid) continue;
    unique.set(member.uid, member);
  }

  return Array.from(unique.values());
}

export default function EditorPage() {
  const { roomId } = useParams();
  const router = useRouter();
  const { user, authReady } = useAuth();
  const { theme, setRoomThemeOverride, clearRoomThemeOverride } = useTheme();

  // Room metadata
  const [roomName, setRoomName] = useState("Collaborative Workspace");
  const [ownerId, setOwnerId] = useState(null);
  const [roomStatus, setRoomStatus] = useState("active");
  const [roomTemplate, setRoomTemplate] = useState("react");
  const [roomThemeMode, setRoomThemeMode] = useState("dark");
  const [roomThemePalette, setRoomThemePalette] = useState("blue");
  const [legacyCode, setLegacyCode] = useState("");
  const [isSynced, setIsSynced] = useState(false);
  const [allowDownload, setAllowDownload] = useState(false);
  const [requiresPasswordPrompt, setRequiresPasswordPrompt] = useState(false);
  const [lockedRoomInfo, setLockedRoomInfo] = useState(null);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockAttempt, setUnlockAttempt] = useState(0);
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [isDownloadingProject, setIsDownloadingProject] = useState(false);

  // Multi-file project state
  const [files, setFiles] = useState([]);
  const [filesLoaded, setFilesLoaded] = useState(false);
  const [openFileIds, setOpenFileIds] = useState([]);
  const [activeFileId, setActiveFileId] = useState(null);
  const [selectedFolderPath, setSelectedFolderPath] = useState("");
  const [drafts, setDrafts] = useState({});
  const [dirtyFileIds, setDirtyFileIds] = useState(() => new Set());
  const [savingCount, setSavingCount] = useState(0);

  // Collaboration & history state
  const [users, setUsers] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [copied, setCopied] = useState(false);
  const [collabStatus, setCollabStatus] = useState("connected");

  // IDE panels & resizable layout state
  const [showSidebar, setShowSidebar] = useState(true);
  const [sidebarView, setSidebarView] = useState("explorer");
  const [sidebarWidth, setSidebarWidth] = useState(248);
  const [layoutMode, setLayoutMode] = useState("split");
  const [previewWidthPct, setPreviewWidthPct] = useState(44);
  const [previewViewport, setPreviewViewport] = useState("desktop");
  const [showBottomPanel, setShowBottomPanel] = useState(true);
  const [bottomTab, setBottomTab] = useState("terminal");
  const [bottomHeight, setBottomHeight] = useState(196);

  // Permanent live runner state
  const [autoRun, setAutoRun] = useState(true);
  const [runId, setRunId] = useState(1);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [previewStatus, setPreviewStatus] = useState("idle");
  const [previewDoc, setPreviewDoc] = useState("");
  const [previewServerError, setPreviewServerError] = useState("");
  const [compileErrors, setCompileErrors] = useState([]);
  const [runtimeErrors, setRuntimeErrors] = useState([]);
  const [consoleLogs, setConsoleLogs] = useState([]);
  const [outputLogs, setOutputLogs] = useState([]);

  // Controlled terminal state
  const [terminalEntries, setTerminalEntries] = useState([]);
  const [terminalCwd, setTerminalCwd] = useState("");
  const [isRunningTerminal, setIsRunningTerminal] = useState(false);

  // Native (C / C++ / Python) runner state
  const [programStdin, setProgramStdin] = useState("");
  const [isRunningNative, setIsRunningNative] = useState(false);
  const [wasNativeStopped, setWasNativeStopped] = useState(false);
  const [nativeRunResult, setNativeRunResult] = useState(null);

  // Refs for debounced sync, presence, Monaco instance, resizing & runner isolation
  const draftsRef = useRef({});
  const lastSyncedRef = useRef({});
  const debounceTimersRef = useRef({});
  const autoRunTimerRef = useRef(null);
  const currentRunIdRef = useRef(1);
  const previewStatusRef = useRef("idle");
  const compileErrorsRef = useRef([]);
  const iframeRef = useRef(null);
  const nativeAbortRef = useRef(null);
  const workbenchRef = useRef(null);
  const filesRef = useRef([]);
  const roomTemplateRef = useRef("react");
  const activeFileRef = useRef(null);

  // Monaco & real-time presence refs
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const remoteDecorationsRef = useRef(null);
  const remoteWidgetsRef = useRef([]);
  const presenceTimerRef = useRef(null);
  const localPresenceRef = useRef({
    activeFileId: null,
    activeFilePath: null,
    cursorLine: 1,
    cursorColumn: 1,
    selectionStartLine: 1,
    selectionStartColumn: 1,
    selectionEndLine: 1,
    selectionEndColumn: 1,
  });
  const lastPublishedPresenceKeyRef = useRef("");

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  useEffect(() => {
    roomTemplateRef.current = roomTemplate;
  }, [roomTemplate]);

  useEffect(() => {
    previewStatusRef.current = previewStatus;
  }, [previewStatus]);

  useEffect(() => {
    compileErrorsRef.current = compileErrors;
  }, [compileErrors]);

  useEffect(() => {
    setRoomThemeOverride({ theme: roomThemeMode, palette: roomThemePalette });
  }, [roomThemeMode, roomThemePalette, setRoomThemeOverride]);

  useEffect(() => {
    return () => {
      clearRoomThemeOverride();
    };
  }, [clearRoomThemeOverride]);

  useEffect(() => {
    if (authReady && !user) {
      router.replace("/auth/login");
    }
  }, [authReady, user, router]);

  // Inject dynamic CSS classes for the 8 deterministic collaborator cursor/selection colors
  useEffect(() => {
    const styleId = "collab-cursor-palette-styles";
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = COLLABORATOR_COLORS.map(
      (hex, idx) => `
      .collab-cursor-${idx} {
        border-left: 2px solid ${hex};
        margin-left: -1px;
        box-sizing: border-box;
      }
      .collab-selection-${idx} {
        background-color: ${hex}33;
        border-radius: 2px;
      }
    `
    ).join("\n");
    document.head.appendChild(style);
  }, []);

  const fileMapById = useMemo(() => {
    const map = new Map();
    for (const f of files) {
      map.set(f.fileId, f);
    }
    return map;
  }, [files]);

  const activeFile = activeFileId ? fileMapById.get(activeFileId) || null : null;
  const activeCode = activeFile
    ? drafts[activeFile.fileId] ?? activeFile.content ?? ""
    : "";

  useEffect(() => {
    activeFileRef.current = activeFile;
  }, [activeFile]);

  const activeRuntime = useMemo(
    () => detectExecutionRuntime(activeFile, roomTemplate),
    [activeFile, roomTemplate]
  );

  // Map other active collaborators per fileId for tabs and explorer
  const otherCollaborators = useMemo(
    () =>
      normalizeCollaborators(users).filter(
        (member) => member.uid !== user?.uid
      ),
    [users, user?.uid]
  );

  const collaboratorsByFile = useMemo(() => {
    const map = new Map();
    for (const member of otherCollaborators) {
      let targetFileId = member.activeFileId;
      if (!targetFileId && member.activeFilePath) {
        const matched = files.find(
          (f) => f.kind === "file" && f.path === member.activeFilePath
        );
        targetFileId = matched?.fileId;
      }
      if (!targetFileId) continue;
      const existingList = map.get(targetFileId) || [];
      existingList.push(member);
      map.set(targetFileId, existingList);
    }
    return map;
  }, [otherCollaborators, files]);

  // Debounced MongoDB presence publisher (cursors, selections, active file)
  const schedulePresenceSync = useCallback(
    (delayMs = 800) => {
      if (
        !user?.uid ||
        !isValidBlueprintId(roomId) ||
        (roomStatus !== "active" && roomStatus !== "paused")
      ) {
        return;
      }

      if (presenceTimerRef.current) {
        clearTimeout(presenceTimerRef.current);
      }

      presenceTimerRef.current = setTimeout(async () => {
        const p = localPresenceRef.current;
        if (!p.activeFileId || !p.activeFilePath) return;
        if (!isValidBlueprintId(p.activeFileId) || !isValidFilePath(p.activeFilePath)) {
          return;
        }

        const key = [
          p.activeFileId,
          p.activeFilePath,
          p.cursorLine,
          p.cursorColumn,
          p.selectionStartLine,
          p.selectionStartColumn,
          p.selectionEndLine,
          p.selectionEndColumn,
        ].join("|");

        if (key === lastPublishedPresenceKeyRef.current) return;

        const clampInt = (n, max) =>
          Math.max(1, Math.min(max, Math.floor(Number(n) || 1)));

        const payload = {
          activeFileId: p.activeFileId,
          activeFilePath: p.activeFilePath,
          cursorLine: clampInt(p.cursorLine, BLUEPRINT_LIMITS.cursorLineMax),
          cursorColumn: clampInt(p.cursorColumn, BLUEPRINT_LIMITS.cursorColumnMax),
          selectionStartLine: clampInt(
            p.selectionStartLine,
            BLUEPRINT_LIMITS.cursorLineMax
          ),
          selectionStartColumn: clampInt(
            p.selectionStartColumn,
            BLUEPRINT_LIMITS.cursorColumnMax
          ),
          selectionEndLine: clampInt(
            p.selectionEndLine,
            BLUEPRINT_LIMITS.cursorLineMax
          ),
          selectionEndColumn: clampInt(
            p.selectionEndColumn,
            BLUEPRINT_LIMITS.cursorColumnMax
          ),
        };

        try {
          await fetch(`/api/rooms/${encodeURIComponent(roomId)}/presence`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload),
          });
          lastPublishedPresenceKeyRef.current = key;
        } catch {
          // Presence update may fail silently if user just disconnected or room closed
        }
      }, delayMs);
    },
    [roomId, roomStatus, user?.uid]
  );

  // Sync active file into presence whenever the active tab changes
  useEffect(() => {
    if (!activeFile) return;
    if (
      localPresenceRef.current.activeFileId !== activeFile.fileId ||
      localPresenceRef.current.activeFilePath !== activeFile.path
    ) {
      localPresenceRef.current = {
        ...localPresenceRef.current,
        activeFileId: activeFile.fileId,
        activeFilePath: activeFile.path,
      };
      schedulePresenceSync(300);
    }
  }, [activeFile, schedulePresenceSync]);

  // Render remote collaborators' cursors, selections, and floating name labels in Monaco
  const renderRemoteCursors = useCallback(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const currentFile = activeFileRef.current;
    if (!editor || !monaco || !currentFile) return;

    const model = editor.getModel();
    if (!model) return;

    // Clean up old ContentWidgets
    for (const widget of remoteWidgetsRef.current) {
      try {
        editor.removeContentWidget(widget);
      } catch {
        // ignore
      }
    }
    remoteWidgetsRef.current = [];

    const remoteInThisFile = otherCollaborators.filter(
      (m) =>
        m.activeFileId === currentFile.fileId ||
        m.activeFilePath === currentFile.path
    );

    const lineCount = Math.max(1, model.getLineCount());
    const clampLine = (l) => Math.max(1, Math.min(lineCount, Number(l) || 1));
    const clampCol = (l, c) =>
      Math.max(1, Math.min(model.getLineMaxColumn(l), Number(c) || 1));

    const newDecorations = [];

    for (const member of remoteInThisFile) {
      const color = member.color || getCollaboratorColor(member.uid);
      const colorIdx = getColorIndex(color);

      const cLine = clampLine(member.cursorLine);
      const cCol = clampCol(cLine, member.cursorColumn);

      // Cursor caret decoration
      newDecorations.push({
        range: new monaco.Range(cLine, cCol, cLine, cCol),
        options: {
          beforeContentClassName: `collab-cursor-${colorIdx}`,
          stickiness:
            monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      });

      // Selection range decoration (if non-empty)
      const sStartLine = clampLine(member.selectionStartLine || cLine);
      const sStartCol = clampCol(sStartLine, member.selectionStartColumn || cCol);
      const sEndLine = clampLine(member.selectionEndLine || cLine);
      const sEndCol = clampCol(sEndLine, member.selectionEndColumn || cCol);

      if (sStartLine !== sEndLine || sStartCol !== sEndCol) {
        const range = new monaco.Range(sStartLine, sStartCol, sEndLine, sEndCol);
        newDecorations.push({
          range,
          options: {
            className: `collab-selection-${colorIdx}`,
            hoverMessage: { value: `${member.name}'s selection` },
            stickiness:
              monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        });
      }

      // Floating collaborator name badge at cursor position
      const widgetNode = document.createElement("div");
      widgetNode.className =
        "pointer-events-none select-none px-1.5 py-0.5 rounded text-[10px] font-semibold text-white whitespace-nowrap shadow-xs";
      widgetNode.style.backgroundColor = color;
      widgetNode.style.lineHeight = "1.2";
      widgetNode.style.zIndex = "20";
      widgetNode.textContent = member.name || "Collaborator";

      const widget = {
        getId: () => `collab-cursor-widget-${member.uid}`,
        getDomNode: () => widgetNode,
        getPosition: () => ({
          position: { lineNumber: cLine, column: cCol },
          preference: [
            monaco.editor.ContentWidgetPositionPreference.ABOVE,
            monaco.editor.ContentWidgetPositionPreference.BELOW,
          ],
        }),
      };
      editor.addContentWidget(widget);
      remoteWidgetsRef.current.push(widget);
    }

    if (!remoteDecorationsRef.current) {
      remoteDecorationsRef.current = editor.createDecorationsCollection([]);
    }
    remoteDecorationsRef.current.set(newDecorations);
  }, [otherCollaborators]);

  useEffect(() => {
    renderRemoteCursors();
  }, [renderRemoteCursors, activeFileId, activeCode]);

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    remoteDecorationsRef.current = editor.createDecorationsCollection([]);

    editor.onDidChangeCursorSelection((e) => {
      const file = activeFileRef.current;
      if (!file) return;
      const pos = editor.getPosition();
      const sel = e.selection;
      localPresenceRef.current = {
        activeFileId: file.fileId,
        activeFilePath: file.path,
        cursorLine: pos?.lineNumber || 1,
        cursorColumn: pos?.column || 1,
        selectionStartLine: sel?.startLineNumber || pos?.lineNumber || 1,
        selectionStartColumn: sel?.startColumn || pos?.column || 1,
        selectionEndLine: sel?.endLineNumber || pos?.lineNumber || 1,
        selectionEndColumn: sel?.endColumn || pos?.column || 1,
      };
      schedulePresenceSync(900);
    });

    renderRemoteCursors();
  };

  const appendOutputLog = useCallback((source, message, level = "info") => {
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setOutputLogs((prev) => [
      ...prev.slice(-119),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        source,
        level,
        message,
        timestamp,
      },
    ]);
  }, []);

  // Execute web bundler (React / HTML / JS) and update permanent right preview panel
  const runWebPreview = useCallback(
    (clearLogs = false) => {
      const currentFiles = filesRef.current;
      if (layoutMode === "editor-full") {
        setLayoutMode("split");
      }

      if (!currentFiles || currentFiles.length === 0) {
        setPreviewDoc("");
        setCompileErrors([]);
        setPreviewServerError("");
        setPreviewStatus("idle");
        return;
      }

      const mergedFiles = currentFiles.map((f) => ({
        ...f,
        content:
          draftsRef.current[f.fileId] !== undefined
            ? draftsRef.current[f.fileId]
            : f.content ?? "",
      }));

      const nextRunId = currentRunIdRef.current + 1;
      currentRunIdRef.current = nextRunId;
      setRunId(nextRunId);
      setPreviewStatus("running");
      setPreviewServerError("");
      setRuntimeErrors([]);
      if (clearLogs) {
        setConsoleLogs([]);
      }

      try {
        const result = buildLivePreview({
          files: mergedFiles,
          template: roomTemplateRef.current,
          runId: nextRunId,
        });
        compileErrorsRef.current = result.compileErrors;
        setCompileErrors(result.compileErrors);
        setPreviewDoc(result.htmlDoc);

        if (result.compileErrors.length > 0) {
          setPreviewStatus("error");
          appendOutputLog(
            "build",
            `Compilation failed with ${result.compileErrors.length} error(s).`,
            "error"
          );
        } else {
          setPreviewStatus("rendered");
          const entrySummary =
            result.entryPaths[0] || result.autoMountAppPath || "index.html";
          appendOutputLog(
            "build",
            `Compiled ${result.moduleCount} module(s) & ${result.cssCount} stylesheet(s) -> ${entrySummary}`,
            "success"
          );
        }
      } catch (err) {
        const msg = err?.message || "Failed to compile workspace bundle.";
        setPreviewServerError(msg);
        setPreviewStatus("error");
        appendOutputLog("build", msg, "error");
      }
    },
    [appendOutputLog, layoutMode]
  );

  // Execute C, C++, or Python on the server runtime
  const runNativeCode = useCallback(
    async (runtimeOverride) => {
      const currentFiles = filesRef.current;
      const targetRuntime =
        runtimeOverride ||
        detectExecutionRuntime(activeFileRef.current, roomTemplateRef.current);
      if (targetRuntime === "web" || !currentFiles.length) return;

      let accessToken = null;
      try {
        accessToken = localStorage.getItem("accessToken");
      } catch {
        accessToken = null;
      }

      if (layoutMode === "editor-full") {
        setLayoutMode("split");
      }

      const mergedFiles = currentFiles
        .filter((f) => f.kind === "file")
        .map((f) => ({
          path: f.path,
          kind: f.kind,
          content:
            draftsRef.current[f.fileId] !== undefined
              ? draftsRef.current[f.fileId]
              : f.content ?? "",
        }));

      if (nativeAbortRef.current) {
        nativeAbortRef.current.abort();
      }
      const controller = new AbortController();
      nativeAbortRef.current = controller;

      setWasNativeStopped(false);
      setIsRunningNative(true);
      appendOutputLog(
        targetRuntime,
        `Executing ${activeFileRef.current?.path || targetRuntime}...`,
        "info"
      );

      try {
        const res = await fetch("/api/run-code", {
          method: "POST",
          signal: controller.signal,
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            language: targetRuntime,
            files: mergedFiles,
            entryPath: activeFileRef.current?.path || "",
            stdin: programStdin,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          const msg = data?.error || "Execution failed.";
          toast.error(msg);
          setNativeRunResult({
            stage: "run",
            entryPath: activeFileRef.current?.path || "",
            exitCode: 1,
            stdout: "",
            stderr: msg,
            durationMs: 0,
            problems: [],
          });
          appendOutputLog(targetRuntime, msg, "error");
          return;
        }

        setNativeRunResult(data);
        setCompileErrors([]);
        setRuntimeErrors(Array.isArray(data.problems) ? data.problems : []);
        appendOutputLog(
          targetRuntime,
          `Exited with code ${data.exitCode} in ${data.durationMs ?? 0} ms`,
          data.exitCode === 0 ? "success" : "error"
        );

        const timestamp = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        const logEntries = [];
        if (data.stdout) {
          logEntries.push({
            id: `${Date.now()}-out`,
            level: "log",
            message: data.stdout.trimEnd(),
            timestamp,
          });
        }
        if (data.stderr) {
          logEntries.push({
            id: `${Date.now()}-err`,
            level: data.exitCode === 0 ? "warn" : "error",
            message: data.stderr.trimEnd(),
            timestamp,
          });
        }
        if (logEntries.length > 0) {
          setConsoleLogs((prev) => [...prev.slice(-97), ...logEntries]);
        }
      } catch (err) {
        if (err?.name === "AbortError") {
          return;
        }
        toast.error("Failed to execute program.");
        appendOutputLog(targetRuntime, "Execution request failed.", "error");
        console.error(err);
      } finally {
        if (nativeAbortRef.current === controller) {
          nativeAbortRef.current = null;
        }
        setIsRunningNative(false);
      }
    },
    [appendOutputLog, layoutMode, programStdin]
  );

  const runCurrentProject = useCallback(
    (clearLogs = false) => {
      const rt = detectExecutionRuntime(
        activeFileRef.current,
        roomTemplateRef.current
      );
      if (rt === "python" || rt === "cpp" || rt === "c") {
        runNativeCode(rt);
      } else {
        runWebPreview(clearLogs);
      }
    },
    [runNativeCode, runWebPreview]
  );

  const stopExecution = useCallback(() => {
    if (autoRunTimerRef.current) {
      clearTimeout(autoRunTimerRef.current);
      autoRunTimerRef.current = null;
    }
    const rt = detectExecutionRuntime(
      activeFileRef.current,
      roomTemplateRef.current
    );
    if (rt === "python" || rt === "cpp" || rt === "c") {
      if (nativeAbortRef.current) {
        nativeAbortRef.current.abort();
        nativeAbortRef.current = null;
      }
      setIsRunningNative(false);
      setWasNativeStopped(true);
      appendOutputLog(rt, "Execution stopped by user.", "info");
      return;
    }

    currentRunIdRef.current += 1;
    setRunId(currentRunIdRef.current);
    setPreviewDoc("");
    setPreviewServerError("");
    setPreviewStatus("stopped");
    appendOutputLog("preview", "Preview execution stopped by user.", "info");
  }, [appendOutputLog]);

  const refreshPreview = useCallback(() => {
    setPreviewRefreshKey((k) => k + 1);
    runWebPreview(false);
  }, [runWebPreview]);

  const executeTerminalCommand = useCallback(
    async (rawCommand) => {
      const cmd = rawCommand.trim();
      if (!cmd) return;

      if (cmd === "clear") {
        setTerminalEntries([]);
        return;
      }

      let accessToken = null;
      try {
        accessToken = localStorage.getItem("accessToken");
      } catch {
        accessToken = null;
      }

      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      setTerminalEntries((prev) => [
        ...prev.slice(-120),
        {
          id: `${Date.now()}-cmd-${Math.random().toString(36).slice(2, 6)}`,
          kind: "command",
          command: cmd,
          cwd: terminalCwd,
          timestamp,
        },
      ]);

      const mergedFiles = filesRef.current
        .filter((f) => f.kind === "file")
        .map((f) => ({
          path: f.path,
          kind: f.kind,
          content:
            draftsRef.current[f.fileId] !== undefined
              ? draftsRef.current[f.fileId]
              : f.content ?? "",
        }));

      setIsRunningTerminal(true);
      try {
        const res = await fetch("/api/terminal", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            command: cmd,
            cwd: terminalCwd,
            files: mergedFiles,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setTerminalEntries((prev) => [
            ...prev.slice(-120),
            {
              id: `${Date.now()}-res`,
              kind: "result",
              stdout: "",
              stderr: data?.error || "Terminal command failed.",
              exitCode: 1,
              durationMs: 0,
            },
          ]);
          return;
        }
        if (typeof data.cwd === "string") {
          setTerminalCwd(data.cwd);
        }
        setTerminalEntries((prev) => [
          ...prev.slice(-120),
          {
            id: `${Date.now()}-res-${Math.random().toString(36).slice(2, 6)}`,
            kind: "result",
            stdout: data.stdout || "",
            stderr: data.stderr || "",
            exitCode: data.exitCode ?? 0,
            durationMs: data.durationMs ?? 0,
          },
        ]);
        appendOutputLog("terminal", `$ ${cmd} (exit ${data.exitCode ?? 0})`, data.exitCode === 0 ? "info" : "error");
      } catch (err) {
        setTerminalEntries((prev) => [
          ...prev.slice(-120),
          {
            id: `${Date.now()}-err`,
            kind: "result",
            stdout: "",
            stderr: err?.message || "Failed to reach terminal backend.",
            exitCode: 1,
            durationMs: 0,
          },
        ]);
      } finally {
        setIsRunningTerminal(false);
      }
    },
    [appendOutputLog, terminalCwd]
  );

  // Listen to sandboxed iframe console & error postMessages
  useEffect(() => {
    const onMessage = (event) => {
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }
      const data = event.data;
      if (!data || data.source !== "codecollab-preview") return;
      if (data.runId !== currentRunIdRef.current) return;

      if (data.type === "ready") {
        setPreviewStatus((prev) =>
          prev === "stopped"
            ? "stopped"
            : compileErrorsRef.current.length > 0
            ? "error"
            : "rendered"
        );
      } else if (data.type === "compile-failed") {
        setPreviewStatus("error");
      } else if (data.type === "console") {
        const timestamp = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        setConsoleLogs((prev) => [
          ...prev.slice(-99),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            level: data.level || "log",
            message: String(data.message ?? ""),
            timestamp,
          },
        ]);
      } else if (data.type === "runtime-error") {
        const timestamp = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        const msg = String(data.message ?? "Runtime error");
        setConsoleLogs((prev) => [
          ...prev.slice(-99),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            level: "error",
            message: msg,
            timestamp,
          },
        ]);
        setRuntimeErrors((prev) => [
          ...prev.slice(-19),
          {
            filePath: "Runtime",
            line: data.line || null,
            message: msg,
          },
        ]);
        setPreviewStatus("error");
        appendOutputLog("runtime", msg, "error");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [appendOutputLog]);

  // Real-time MongoDB room, files, and members polling sync
  useEffect(() => {
    if (!authReady || !user?.uid || !roomId) return;

    if (!isValidBlueprintId(roomId)) {
      toast.error("Invalid room ID.");
      router.replace("/dashboard?status=error");
      return;
    }

    let pollTimer = null;
    let cancelled = false;
    let joinedMember = false;
    const timersMap = debounceTimersRef.current;

    const applyRoomSnapshot = (payload) => {
      if (cancelled || !payload?.room) return;
      const data = payload.room;
      const nextFiles = Array.isArray(payload.files) ? payload.files : [];
      const nextMembers = Array.isArray(payload.members) ? payload.members : [];

      setIsSynced(true);
      setCollabStatus(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "offline"
          : "connected"
      );
      setRoomName(data.name || "Collaborative Workspace");
      setOwnerId(data.ownerId);
      setRoomStatus(data.status || "active");
      setAllowDownload(Boolean(data.allowDownload));
      setLegacyCode(data.code ?? "");
      setRoomThemeMode(
        BLUEPRINT_LIMITS.allowedThemes.includes(data.themeMode)
          ? data.themeMode
          : "dark"
      );
      setRoomThemePalette(
        BLUEPRINT_LIMITS.allowedPalettes.includes(data.themePalette)
          ? data.themePalette
          : "blue"
      );
      if (
        data.template &&
        BLUEPRINT_LIMITS.allowedTemplates.includes(data.template)
      ) {
        setRoomTemplate(data.template);
        roomTemplateRef.current = data.template;
      }

      if (
        data.ownerId !== user.uid &&
        data.passwordHash &&
        !isRoomAccessVerified(roomId, user.uid, data.passwordHash)
      ) {
        setLockedRoomInfo({
          name: data.name || "Protected Workspace",
          ownerName: data.ownerName || "Host",
          passwordHash: data.passwordHash,
        });
        setRequiresPasswordPrompt(true);
      }

      if (data.status === "disabled" || data.status === "archived") {
        toast.error("Room closed by host.");
        router.replace(`/dashboard?status=disabled&roomId=${roomId}`);
        return;
      }

      setFiles(nextFiles);
      filesRef.current = nextFiles;
      setFilesLoaded(true);

      const nextDraftUpdates = {};
      let hasDraftUpdates = false;
      const validIds = new Set(nextFiles.map((f) => f.fileId));

      for (const f of nextFiles) {
        const remoteContent = f.content ?? "";
        lastSyncedRef.current[f.fileId] = remoteContent;
        const hasPendingLocalEdit = Boolean(timersMap[f.fileId]);
        if (
          !hasPendingLocalEdit &&
          (draftsRef.current[f.fileId] === undefined ||
            (f.lastEditedBy !== user.uid &&
              draftsRef.current[f.fileId] !== remoteContent))
        ) {
          draftsRef.current[f.fileId] = remoteContent;
          nextDraftUpdates[f.fileId] = remoteContent;
          hasDraftUpdates = true;
        }
      }

      if (hasDraftUpdates) {
        setDrafts((prev) => ({ ...prev, ...nextDraftUpdates }));
      }

      const pickDefaultFile = () => {
        const fileOnly = nextFiles.filter((f) => f.kind === "file");
        if (fileOnly.length === 0) return null;
        const preferredPath =
          PROJECT_TEMPLATES[roomTemplateRef.current]?.defaultOpenPath;
        return (
          fileOnly.find((f) => f.path === preferredPath) ||
          fileOnly.find((f) => f.path === "src/App.jsx") ||
          fileOnly.find((f) => f.path === "src/main.py") ||
          fileOnly.find((f) => f.path === "src/main.cpp") ||
          fileOnly.find((f) => f.path === "src/main.c") ||
          fileOnly.find((f) => f.path === "index.html") ||
          fileOnly.find((f) => f.path === "src/index.js") ||
          fileOnly[0]
        );
      };

      setOpenFileIds((prevOpen) => {
        const filtered = prevOpen.filter((id) => validIds.has(id));
        if (filtered.length > 0) return filtered;
        const chosen = pickDefaultFile();
        return chosen ? [chosen.fileId] : [];
      });

      setActiveFileId((prevActive) => {
        if (prevActive && validIds.has(prevActive)) return prevActive;
        const chosen = pickDefaultFile();
        return chosen ? chosen.fileId : null;
      });

      setUsers(normalizeCollaborators(nextMembers));
    };

    const fetchRoomSnapshot = async () => {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 404) {
        return { notFound: true };
      }
      if (!res.ok) {
        throw new Error("Failed to sync room");
      }
      return res.json();
    };

    const setupRoom = async () => {
      try {
        const initial = await fetchRoomSnapshot();
        if (cancelled) return;

        if (initial.notFound || !initial.room) {
          toast.error("Room does not exist.");
          router.replace("/dashboard?status=error");
          return;
        }

        const roomData = initial.room;
        if (roomData.status === "disabled" || roomData.status === "archived") {
          router.replace(`/dashboard?status=disabled&roomId=${roomId}`);
          return;
        }

        const isHostUser = roomData.ownerId === user.uid;
        if (
          !isHostUser &&
          roomData.passwordHash &&
          !isRoomAccessVerified(roomId, user.uid, roomData.passwordHash)
        ) {
          setRoomName(roomData.name || "Protected Workspace");
          setRoomThemeMode(
            BLUEPRINT_LIMITS.allowedThemes.includes(roomData.themeMode)
              ? roomData.themeMode
              : "dark"
          );
          setRoomThemePalette(
            BLUEPRINT_LIMITS.allowedPalettes.includes(roomData.themePalette)
              ? roomData.themePalette
              : "blue"
          );
          setLockedRoomInfo({
            name: roomData.name || "Protected Workspace",
            ownerName: roomData.ownerName || "Host",
            passwordHash: roomData.passwordHash,
          });
          setRequiresPasswordPrompt(true);
          return;
        }

        setRequiresPasswordPrompt(false);
        setLockedRoomInfo(null);

        applyRoomSnapshot(initial);

        const presenceRes = await fetch(
          `/api/rooms/${encodeURIComponent(roomId)}/presence`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({}),
          }
        );
        if (presenceRes.ok) {
          const presenceData = await presenceRes.json().catch(() => null);
          if (Array.isArray(presenceData?.members) && !cancelled) {
            setUsers(normalizeCollaborators(presenceData.members));
          }
          joinedMember = true;
        }
      } catch (err) {
        console.error("Failed to initialize room:", err);
        setCollabStatus("reconnecting");
        return;
      }

      if (cancelled) return;

      pollTimer = setInterval(async () => {
        if (
          cancelled ||
          (typeof document !== "undefined" &&
            document.visibilityState === "hidden")
        ) {
          return;
        }
        try {
          const latest = await fetchRoomSnapshot();
          if (latest.notFound) {
            router.replace("/dashboard?status=error");
            return;
          }
          applyRoomSnapshot(latest);
        } catch {
          setCollabStatus("reconnecting");
        }
      }, 2000);
    };

    setupRoom();

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      Object.values(timersMap).forEach((t) => clearTimeout(t));
      if (autoRunTimerRef.current) clearTimeout(autoRunTimerRef.current);
      if (presenceTimerRef.current) clearTimeout(presenceTimerRef.current);
      if (nativeAbortRef.current) nativeAbortRef.current.abort();
      if (joinedMember) {
        fetch(`/api/rooms/${encodeURIComponent(roomId)}/presence`, {
          method: "DELETE",
          credentials: "include",
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [
    authReady,
    user?.uid,
    user?.displayName,
    user?.email,
    user?.photoURL,
    roomId,
    router,
    unlockAttempt,
  ]);

  // Network online/offline reconnection handling
  useEffect(() => {
    const onOnline = () => {
      setCollabStatus("connected");
      schedulePresenceSync(150);
      appendOutputLog("collab", "Connection restored; real-time sync active.", "success");
    };
    const onOffline = () => {
      setCollabStatus("offline");
      appendOutputLog("collab", "Network connection lost. Changes queued locally.", "error");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [appendOutputLog, schedulePresenceSync]);

  const openFileTab = useCallback((fileEntry, revealPosition = null) => {
    if (!fileEntry || fileEntry.kind !== "file") return;
    setOpenFileIds((prev) =>
      prev.includes(fileEntry.fileId) ? prev : [...prev, fileEntry.fileId]
    );
    setActiveFileId(fileEntry.fileId);
    if (fileEntry.path.includes("/")) {
      setSelectedFolderPath(
        fileEntry.path.slice(0, fileEntry.path.lastIndexOf("/"))
      );
    }
    if (revealPosition && editorRef.current) {
      setTimeout(() => {
        try {
          editorRef.current?.revealPositionInCenter({
            lineNumber: revealPosition.lineNumber || 1,
            column: revealPosition.column || 1,
          });
        } catch {
          // ignore
        }
      }, 60);
    }
  }, []);

  const closeFileTab = (fileId) => {
    setOpenFileIds((prev) => {
      const next = prev.filter((id) => id !== fileId);
      if (activeFileId === fileId) {
        const idx = prev.indexOf(fileId);
        const fallback = next[Math.min(idx, next.length - 1)] || null;
        setActiveFileId(fallback);
      }
      return next;
    });
  };

  const jumpToFilePath = useCallback(
    (targetPath, lineNumber = null) => {
      const clean = normalizeFilePath(targetPath);
      const found = filesRef.current.find(
        (f) => f.kind === "file" && normalizeFilePath(f.path) === clean
      );
      if (found) {
        openFileTab(
          found,
          lineNumber ? { lineNumber, column: 1 } : null
        );
      }
    },
    [openFileTab]
  );

  const jumpToCollaborator = (member) => {
    if (!member) return;
    const targetFile =
      (member.activeFileId && fileMapById.get(member.activeFileId)) ||
      (member.activeFilePath &&
        files.find(
          (f) => f.kind === "file" && f.path === member.activeFilePath
        ));
    if (targetFile) {
      openFileTab(targetFile, {
        lineNumber: member.cursorLine || 1,
        column: member.cursorColumn || 1,
      });
    }
  };

  // Flush a single file's draft immediately to MongoDB
  const flushFileSave = useCallback(
    async (fileId) => {
      if (
        !fileId ||
        roomStatus !== "active" ||
        !user?.uid ||
        !isValidBlueprintId(roomId)
      ) {
        return;
      }
      if (debounceTimersRef.current[fileId]) {
        clearTimeout(debounceTimersRef.current[fileId]);
        delete debounceTimersRef.current[fileId];
      }
      const nextContent = (draftsRef.current[fileId] ?? "").slice(
        0,
        BLUEPRINT_LIMITS.codeMaxLength
      );
      if (nextContent === lastSyncedRef.current[fileId]) {
        setDirtyFileIds((prev) => {
          if (!prev.has(fileId)) return prev;
          const next = new Set(prev);
          next.delete(fileId);
          return next;
        });
        return;
      }

      setSavingCount((c) => c + 1);
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomId)}/files`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ fileId, content: nextContent }),
          }
        );
        if (!res.ok) {
          throw new Error("Save failed");
        }
        lastSyncedRef.current[fileId] = nextContent;
        setFiles((prev) =>
          prev.map((f) =>
            f.fileId === fileId
              ? { ...f, content: nextContent, lastEditedBy: user.uid }
              : f
          )
        );
        setDirtyFileIds((prev) => {
          const next = new Set(prev);
          next.delete(fileId);
          return next;
        });
      } catch (err) {
        console.error("Failed to save file:", err);
        toast.error("Failed to save changes.");
      } finally {
        setSavingCount((c) => Math.max(0, c - 1));
      }
    },
    [roomId, roomStatus, user?.uid]
  );

  const formatActiveFile = useCallback(async () => {
    if (!editorRef.current || roomStatus !== "active" || !activeFileRef.current) {
      return;
    }
    try {
      const action = editorRef.current.getAction("editor.action.formatDocument");
      if (action) {
        await action.run();
        toast.success("Formatted document");
      } else {
        toast("Formatting is available for JS, TS, HTML, CSS, and JSON files.");
      }
    } catch {
      toast.error("Unable to format current document.");
    }
  }, [roomStatus]);

  // Keyboard shortcuts: Ctrl/Cmd+S, Ctrl/Cmd+Enter, Ctrl/Cmd+Shift+F, Ctrl/Cmd+`, Shift+Alt+F
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") {
        e.preventDefault();
        if (activeFileId) {
          flushFileSave(activeFileId);
        }
        if (
          detectExecutionRuntime(activeFileRef.current, roomTemplateRef.current) ===
            "web" &&
          autoRun &&
          previewStatusRef.current !== "stopped"
        ) {
          runWebPreview(false);
        }
      } else if (mod && e.key === "Enter") {
        e.preventDefault();
        runCurrentProject(false);
      } else if (mod && e.shiftKey && key === "f") {
        e.preventDefault();
        setShowSidebar(true);
        setSidebarView("search");
      } else if (mod && e.key === "`") {
        e.preventDefault();
        setShowBottomPanel((v) => !v);
      } else if (e.shiftKey && e.altKey && key === "f") {
        e.preventDefault();
        formatActiveFile();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeFileId, autoRun, flushFileSave, formatActiveFile, runWebPreview, runCurrentProject]);

  const handleEditorChange = (value) => {
    if (!activeFile || roomStatus !== "active" || !user?.uid) return;
    const fileId = activeFile.fileId;
    const nextCode = (value ?? "").slice(0, BLUEPRINT_LIMITS.codeMaxLength);

    draftsRef.current[fileId] = nextCode;
    setDrafts((prev) => ({ ...prev, [fileId]: nextCode }));
    setDirtyFileIds((prev) => {
      if (prev.has(fileId)) return prev;
      const next = new Set(prev);
      next.add(fileId);
      return next;
    });

    if (debounceTimersRef.current[fileId]) {
      clearTimeout(debounceTimersRef.current[fileId]);
    }
    debounceTimersRef.current[fileId] = setTimeout(() => {
      flushFileSave(fileId);
    }, 1000);

    if (
      autoRun &&
      activeRuntime === "web" &&
      previewStatusRef.current !== "stopped"
    ) {
      if (autoRunTimerRef.current) clearTimeout(autoRunTimerRef.current);
      autoRunTimerRef.current = setTimeout(() => {
        runWebPreview(false);
      }, 500);
    }
  };

  // Create file or folder (auto-creates missing parent folders)
  const handleCreateEntry = async ({ path, kind }) => {
    if (roomStatus !== "active" || !user?.uid || !isValidBlueprintId(roomId)) {
      return;
    }
    const cleanPath = normalizeFilePath(path);
    if (!isValidFilePath(cleanPath)) {
      toast.error("Invalid file or folder path.");
      return;
    }

    const existingPaths = new Set(
      filesRef.current.map((f) => normalizeFilePath(f.path))
    );
    if (existingPaths.has(cleanPath)) {
      toast.error("An item already exists at that path.");
      return;
    }

    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/files`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action: "create", path: cleanPath, kind }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Could not create item.");
        return;
      }

      if (Array.isArray(data.files)) {
        setFiles(data.files);
        filesRef.current = data.files;
      }

      const newFileId = data.fileId;
      const starterContent = data.entry?.content || "";
      if (kind === "file" && newFileId) {
        draftsRef.current[newFileId] = starterContent;
        lastSyncedRef.current[newFileId] = starterContent;
        setDrafts((prev) => ({ ...prev, [newFileId]: starterContent }));
        setOpenFileIds((prev) =>
          prev.includes(newFileId) ? prev : [...prev, newFileId]
        );
        setActiveFileId(newFileId);
      } else {
        setSelectedFolderPath(cleanPath);
      }
      toast.success(kind === "folder" ? "Folder created" : "File created");
    } catch (err) {
      console.error(err);
      toast.error("Failed to create item.");
    }
  };

  // Rename file or folder (updates descendants for folders)
  const handleRenameEntry = async (entry, rawNextPath) => {
    if (
      !entry ||
      roomStatus !== "active" ||
      !user?.uid ||
      !isValidBlueprintId(roomId)
    ) {
      return;
    }
    const oldPath = normalizeFilePath(entry.path);
    const nextPath = normalizeFilePath(rawNextPath);
    if (!nextPath || nextPath === oldPath) return;

    if (!isValidFilePath(nextPath)) {
      toast.error("Invalid path name.");
      return;
    }

    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/files`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ fileId: entry.fileId, nextPath }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Rename failed.");
        return;
      }
      if (Array.isArray(data.files)) {
        setFiles(data.files);
        filesRef.current = data.files;
      }
      toast.success("Renamed");
    } catch (err) {
      console.error(err);
      toast.error("Rename failed.");
    }
  };

  // Delete file or folder (deletes descendants for folders)
  const handleDeleteEntry = async (entry) => {
    if (
      !entry ||
      roomStatus !== "active" ||
      !user?.uid ||
      !isValidBlueprintId(roomId)
    ) {
      return;
    }

    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/files`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ fileId: entry.fileId }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Delete failed.");
        return;
      }
      const deletedIds = Array.isArray(data.deletedIds)
        ? data.deletedIds
        : [entry.fileId];
      for (const id of deletedIds) {
        if (debounceTimersRef.current[id]) {
          clearTimeout(debounceTimersRef.current[id]);
          delete debounceTimersRef.current[id];
        }
      }
      if (Array.isArray(data.files)) {
        setFiles(data.files);
        filesRef.current = data.files;
      }
      const deleteSet = new Set(deletedIds);
      setOpenFileIds((prev) => prev.filter((id) => !deleteSet.has(id)));
      setActiveFileId((prev) => (deleteSet.has(prev) ? null : prev));
      toast.success(entry.kind === "folder" ? "Folder deleted" : "File deleted");
    } catch (err) {
      console.error(err);
      toast.error("Delete failed.");
    }
  };

  // Upgrade legacy single-file rooms into a multi-file workspace
  const handleInitializeWorkspace = async () => {
    if (roomStatus !== "active" || !user?.uid || !isValidBlueprintId(roomId)) {
      return;
    }
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/files`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action: "initialize" }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Could not initialize workspace.");
        return;
      }
      if (Array.isArray(data.files)) {
        setFiles(data.files);
        filesRef.current = data.files;
      }
      toast.success("Workspace files initialized");
    } catch (err) {
      console.error(err);
      toast.error("Could not initialize workspace.");
    }
  };

  const loadSnapshots = async () => {
    if (!authReady || !user?.uid || !isValidBlueprintId(roomId)) return;
    setLoadingSnapshots(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/history`,
        { credentials: "include", cache: "no-store" }
      );
      const data = await res.json();
      setSnapshots(Array.isArray(data?.snapshots) ? data.snapshots : []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load snapshot history.");
    } finally {
      setLoadingSnapshots(false);
    }
  };

  const toggleDrawer = () => {
    const next = !showDrawer;
    setShowDrawer(next);
    if (next) {
      loadSnapshots();
    }
  };

  const handleSaveSnapshot = async () => {
    if (
      !user?.uid ||
      roomStatus !== "active" ||
      !isValidBlueprintId(roomId) ||
      !activeFile
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/history`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            fileId: activeFile.fileId,
            filePath: activeFile.path,
            code: activeCode.slice(0, BLUEPRINT_LIMITS.codeMaxLength),
            language: activeFile.language || "javascript",
          }),
        }
      );
      if (!res.ok) {
        throw new Error("Snapshot save failed");
      }
      toast.success(`Snapshot saved (${activeFile.path})`);
      if (showDrawer) {
        loadSnapshots();
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to save snapshot.");
    }
  };

  const handleRestoreSnapshot = async (snap) => {
    if (roomStatus !== "active" || !user?.uid || !isValidBlueprintId(roomId)) {
      return;
    }
    const targetFile =
      (snap.filePath &&
        filesRef.current.find(
          (f) => f.kind === "file" && f.path === snap.filePath
        )) ||
      activeFile;
    if (!targetFile) {
      toast.error("Open or create a file first to restore this snapshot.");
      return;
    }

    const safeCode = (snap.code ?? "").slice(0, BLUEPRINT_LIMITS.codeMaxLength);
    draftsRef.current[targetFile.fileId] = safeCode;
    setDrafts((prev) => ({ ...prev, [targetFile.fileId]: safeCode }));
    openFileTab(targetFile);

    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/files`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            fileId: targetFile.fileId,
            content: safeCode,
          }),
        }
      );
      if (!res.ok) {
        throw new Error("Restore failed");
      }
      lastSyncedRef.current[targetFile.fileId] = safeCode;
      setDirtyFileIds((prev) => {
        const next = new Set(prev);
        next.delete(targetFile.fileId);
        return next;
      });
      toast.success(`Restored into ${targetFile.path}`);
      if (autoRun && detectExecutionRuntime(targetFile, roomTemplate) === "web") {
        runWebPreview(false);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to restore snapshot.");
    }
  };

  const updateRoomStatus = async (nextStatus) => {
    if (!user?.uid || ownerId !== user.uid || !isValidBlueprintId(roomId)) {
      return;
    }
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error("Status update failed");
      }
      setRoomStatus(nextStatus);
      if (nextStatus === "paused") {
        toast.success("Room paused (read-only)");
      } else if (nextStatus === "active") {
        toast.success("Room resumed");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to update room status.");
    }
  };

  const handleHostRoomAppearanceChange = async ({
    nextThemeMode = roomThemeMode,
    nextThemePalette = roomThemePalette,
  }) => {
    if (
      !user?.uid ||
      ownerId !== user.uid ||
      roomStatus === "disabled" ||
      roomStatus === "archived" ||
      !isValidBlueprintId(roomId)
    ) {
      return;
    }

    const safeMode = BLUEPRINT_LIMITS.allowedThemes.includes(nextThemeMode)
      ? nextThemeMode
      : "dark";
    const safePalette = BLUEPRINT_LIMITS.allowedPalettes.includes(
      nextThemePalette
    )
      ? nextThemePalette
      : "blue";

    setRoomThemeMode(safeMode);
    setRoomThemePalette(safePalette);
    setRoomThemeOverride({ theme: safeMode, palette: safePalette });

    try {
      await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          themeMode: safeMode,
          themePalette: safePalette,
        }),
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleDownloadPermission = async () => {
    if (
      !user?.uid ||
      ownerId !== user.uid ||
      roomStatus === "disabled" ||
      roomStatus === "archived" ||
      !isValidBlueprintId(roomId)
    ) {
      return;
    }
    const nextValue = !allowDownload;
    setAllowDownload(nextValue);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ allowDownload: nextValue }),
      });
      if (!res.ok) {
        throw new Error("Update failed");
      }
      toast.success(
        nextValue
          ? "Collaborator downloads enabled"
          : "Collaborator downloads restricted to host"
      );
    } catch (err) {
      setAllowDownload(!nextValue);
      console.error(err);
      toast.error("Could not update download permission.");
    }
  };

  const handleDownloadProject = async () => {
    const canDownload = ownerId === user?.uid || allowDownload;
    if (!canDownload) {
      toast.error("Only the host has enabled downloads for this workspace.");
      return;
    }
    const filesWithDrafts = filesRef.current.map((entry) =>
      entry.kind === "file"
        ? {
            ...entry,
            content: draftsRef.current[entry.fileId] ?? entry.content ?? "",
          }
        : entry
    );
    if (filesWithDrafts.filter((f) => f.kind === "file").length === 0) {
      toast.error("No files available to download.");
      return;
    }
    setIsDownloadingProject(true);
    try {
      await downloadProjectArchive(roomName, filesWithDrafts);
      toast.success(`Downloaded ${roomName}.zip`);
    } catch (err) {
      toast.error(err?.message || "Failed to download project archive.");
    } finally {
      setIsDownloadingProject(false);
    }
  };

  const handleDownloadSingleFile = (entry) => {
    const canDownload = ownerId === user?.uid || allowDownload;
    if (!canDownload || !entry) {
      toast.error("Downloads are restricted by the room host.");
      return;
    }
    const content = draftsRef.current[entry.fileId] ?? entry.content ?? "";
    downloadSingleFile(entry.path, content);
    toast.success(`Downloaded ${entry.path.split("/").pop()}`);
  };

  const handleUnlockRoom = async (e) => {
    e.preventDefault();
    if (!lockedRoomInfo?.passwordHash || !user?.uid) return;
    setUnlockError("");
    const trimmed = unlockPassword.trim();
    if (!trimmed) {
      setUnlockError("Enter the room password to continue.");
      return;
    }

    setIsUnlocking(true);
    try {
      const ok = await verifyRoomPassword(trimmed, lockedRoomInfo.passwordHash);
      if (!ok) {
        setUnlockError("Incorrect room password. Please try again.");
        setIsUnlocking(false);
        return;
      }
      markRoomAccessVerified(roomId, user.uid, lockedRoomInfo.passwordHash);
      await fetch(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: trimmed }),
      }).catch(() => {});
      setUnlockPassword("");
      setUnlockError("");
      setRequiresPasswordPrompt(false);
      setUnlockAttempt((c) => c + 1);
    } catch {
      setUnlockError("Unable to verify password right now.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const copyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      toast.success("Room ID copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy room ID");
    }
  };

  const shareRoom = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: roomName,
          text: `Join coding workspace ${roomName}`,
          url: window.location.href,
        });
      } catch {
        // user cancelled
      }
    } else {
      copyRoomId();
    }
  };

  if (!authReady || !user) {
    return (
      <div className="h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-200 flex items-center justify-center">
        <div className="flex items-center space-x-3">
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Connecting to workspace...
          </span>
        </div>
      </div>
    );
  }

  if (requiresPasswordPrompt && lockedRoomInfo) {
    return (
      <div className="h-dvh workspace-ambient-bg text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md glass-panel border rounded-2xl p-6 sm:p-7 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="h-8 px-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to rooms</span>
            </button>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Password required</span>
            </span>
          </div>

          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
              {lockedRoomInfo.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Hosted by {lockedRoomInfo.ownerName}. Enter the room password to access files and collaborate.
            </p>
          </div>

          <form onSubmit={handleUnlockRoom} className="space-y-4">
            <div>
              <label
                htmlFor="editor-room-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Room password
              </label>
              <div className="relative">
                <input
                  id="editor-room-password"
                  type={showUnlockPassword ? "text" : "password"}
                  autoFocus
                  value={unlockPassword}
                  onChange={(e) => {
                    setUnlockPassword(e.target.value);
                    setUnlockError("");
                  }}
                  placeholder="Enter room password"
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowUnlockPassword((v) => !v)}
                  aria-label={showUnlockPassword ? "Hide password" : "Show password"}
                  className="h-8 w-8 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white absolute right-1 top-1 inline-flex items-center justify-center"
                >
                  {showUnlockPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {unlockError && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  {unlockError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isUnlocking}
              className="w-full h-10 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>{isUnlocking ? "Verifying..." : "Unlock workspace"}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isOwner = ownerId === user.uid;
  const canDownloadWorkspace = isOwner || allowDownload;
  const allProblems = [...compileErrors, ...runtimeErrors];
  const activeMonacoLang = activeFile
    ? getMonacoLanguage(activeFile.language)
    : "javascript";

  const saveStatusLabel = !isSynced
    ? "Connecting..."
    : savingCount > 0 || dirtyFileIds.size > 0
    ? "Saving..."
    : roomStatus === "paused"
    ? "Paused"
    : "Synced";
  const saveStatusTone = !isSynced
    ? "warning"
    : savingCount > 0 || dirtyFileIds.size > 0
    ? "saving"
    : roomStatus === "paused"
    ? "warning"
    : "synced";

  const isExecutionActive =
    activeRuntime === "web"
      ? previewStatus === "rendered" || previewStatus === "running"
      : isRunningNative;

  const detectedEntryPoint =
    files.find((f) => f.path === "src/main.tsx")?.path ||
    files.find((f) => f.path === "src/main.jsx")?.path ||
    files.find((f) => f.path === "src/App.jsx")?.path ||
    files.find((f) => f.path === "index.html")?.path ||
    activeFile?.path ||
    "src/main.jsx";

  const startSidebarResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (ev) => {
      const next = Math.max(190, Math.min(420, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startPreviewResize = (e) => {
    e.preventDefault();
    const container = workbenchRef.current;
    if (!container) return;
    const onMove = (ev) => {
      const rect = container.getBoundingClientRect();
      const sidebarOffset = showSidebar ? sidebarWidth + 40 : 40;
      const availableWidth = Math.max(360, rect.width - sidebarOffset);
      const distFromRight = rect.right - ev.clientX;
      const pct = Math.max(26, Math.min(72, (distFromRight / availableWidth) * 100));
      setPreviewWidthPct(Math.round(pct * 10) / 10);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div className="h-dvh workspace-ambient-bg text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden">
      {/* Professional Sticky IDE Navbar */}
      <IdeNavbar
        roomName={roomName}
        templateLabel={PROJECT_TEMPLATES[roomTemplate]?.label || "Workspace"}
        roomStatus={roomStatus}
        saveStatusLabel={saveStatusLabel}
        saveStatusTone={saveStatusTone}
        activeFilePath={activeFile?.path || ""}
        collabStatus={collabStatus}
        users={users}
        currentUser={user}
        isOwner={isOwner}
        isRunning={isRunningNative || previewStatus === "running"}
        isExecutionActive={isExecutionActive}
        autoRun={autoRun}
        activeRuntime={activeRuntime}
        layoutMode={layoutMode}
        previewViewport={previewViewport}
        showSidebar={showSidebar}
        showBottomPanel={showBottomPanel}
        showDrawer={showDrawer}
        canDownloadWorkspace={canDownloadWorkspace}
        isDownloadingProject={isDownloadingProject}
        allowDownload={allowDownload}
        copied={copied}
        roomThemeMode={roomThemeMode}
        roomThemePalette={roomThemePalette}
        onBack={() => router.push("/dashboard")}
        onRun={() => runCurrentProject(false)}
        onStop={stopExecution}
        onToggleAutoRun={setAutoRun}
        onChangeLayoutMode={setLayoutMode}
        onChangePreviewViewport={setPreviewViewport}
        onRefreshPreview={refreshPreview}
        onToggleSidebar={() => setShowSidebar((v) => !v)}
        onToggleBottomPanel={() => setShowBottomPanel((v) => !v)}
        onToggleHistory={toggleDrawer}
        onSaveSnapshot={handleSaveSnapshot}
        onDownloadProject={handleDownloadProject}
        onCopyRoomId={copyRoomId}
        onShareRoom={shareRoom}
        onToggleDownloadPermission={handleToggleDownloadPermission}
        onUpdateRoomStatus={updateRoomStatus}
        onHostAppearanceChange={handleHostRoomAppearanceChange}
        onJumpToCollaborator={jumpToCollaborator}
        onOpenProfile={() => router.push("/dashboard/profile")}
      />

      {/* Main VS Code Workbench */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div
          ref={workbenchRef}
          className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden"
        >
          {/* Left Activity Bar + Sidebar (hidden only when explicitly toggled or fullscreen preview) */}
          {layoutMode !== "preview-full" && (
            <div className="flex flex-col md:flex-row shrink-0 min-h-0">
              <div className="h-9 md:h-auto md:w-10 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex md:flex-col items-center justify-start md:py-2 px-2 md:px-0 gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (showSidebar && sidebarView === "explorer") {
                      setShowSidebar(false);
                    } else {
                      setSidebarView("explorer");
                      setShowSidebar(true);
                    }
                  }}
                  title="Explorer"
                  aria-label="Explorer"
                  className={`h-8 w-8 rounded-md inline-flex items-center justify-center transition-colors ${
                    showSidebar && sidebarView === "explorer"
                      ? "bg-accent-soft text-accent-text"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <FolderTree className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showSidebar && sidebarView === "search") {
                      setShowSidebar(false);
                    } else {
                      setSidebarView("search");
                      setShowSidebar(true);
                    }
                  }}
                  title="Search across files (Ctrl/Cmd + Shift + F)"
                  aria-label="Search across files"
                  className={`h-8 w-8 rounded-md inline-flex items-center justify-center transition-colors ${
                    showSidebar && sidebarView === "search"
                      ? "bg-accent-soft text-accent-text"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              {showSidebar && (
                <>
                  <div
                    style={{ "--sidebar-w": `${sidebarWidth}px` }}
                    className="w-full max-h-52 md:max-h-none md:w-[var(--sidebar-w)] flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 shrink-0"
                  >
                    {sidebarView === "search" ? (
                      <FileSearchPane
                        files={files}
                        drafts={drafts}
                        onJumpToMatch={(file, pos) => openFileTab(file, pos)}
                      />
                    ) : (
                      <FileExplorer
                        files={files}
                        activeFileId={activeFileId}
                        selectedFolderPath={selectedFolderPath}
                        collaboratorsByFile={collaboratorsByFile}
                        readOnly={roomStatus !== "active"}
                        canDownload={canDownloadWorkspace}
                        onSelectFile={(entry) => openFileTab(entry)}
                        onSelectFolder={setSelectedFolderPath}
                        onCreateEntry={handleCreateEntry}
                        onRenameEntry={handleRenameEntry}
                        onDeleteEntry={handleDeleteEntry}
                        onDownloadFile={handleDownloadSingleFile}
                        onInitializeWorkspace={handleInitializeWorkspace}
                      />
                    )}
                  </div>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize sidebar"
                    onPointerDown={startSidebarResize}
                    className="hidden md:block w-1 cursor-col-resize hover:bg-accent/60 transition-colors shrink-0"
                  />
                </>
              )}
            </div>
          )}

          {/* Center Editor Column */}
          {layoutMode !== "preview-full" && (
            <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-white dark:bg-[#1e1e1e]">
              {/* Open Tabs Bar with Real-Time Collaborator Avatars & Format/Fullscreen Controls */}
              <div className="h-9 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex-1 min-w-0 flex items-center overflow-x-auto">
                  {openFileIds.length === 0 ? (
                    <div className="px-3 text-xs text-slate-500">
                      No open files
                    </div>
                  ) : (
                    openFileIds.map((id) => {
                      const file = fileMapById.get(id);
                      if (!file) return null;
                      const isActive = id === activeFileId;
                      const isDirty = dirtyFileIds.has(id);
                      const fileName = file.path.includes("/")
                        ? file.path.slice(file.path.lastIndexOf("/") + 1)
                        : file.path;
                      const tabCollaborators = collaboratorsByFile.get(id) || [];

                      return (
                        <div
                          key={id}
                          onClick={() => setActiveFileId(id)}
                          className={`group h-9 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs cursor-pointer select-none shrink-0 transition-colors ${
                            isActive
                              ? "bg-white dark:bg-[#1e1e1e] text-slate-900 dark:text-white border-t-2 border-t-accent font-medium"
                              : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200"
                          }`}
                        >
                          <FileCode2
                            className="h-3.5 w-3.5 text-accent-text shrink-0"
                            aria-hidden="true"
                          />
                          <span className="max-w-[140px] truncate" title={file.path}>
                            {fileName}
                          </span>

                          {tabCollaborators.length > 0 && (
                            <div className="flex items-center -space-x-1 shrink-0">
                              {tabCollaborators.slice(0, 3).map((member) => (
                                <CollaboratorAvatar
                                  key={member.uid}
                                  member={member}
                                  size="xs"
                                />
                              ))}
                              {tabCollaborators.length > 3 && (
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 pl-1.5 tabular-nums">
                                  +{tabCollaborators.length - 3}
                                </span>
                              )}
                            </div>
                          )}

                          {isDirty && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"
                              title="Unsaved changes"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              closeFileTab(id);
                            }}
                            aria-label={`Close ${fileName}`}
                            className="h-4 w-4 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center opacity-70 group-hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="px-1.5 flex items-center gap-1 border-l border-slate-200 dark:border-slate-800 shrink-0">
                  {activeFile && roomStatus === "active" && (
                    <button
                      type="button"
                      onClick={formatActiveFile}
                      title="Format code (Shift + Alt + F)"
                      aria-label="Format code"
                      className="h-7 px-2 rounded text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 text-[11px] inline-flex items-center gap-1"
                    >
                      <Wand2 className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden lg:inline">Format</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setLayoutMode((m) =>
                        m === "editor-full" ? "split" : "editor-full"
                      )
                    }
                    title={
                      layoutMode === "editor-full"
                        ? "Restore split preview"
                        : "Fullscreen editor"
                    }
                    aria-label={
                      layoutMode === "editor-full"
                        ? "Restore split preview"
                        : "Fullscreen editor"
                    }
                    className="h-7 w-7 rounded text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center"
                  >
                    {layoutMode === "editor-full" ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Breadcrumb & Active File Collaborators Bar */}
              {activeFile && (
                <div className="h-7 px-3 bg-white dark:bg-[#1e1e1e] border-b border-slate-200 dark:border-slate-800/70 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono truncate">{activeFile.path}</span>
                    {(collaboratorsByFile.get(activeFile.fileId)?.length || 0) > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          Viewing:{" "}
                          {collaboratorsByFile
                            .get(activeFile.fileId)
                            .map((m) => m.name)
                            .join(", ")}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="uppercase tracking-wide text-slate-500 shrink-0">
                    {activeFile.language}
                  </span>
                </div>
              )}

              {/* Monaco Editor or Empty State */}
              <div className="flex-1 min-h-0 relative">
                {!filesLoaded ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                    Loading project files...
                  </div>
                ) : activeFile ? (
                  <Editor
                    height="100%"
                    path={activeFile.path}
                    language={activeMonacoLang}
                    theme={theme === "dark" ? "vs-dark" : "light"}
                    value={activeCode}
                    onMount={handleEditorMount}
                    onChange={handleEditorChange}
                    options={{
                      readOnly: roomStatus !== "active",
                      fontSize: 13.5,
                      lineHeight: 1.6,
                      fontFamily: "var(--font-jetbrains-mono), monospace",
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      tabSize: 2,
                      wordWrap: "on",
                      smoothScrolling: true,
                      cursorBlinking: "smooth",
                      fixedOverflowWidgets: true,
                      padding: { top: 12, bottom: 12 },
                    }}
                  />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {files.length === 0
                        ? "This room has no project files yet"
                        : "Select a file from the Explorer to start editing"}
                    </p>
                    {files.length === 0 && roomStatus === "active" && (
                      <button
                        type="button"
                        onClick={handleInitializeWorkspace}
                        className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-xs font-medium text-white"
                      >
                        Initialize workspace files
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Resizable Splitter between Editor & Preview */}
          {layoutMode === "split" && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize preview panel"
              onPointerDown={startPreviewResize}
              className="hidden md:block w-1 cursor-col-resize bg-slate-200/80 dark:bg-slate-800/80 hover:bg-accent transition-colors shrink-0"
            />
          )}

          {/* Right Execution / Preview Pane — ALWAYS mounted in split or preview-full (never unmounted on idle/stop/error) */}
          {layoutMode !== "editor-full" && (
            <div
              style={
                layoutMode === "split"
                  ? { "--preview-pct": `${previewWidthPct}%` }
                  : undefined
              }
              className={`${
                layoutMode === "preview-full"
                  ? "flex-1 w-full h-full"
                  : "w-full h-72 md:h-auto md:w-[var(--preview-pct)] md:min-w-[280px]"
              } flex flex-col min-h-0 border-t md:border-t-0 border-slate-200 dark:border-slate-800 shrink-0`}
            >
              {activeRuntime === "python" ||
              activeRuntime === "cpp" ||
              activeRuntime === "c" ? (
                <TerminalOutputPane
                  runtime={activeRuntime}
                  entryPath={activeFile?.path || nativeRunResult?.entryPath || ""}
                  stdin={programStdin}
                  onChangeStdin={setProgramStdin}
                  isRunning={isRunningNative}
                  wasStopped={wasNativeStopped}
                  result={nativeRunResult}
                  isFullscreen={layoutMode === "preview-full"}
                  onRun={() => runNativeCode(activeRuntime)}
                  onStop={stopExecution}
                  onClear={() => {
                    setNativeRunResult(null);
                    setWasNativeStopped(false);
                  }}
                  onToggleFullscreen={() =>
                    setLayoutMode((m) =>
                      m === "preview-full" ? "split" : "preview-full"
                    )
                  }
                />
              ) : (
                <LivePreviewPane
                  status={previewStatus}
                  srcDoc={previewDoc}
                  runId={runId}
                  refreshKey={previewRefreshKey}
                  iframeRef={iframeRef}
                  compileErrors={compileErrors}
                  runtimeErrors={runtimeErrors}
                  serverError={previewServerError}
                  templateLabel={PROJECT_TEMPLATES[roomTemplate]?.label || "Web Workspace"}
                  entryPoint={detectedEntryPoint}
                  autoRun={autoRun}
                  viewport={previewViewport}
                  isFullscreen={layoutMode === "preview-full"}
                  onChangeViewport={setPreviewViewport}
                  onToggleAutoRun={setAutoRun}
                  onRun={() => runWebPreview(false)}
                  onStop={stopExecution}
                  onRefresh={refreshPreview}
                  onToggleFullscreen={() =>
                    setLayoutMode((m) =>
                      m === "preview-full" ? "split" : "preview-full"
                    )
                  }
                  onJumpToFile={jumpToFilePath}
                />
              )}
            </div>
          )}

          {/* Optional Snapshots History Drawer */}
          {showDrawer && (
            <aside className="w-72 border-l border-slate-200/75 dark:border-slate-800/75 glass-bar flex flex-col shrink-0">
              <div className="h-10 px-3.5 border-b border-slate-200/75 dark:border-slate-800/75 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Saved snapshots
                </h2>
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  aria-label="Close history"
                  className="h-7 w-7 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                {loadingSnapshots ? (
                  <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                    Loading snapshots...
                  </div>
                ) : snapshots.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No snapshots saved yet.
                    </p>
                    {roomStatus === "active" && activeFile && (
                      <button
                        type="button"
                        onClick={handleSaveSnapshot}
                        className="h-8 px-3 rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        Snapshot active file
                      </button>
                    )}
                  </div>
                ) : (
                  snapshots.map((snap) => (
                    <div key={snap.id} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {snap.savedByName || "Collaborator"}
                        </span>
                        <span className="text-slate-500 tabular-nums shrink-0">
                          {snap.savedAt?.toDate
                            ? snap.savedAt.toDate().toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Just now"}
                        </span>
                      </div>
                      {snap.filePath && (
                        <div className="text-[11px] font-mono text-accent-text truncate">
                          {snap.filePath}
                        </div>
                      )}
                      <pre className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded p-2 overflow-hidden max-h-16">
                        {(snap.code || "").slice(0, 140)}
                      </pre>
                      {roomStatus === "active" && (
                        <button
                          type="button"
                          onClick={() => handleRestoreSnapshot(snap)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-text hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Restore version</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Terminal, Console, Problems & Output Panel */}
        {showBottomPanel && (
          <BottomPanel
            activeTab={bottomTab}
            onChangeTab={setBottomTab}
            height={bottomHeight}
            onChangeHeight={setBottomHeight}
            logs={consoleLogs}
            problems={allProblems}
            outputLogs={outputLogs}
            terminalEntries={terminalEntries}
            terminalCwd={terminalCwd}
            isRunningTerminal={isRunningTerminal}
            onExecuteTerminal={executeTerminalCommand}
            onClearTerminal={() => setTerminalEntries([])}
            onClearLogs={() => setConsoleLogs([])}
            onClearOutput={() => setOutputLogs([])}
            onClose={() => setShowBottomPanel(false)}
            onJumpToFile={jumpToFilePath}
          />
        )}
      </div>

      {/* Status Footer */}
      <footer className="h-7 border-t border-slate-200/75 dark:border-slate-800/75 glass-bar px-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate font-mono">
            {activeFile ? activeFile.path : "Workspace"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums whitespace-nowrap">
            {files.filter((f) => f.kind === "file").length} files
          </span>
          {activeFile && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">
                {activeCode.split("\n").length} lines
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!showBottomPanel && (
            <button
              type="button"
              onClick={() => setShowBottomPanel(true)}
              className="text-xs text-accent-text hover:underline mr-2"
            >
              Show Panel
            </button>
          )}
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              !isSynced
                ? "bg-amber-400"
                : savingCount > 0 || dirtyFileIds.size > 0
                ? "bg-accent"
                : "bg-emerald-500 dark:bg-emerald-400"
            }`}
            aria-hidden="true"
          />
          <span>
            {!isSynced
              ? "Connecting..."
              : savingCount > 0 || dirtyFileIds.size > 0
              ? "Saving changes..."
              : "Synced"}
          </span>
        </div>
      </footer>
    </div>
  );
}