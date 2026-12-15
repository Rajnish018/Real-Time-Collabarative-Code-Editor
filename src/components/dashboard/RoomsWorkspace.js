"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  Suspense,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";
import {
  Users,
  Plus,
  LogIn,
  AlertCircle,
  RotateCw,
  FolderKanban,
  Search,
  SlidersHorizontal,
  GitFork,
} from "lucide-react";
import { useAuth } from "../../context/authcontext";
import { useTheme } from "../../context/themecontext";
import {
  BLUEPRINT_LIMITS,
  isValidBlueprintId,
  sanitizeString,
} from "../../lib/validation";
import {
  markRoomAccessVerified,
  isRoomAccessVerified,
} from "../../lib/roomSecurity";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";
import DashboardHeader from "./DashboardHeader";
import DashboardStats from "./DashboardStats";
import TemplateLibrary from "./TemplateLibrary";
import RecentRooms from "./RecentRooms";
import RoomTable from "./RoomTable";
import ActivityFeed from "./ActivityFeed";
import RoomCreateJoinModal from "./RoomCreateJoinModal";
import ConfirmCloseModal from "./ConfirmCloseModal";
import GitHubImportModal from "./GitHubImportModal";

const VIEW_META = {
  overview: { title: "Overview", subtitle: "Workspaces & runtime templates" },
  "my-rooms": { title: "My Rooms", subtitle: "Hosted and joined workspaces" },
  templates: { title: "Templates", subtitle: "10 multi-file IDE starters" },
  shared: { title: "Shared With Me", subtitle: "Collaborative rooms you joined" },
  activity: { title: "Activity", subtitle: "Snapshots & room updates" },
};

const INITIAL_FORM_DATA = {
  roomId: "",
  roomName: "",
  roomPassword: "",
  template: "react",
  themeMode: "dark",
  allowDownload: false,
};

const STATUS_RANK = { active: 0, paused: 1, disabled: 2 };

function buildActivityItems(roomList) {
  if (!Array.isArray(roomList) || roomList.length === 0) {
    return [];
  }

  const roomItems = roomList.map((room) => ({
    id: `room-${room.id}`,
    kind: "room",
    roomId: room.id,
    roomName: room.name,
    title:
      room.status === "disabled"
        ? `Room closed: ${room.name}`
        : room.status === "paused"
        ? `Room paused: ${room.name}`
        : `Workspace active: ${room.name}`,
    actor: room.role === "Host" ? "Hosted by you" : `Host: ${room.host}`,
    template: room.template,
    language: room.language,
    status: room.status,
    timestamp: room.updatedAt,
  }));

  const snapshotItems = roomList
    .filter((r) => r.status !== "disabled" && Array.isArray(r.history))
    .flatMap((room) =>
      room.history.map((h) => ({
        id: `snap-${room.id}-${h.historyId || h.savedAt}`,
        kind: "snapshot",
        roomId: room.id,
        roomName: room.name,
        filePath: h.filePath || "",
        title: `Saved file snapshot${h.filePath ? ` (${h.filePath})` : ""}`,
        actor: h.savedByName || "Collaborator",
        template: room.template,
        language: room.language,
        status: room.status,
        timestamp: h.savedAt || room.updatedAt,
      }))
    );

  return [...snapshotItems, ...roomItems]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 40);
}

function WorkspaceSkeleton() {
  return (
    <div className="flex-1 min-h-0 p-6 lg:p-8 space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-40 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-60 rounded-md bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60"
          />
        ))}
      </div>
      <div className="h-64 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60" />
    </div>
  );
}

function RoomsWorkspaceContent({ view = "overview" }) {
  const { user, authReady } = useAuth();
  const { personalTheme, personalPalette } = useTheme();
  const router = useRouter();
  const params = useSearchParams();

  const fetchSeqRef = useRef(0);

  const [showModal, setShowModal] = useState(false);
  const [showGitHubImport, setShowGitHubImport] = useState(false);
  const [mode, setMode] = useState("create");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingRoomId, setUpdatingRoomId] = useState("");
  const [confirmCloseRoom, setConfirmCloseRoom] = useState(null);
  const [showRoomPassword, setShowRoomPassword] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [formErrors, setFormErrors] = useState({});

  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [runtimeFilter, setRuntimeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("updated");
  const [ownershipTab, setOwnershipTab] = useState(
    view === "my-rooms" ? "hosted" : view === "shared" ? "joined" : "all"
  );

  useEffect(() => {
    if (view === "shared") {
      setOwnershipTab("joined");
      setStatusFilter("all");
    } else if (view === "my-rooms") {
      setOwnershipTab("all");
      setStatusFilter("all");
    } else {
      setOwnershipTab("all");
      setStatusFilter("all");
    }
  }, [view]);

  const getJoinedStorageKey = useCallback(
    () => (user?.uid ? `joinedRoomIds_${user.uid}` : "joinedRoomIds"),
    [user?.uid]
  );

  const readJoinedRooms = useCallback(() => {
    try {
      const raw = localStorage.getItem(getJoinedStorageKey());
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [getJoinedStorageKey]);

  const writeJoinedRooms = useCallback(
    (ids) => {
      try {
        localStorage.setItem(getJoinedStorageKey(), JSON.stringify(ids));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    },
    [getJoinedStorageKey]
  );

  const loadRoomsFromMongo = useCallback(async () => {
    if (!authReady || !user?.uid) return [];

    const seq = ++fetchSeqRef.current;
    setLoadingRooms(true);
    setLoadError("");

    try {
      const res = await fetch("/api/rooms?includeHistory=1", {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load rooms");
      }
      if (seq !== fetchSeqRef.current) return [];

      const loaded = Array.isArray(data.rooms) ? data.rooms : [];
      setRooms(loaded);
      return loaded;
    } catch (err) {
      if (seq !== fetchSeqRef.current) return [];
      setLoadError("Could not load rooms. Please try refreshing.");
      console.error(err);
      return [];
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoadingRooms(false);
      }
    }
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (authReady && user?.uid) {
      loadRoomsFromMongo();
    }
  }, [authReady, user?.uid, loadRoomsFromMongo]);

  const paramStatus = params.get("status");
  const paramRoomId = params.get("roomId");

  useEffect(() => {
    if (!paramStatus) return;
    const shortId = paramRoomId ? paramRoomId.slice(0, 8) : "";

    if (paramStatus === "paused") {
      toast(`Room ${shortId} is paused by the host.`);
    } else if (paramStatus === "disabled") {
      toast.error(`Room ${shortId} was closed by the host.`);
    } else if (paramStatus === "error") {
      toast.error("Room unavailable or invalid room ID.");
    }
  }, [paramStatus, paramRoomId]);

  useEffect(() => {
    if (params.get("github") !== "connected") return;
    setShowGitHubImport(true);
    router.replace("/dashboard");
  }, [params, router]);

  const validateForm = () => {
    const errors = {};

    if (mode === "create") {
      const trimmed = formData.roomName.trim();
      if (!trimmed) {
        errors.roomName = "Enter a room name.";
      } else if (trimmed.length > BLUEPRINT_LIMITS.roomNameMaxLength) {
        errors.roomName = `Maximum ${BLUEPRINT_LIMITS.roomNameMaxLength} characters.`;
      }

      const pwd = formData.roomPassword.trim();
      if (!pwd) {
        errors.roomPassword = "Room password is required.";
      } else if (pwd.length < BLUEPRINT_LIMITS.passwordMinLength) {
        errors.roomPassword = `Password must be at least ${BLUEPRINT_LIMITS.passwordMinLength} characters.`;
      } else if (pwd.length > BLUEPRINT_LIMITS.passwordMaxLength) {
        errors.roomPassword = `Maximum ${BLUEPRINT_LIMITS.passwordMaxLength} characters.`;
      }
    }

    if (mode === "join") {
      const trimmedId = formData.roomId.trim();
      if (!trimmedId) {
        errors.roomId = "Enter a room ID.";
      } else if (!isValidBlueprintId(trimmedId)) {
        errors.roomId = "Use only letters, numbers, hyphens, and underscores.";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const rememberJoinedRoom = useCallback(
    (roomId) => {
      const existing = readJoinedRooms();
      const next = [roomId, ...existing.filter((id) => id !== roomId)].slice(
        0,
        12
      );
      writeJoinedRooms(next);
    },
    [readJoinedRooms, writeJoinedRooms]
  );

  const handleCreateRoom = async () => {
    if (!user?.uid) return null;

    const newRoomId = uuidv4();
    const roomName = sanitizeString(
      formData.roomName,
      BLUEPRINT_LIMITS.roomNameMaxLength,
      "Collaborative Project"
    );
    const template = BLUEPRINT_LIMITS.allowedTemplates.includes(formData.template)
      ? formData.template
      : "react";
    const themeMode = BLUEPRINT_LIMITS.allowedThemes.includes(formData.themeMode)
      ? formData.themeMode
      : "dark";
    const themePalette = BLUEPRINT_LIMITS.allowedPalettes.includes(personalPalette)
      ? personalPalette
      : "blue";

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          roomId: newRoomId,
          name: roomName,
          password: formData.roomPassword.trim(),
          template,
          themeMode,
          themePalette,
          allowDownload: Boolean(formData.allowDownload),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Could not create workspace.");
        return null;
      }
      if (data?.room?.passwordHash) {
        markRoomAccessVerified(newRoomId, user.uid, data.room.passwordHash);
      }
      toast.success("Workspace created");
      return newRoomId;
    } catch (err) {
      console.error(err);
      toast.error("Failed to create workspace.");
      return null;
    }
  };

  const handleJoinRoom = async (roomId, passwordInput = "") => {
    const cleanId = roomId.trim();
    if (!isValidBlueprintId(cleanId)) {
      toast.error("Invalid room ID format.");
      return null;
    }

    const existingRoom = rooms.find((r) => r.id === cleanId);
    const alreadyVerified = existingRoom?.passwordHash
      ? isRoomAccessVerified(cleanId, user?.uid, existingRoom.passwordHash)
      : false;

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleanId)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          password: String(passwordInput || "").trim(),
          alreadyVerified,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.passwordRequired) {
          setFormErrors((prev) => ({
            ...prev,
            roomPassword: data.error || "Incorrect room password.",
          }));
          return null;
        }
        toast.error(data?.error || "Could not join room.");
        return null;
      }

      if (data?.room?.passwordHash) {
        markRoomAccessVerified(cleanId, user.uid, data.room.passwordHash);
      }
      rememberJoinedRoom(cleanId);
      return cleanId;
    } catch (err) {
      console.error(err);
      toast.error("Failed to join room.");
      return null;
    }
  };

  const openModalWithState = useCallback((nextMode, nextFormData) => {
    setMode(nextMode);
    setShowRoomPassword(false);
    setFormErrors({});
    setFormData({ ...INITIAL_FORM_DATA, ...nextFormData });
    setShowModal(true);
  }, []);

  const openCreateModal = useCallback(
    (templateId = "react") => {
      const firstName = user?.displayName?.trim()?.split(/\s+/)[0] || "Team";
      openModalWithState("create", {
        roomName: `${firstName} Project`,
        template: templateId,
        themeMode: personalTheme === "light" ? "light" : "dark",
      });
    },
    [openModalWithState, personalTheme, user?.displayName]
  );

  const openJoinModal = useCallback(
    (presetRoomId = "") => {
      openModalWithState("join", { roomId: presetRoomId });
    },
    [openModalWithState]
  );

  const handleOpenRoom = async (room) => {
    const roomId = typeof room === "string" ? room : room?.id;
    if (!roomId) return;

    if (
      typeof room === "object" &&
      room.role !== "Host" &&
      room.passwordHash &&
      !isRoomAccessVerified(room.id, user?.uid, room.passwordHash)
    ) {
      openJoinModal(room.id);
      return;
    }

    setIsSubmitting(true);
    try {
      const validId = await handleJoinRoom(roomId);
      if (validId) {
        router.push(`/editor/${validId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHostStatusChange = async (room, nextStatus) => {
    if (!room || room.role !== "Host" || !isValidBlueprintId(room.id)) return;
    setUpdatingRoomId(room.id);
    setConfirmCloseRoom(null);

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(room.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Update failed");
      }

      const nowIso = new Date().toISOString();
      setRooms((prev) =>
        prev.map((r) =>
          r.id === room.id ? { ...r, status: nextStatus, updatedAt: nowIso } : r
        )
      );

      const toastMessages = {
        paused: "Room paused",
        active: "Room resumed",
        disabled: "Room closed",
      };
      if (toastMessages[nextStatus]) {
        toast.success(toastMessages[nextStatus]);
      }
    } catch (err) {
      toast.error(err?.message || "Could not update room status.");
    } finally {
      setUpdatingRoomId("");
    }
  };

  const handleHostThemeToggle = async (room) => {
    if (
      !room ||
      room.role !== "Host" ||
      room.status === "disabled" ||
      room.status === "archived" ||
      !isValidBlueprintId(room.id)
    ) {
      return;
    }

    const nextThemeMode = room.themeMode === "light" ? "dark" : "light";
    const safePalette = BLUEPRINT_LIMITS.allowedPalettes.includes(
      room.themePalette
    )
      ? room.themePalette
      : "blue";

    setUpdatingRoomId(room.id);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(room.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          themeMode: nextThemeMode,
          themePalette: safePalette,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Update failed");
      }

      const nowIso = new Date().toISOString();
      setRooms((prev) =>
        prev.map((r) =>
          r.id === room.id
            ? {
                ...r,
                themeMode: nextThemeMode,
                themePalette: safePalette,
                updatedAt: nowIso,
              }
            : r
        )
      );
      toast.success(
        `Room theme set to ${nextThemeMode === "light" ? "Light" : "Dark"}`
      );
    } catch (err) {
      toast.error(err?.message || "Could not update room theme.");
    } finally {
      setUpdatingRoomId("");
    }
  };

  const handleCopyId = async (roomId) => {
    try {
      await navigator.clipboard.writeText(roomId);
      toast.success("Room ID copied");
    } catch {
      toast.error("Could not copy ID");
    }
  };

  const removeRecentRoom = async (roomId) => {
    writeJoinedRooms(readJoinedRooms().filter((id) => id !== roomId));
    await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => {});
    setRooms((prev) => prev.filter((room) => room.id !== roomId));
    toast.success("Removed from recent list");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const targetId =
        mode === "create"
          ? await handleCreateRoom()
          : await handleJoinRoom(formData.roomId, formData.roomPassword);

      if (targetId) {
        setShowModal(false);
        router.push(`/editor/${targetId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const counts = useMemo(
    () => ({
      total: rooms.length,
      hosted: rooms.filter((r) => r.role === "Host").length,
      joined: rooms.filter((r) => r.role === "Member").length,
      active: rooms.filter((r) => r.status === "active").length,
      paused: rooms.filter((r) => r.status === "paused").length,
    }),
    [rooms]
  );

  const activityItems = useMemo(() => buildActivityItems(rooms), [rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rooms.filter((room) => {
      const matchesOwnership =
        view === "shared"
          ? room.role === "Member"
          : ownershipTab === "all" ||
            (ownershipTab === "hosted" && room.role === "Host") ||
            (ownershipTab === "joined" && room.role === "Member");
      const matchesStatus =
        statusFilter === "all" || room.status === statusFilter;
      const matchesRuntime =
        runtimeFilter === "all" || room.template === runtimeFilter;
      const matchesQuery =
        !q ||
        room.name.toLowerCase().includes(q) ||
        room.id.toLowerCase().includes(q) ||
        (PROJECT_TEMPLATES[room.template]?.label || "")
          .toLowerCase()
          .includes(q);
      return matchesOwnership && matchesStatus && matchesRuntime && matchesQuery;
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "active") {
      return [...list].sort(
        (a, b) => (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3)
      );
    }
    return [...list].sort(
      (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
    );
  }, [
    rooms,
    view,
    ownershipTab,
    statusFilter,
    runtimeFilter,
    sortBy,
    searchQuery,
  ]);

  const emptyStateProps = useMemo(() => {
    if (view === "shared" && counts.joined === 0) {
      return {
        icon: Users,
        title: "No shared rooms joined yet",
        description:
          "Join another developer's coding workspace using their shared Room ID and password.",
        actionLabel: "Join by ID",
        actionIcon: LogIn,
        onAction: () => openJoinModal(),
      };
    }
    if (
      rooms.length === 0 ||
      (ownershipTab === "hosted" && counts.hosted === 0)
    ) {
      return {
        title: "No coding rooms yet",
        description:
          "Create a new room to start a collaborative editing session, or join one using a shared room ID.",
        actionLabel: "Create a room",
        actionIcon: Plus,
        onAction: () => openCreateModal("react"),
        secondaryLabel: "Join by ID",
        secondaryIcon: LogIn,
        onSecondaryAction: () => openJoinModal(),
      };
    }
    if (ownershipTab === "joined" && counts.joined === 0) {
      return {
        icon: Users,
        title: "No joined rooms yet",
        description: "Join another developer's workspace using their Room ID.",
        actionLabel: "Join by ID",
        actionIcon: LogIn,
        onAction: () => openJoinModal(),
      };
    }
    return {
      title: "No rooms match your filter",
      description:
        "Adjust your search query, runtime filter, or status filter to see other rooms.",
      actionLabel: "Clear filters",
      actionIcon: null,
      onAction: () => {
        setSearchQuery("");
        setStatusFilter("all");
        setRuntimeFilter("all");
        setOwnershipTab(view === "shared" ? "joined" : "all");
      },
    };
  }, [
    view,
    counts.joined,
    counts.hosted,
    rooms.length,
    ownershipTab,
    openJoinModal,
    openCreateModal,
  ]);

  const roomTabs = useMemo(() => {
    if (view === "shared") {
      return [
        { id: "all", label: "All Shared", count: counts.joined },
        {
          id: "active",
          label: "Active",
          count: rooms.filter((r) => r.role === "Member" && r.status === "active")
            .length,
        },
        {
          id: "paused",
          label: "Paused",
          count: rooms.filter((r) => r.role === "Member" && r.status === "paused")
            .length,
        },
      ];
    }

    return [
      { id: "all", label: "All Rooms", count: counts.total },
      { id: "hosted", label: "Hosted", count: counts.hosted },
      { id: "joined", label: "Joined", count: counts.joined },
      { id: "active", label: "Active", count: counts.active },
      { id: "paused", label: "Paused", count: counts.paused },
    ];
  }, [view, counts, rooms]);

  const meta = VIEW_META[view] || VIEW_META.overview;

  return (
    <div
      data-loading={loadingRooms ? "true" : "false"}
      className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-slate-950/60"
    >
      <DashboardHeader
        title={meta.title}
        subtitle={meta.subtitle}
        onOpenJoin={() => openJoinModal()}
        onOpenCreate={() => openCreateModal("react")}
        onOpenGitHubImport={() => setShowGitHubImport(true)}
      />

      <main className="flex-1 min-h-0 overflow-y-auto workspace-scroll border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="box-border w-full max-w-[1600px] mx-auto p-6 lg:p-8 space-y-6 lg:space-y-8">
          {loadError && rooms.length > 0 && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={loadRoomsFromMongo}
                disabled={loadingRooms}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/70 dark:border-amber-600/60 bg-white/80 dark:bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-50 transition-colors"
              >
                <RotateCw
                  className={`h-3.5 w-3.5 ${loadingRooms ? "animate-spin" : ""}`}
                />
                Retry
              </button>
            </div>
          )}

          {view === "overview" && (
            <section aria-label={meta.title} className="space-y-6 lg:space-y-8">
              <DashboardStats counts={counts} />
              <TemplateLibrary
                compact
                onLaunchTemplate={openCreateModal}
                onViewAll={() => router.push("/dashboard/templates")}
              />
              <RecentRooms
                rooms={rooms}
                loading={loadingRooms}
                loadError={loadError}
                updatingRoomId={updatingRoomId}
                isSubmitting={isSubmitting}
                onViewAll={() => router.push("/dashboard/my-rooms")}
                onRetry={loadRoomsFromMongo}
                onOpenRoom={handleOpenRoom}
                onCopyId={handleCopyId}
                onHostThemeToggle={handleHostThemeToggle}
                onHostStatusChange={handleHostStatusChange}
                onRequestClose={setConfirmCloseRoom}
                onRemoveRecent={removeRecentRoom}
                emptyStateProps={emptyStateProps}
              />
            </section>
          )}

          {view === "templates" && (
            <section aria-label={meta.title}>
              <TemplateLibrary onLaunchTemplate={openCreateModal} />
            </section>
          )}

          {(view === "my-rooms" || view === "shared") && (
            <section aria-label={meta.title} className="space-y-6">
              {/* Top Title Block */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 dark:text-rose-400">
                    <FolderKanban className="h-5 w-5" />
                  </div>
                  <div className="space-y-0.5">
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {view === "my-rooms" ? "My rooms" : "Shared with me"}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {view === "my-rooms"
                        ? "Manage your hosted and joined collaborative workspaces."
                        : "Access collaborative workspaces shared with you by others."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => openJoinModal()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b0f17] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Join room
                  </button>
                  {view === "my-rooms" && (
                    <button type="button" onClick={() => setShowGitHubImport(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b0f17] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"><GitFork className="h-3.5 w-3.5" />Import GitHub</button>
                  )}
                  {view === "my-rooms" && (
                    <button
                      type="button"
                      onClick={() => openCreateModal("react")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/15 hover:bg-rose-500/25 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New room
                    </button>
                  )}
                </div>
              </div>

              {/* Search Input + Segmented Pill Tabs Row */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search rooms..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0b0f17] py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-400 dark:focus:border-slate-700 focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={loadRoomsFromMongo}
                    disabled={loadingRooms}
                    title="Refresh rooms"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50 transition-colors"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </button>

                  <div
                    role="tablist"
                    aria-label="Room categories"
                    className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-slate-100/80 dark:bg-[#0b0f17] p-1.5"
                  >
                    {roomTabs.map((tab) => {
                      const isStatusTab =
                        tab.id === "active" || tab.id === "paused";
                      const isSelected = isStatusTab
                        ? statusFilter === tab.id
                        : ownershipTab === tab.id && statusFilter === "all";

                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={isSelected}
                          onClick={() => {
                            if (isStatusTab) {
                              if (view !== "shared") setOwnershipTab("all");
                              setStatusFilter(tab.id);
                            } else {
                              setStatusFilter("all");
                              setOwnershipTab(tab.id);
                            }
                          }}
                          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all ${
                            isSelected
                              ? "bg-white dark:bg-[#161b26] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-slate-700/70"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent"
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span
                            className={`text-[11px] font-semibold ${
                              isSelected
                                ? "text-rose-500 dark:text-rose-400"
                                : "text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <RoomTable
                rooms={filteredRooms}
                loading={loadingRooms}
                loadError={loadError}
                updatingRoomId={updatingRoomId}
                isSubmitting={isSubmitting}
                paginate
                onRetry={loadRoomsFromMongo}
                onOpenRoom={handleOpenRoom}
                onCopyId={handleCopyId}
                onHostThemeToggle={handleHostThemeToggle}
                onHostStatusChange={handleHostStatusChange}
                onRequestClose={setConfirmCloseRoom}
                onRemoveRecent={removeRecentRoom}
                emptyStateProps={emptyStateProps}
              />
            </section>
          )}

          {view === "activity" && (
            <section aria-label={meta.title}>
              <ActivityFeed
                items={activityItems}
                loading={loadingRooms}
                onRefresh={loadRoomsFromMongo}
                onOpenRoomId={(id) => handleOpenRoom(id)}
              />
            </section>
          )}
        </div>
      </main>

      <RoomCreateJoinModal
        open={showModal}
        mode={mode}
        formData={formData}
        formErrors={formErrors}
        showPassword={showRoomPassword}
        isSubmitting={isSubmitting}
        onToggleShowPassword={() => setShowRoomPassword((v) => !v)}
        onChangeField={(field, value) => {
          setFormData((prev) => ({ ...prev, [field]: value }));
          if (
            field === "roomId" ||
            field === "roomName" ||
            field === "roomPassword"
          ) {
            setFormErrors((prev) => ({ ...prev, [field]: "" }));
          }
        }}
        onSubmit={handleSubmit}
        onClose={() => setShowModal(false)}
      />
      <GitHubImportModal open={showGitHubImport} onClose={() => setShowGitHubImport(false)} themeMode={personalTheme} themePalette={personalPalette} onImported={(result) => { toast.success(`Imported ${result.filesImported} files`); setShowGitHubImport(false); router.push(`/editor/${result.roomId}`); }} />

      <ConfirmCloseModal
        room={confirmCloseRoom}
        isUpdating={Boolean(updatingRoomId)}
        onCancel={() => setConfirmCloseRoom(null)}
        onConfirm={(room) => handleHostStatusChange(room, "disabled")}
      />
    </div>
  );
}

export default function RoomsWorkspace({ view = "overview" }) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <RoomsWorkspaceContent view={view} />
    </Suspense>
  );
}
