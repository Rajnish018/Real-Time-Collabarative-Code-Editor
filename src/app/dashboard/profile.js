"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Save,
  Copy,
  Check,
  Sun,
  Moon,
  LogOut,
  Pencil,
  ShieldCheck,
  User,
  KeyRound,
  FolderGit2,
  Eye,
  EyeOff,
  Download,
  Lock,
  Unlock,
  ChevronDown,
  ChevronRight,
  FileCode2,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/authcontext";
import { COLOR_PALETTES, useTheme } from "../../context/themecontext";
import ThemePaletteControl from "../../components/ThemePaletteControl";
import {
  BLUEPRINT_LIMITS,
  sanitizeString,
} from "../../lib/validation";
import {
  downloadProjectArchive,
  downloadSingleFile,
  markRoomAccessVerified,
} from "../../lib/roomSecurity";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";

const SUGGESTED_ROLES = [
  "Full-Stack Engineer",
  "Frontend Developer",
  "Systems Programmer",
  "Technical Lead",
];

const SETTINGS_TABS = [
  { id: "profile", label: "Manage Profile", icon: User },
  { id: "password", label: "Manage Password", icon: KeyRound },
  { id: "resources", label: "Resources", icon: FolderGit2 },
];

function ProfilePageContent({ defaultTab = "profile", pageTitle = "Profile & Settings" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, authReady, logout } = useAuth();
  const { personalTheme, personalPalette, setTheme, setPalette } = useTheme();

  const initialTabParam = searchParams.get("tab");
  const resolvedDefaultTab = SETTINGS_TABS.some((t) => t.id === initialTabParam)
    ? initialTabParam
    : defaultTab;

  const [activeTab, setActiveTab] = useState(resolvedDefaultTab);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab && SETTINGS_TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    role: "Developer",
    bio: "",
    photoURL: "",
  });
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Security password state (personal workspace + hosted rooms)
  const [personalPasscodeHash, setPersonalPasscodeHash] = useState("");
  const [personalPasscodeUpdatedAt, setPersonalPasscodeUpdatedAt] = useState(null);
  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [showPasscodeFields, setShowPasscodeFields] = useState(false);
  const [passcodeError, setPasscodeError] = useState("");
  const [savingPasscode, setSavingPasscode] = useState(false);

  // Hosted & joined rooms + editor resources state
  const [resourceRooms, setResourceRooms] = useState([]);
  const [expandedRoomIds, setExpandedRoomIds] = useState(() => new Set());
  const [downloadingRoomId, setDownloadingRoomId] = useState(null);

  // Inline room password update state
  const [editingRoomPwdId, setEditingRoomPwdId] = useState(null);
  const [roomPwdInput, setRoomPwdInput] = useState("");
  const [showRoomPwdInput, setShowRoomPwdInput] = useState(false);
  const [roomPwdError, setRoomPwdError] = useState("");
  const [savingRoomPwdId, setSavingRoomPwdId] = useState(null);
  const [togglingDownloadId, setTogglingDownloadId] = useState(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!authReady || !user?.uid) return;
    setLoadingProfile(true);
    try {
      const [profileRes, roomsRes] = await Promise.all([
        fetch("/api/user/profile", { credentials: "include", cache: "no-store" }),
        fetch("/api/rooms?includeFiles=1", {
          credentials: "include",
          cache: "no-store",
        }),
      ]);

      const profileData = await profileRes.json();
      const roomsData = await roomsRes.json();
      const mongoUser = profileData?.user || user;

      const loaded = {
        name: mongoUser.displayName || user.displayName || "Developer",
        email: mongoUser.email || user.email || "",
        role: mongoUser.role || "Developer",
        bio: mongoUser.bio || "",
        photoURL: mongoUser.photoURL || user.photoURL || "",
      };

      setProfile(loaded);
      setSavedSnapshot(loaded);
      setPersonalPasscodeHash(mongoUser.hasPasscode ? "configured" : "");
      setPersonalPasscodeUpdatedAt(
        mongoUser.passcodeUpdatedAt ? new Date(mongoUser.passcodeUpdatedAt) : null
      );

      const activeRooms = (Array.isArray(roomsData?.rooms) ? roomsData.rooms : [])
        .filter((r) => r.status !== "archived" && r.status !== "disabled")
        .map((r) => ({
          ...r,
          isHost: r.ownerId === user.uid,
          files: Array.isArray(r.files) ? r.files : [],
          folderCount: r.folderCount || 0,
        }));

      setResourceRooms(activeRooms);
    } catch (err) {
      console.error("Failed to load workspace data:", err);
      toast.error("Failed to load profile & workspace data.");
    } finally {
      setLoadingProfile(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleChange = (e) => {
    setProfile((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleCancelEdit = () => {
    if (savedSnapshot) {
      setProfile(savedSnapshot);
    }
    setIsEditing(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user?.uid) return;
    setSaving(true);
    const nextName = sanitizeString(
      profile.name,
      BLUEPRINT_LIMITS.displayNameMaxLength,
      "Developer"
    );
    const nextRole = sanitizeString(
      profile.role,
      BLUEPRINT_LIMITS.roleMaxLength,
      "Developer"
    );
    const nextBio = sanitizeString(
      profile.bio,
      BLUEPRINT_LIMITS.bioMaxLength,
      ""
    );

    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          displayName: nextName,
          role: nextRole,
          bio: nextBio,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to update profile");
      }
      const updated = {
        ...profile,
        name: nextName,
        role: nextRole,
        bio: nextBio,
      };
      setProfile(updated);
      setSavedSnapshot(updated);
      setIsEditing(false);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyEmail = async () => {
    const emailValue = profile.email || user?.email;
    if (!emailValue) return;
    try {
      await navigator.clipboard.writeText(emailValue);
      setCopiedEmail(true);
      toast.success("Email ID copied");
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      toast.error("Failed to copy email ID");
    }
  };

  const handleSavePersonalPasscode = async (e) => {
    e.preventDefault();
    if (!user?.uid) return;
    setPasscodeError("");

    const trimmedNew = newPasscode.trim();
    const trimmedConfirm = confirmPasscode.trim();

    if (
      trimmedNew.length < BLUEPRINT_LIMITS.passwordMinLength ||
      trimmedNew.length > BLUEPRINT_LIMITS.passwordMaxLength
    ) {
      setPasscodeError(
        `Password must be between ${BLUEPRINT_LIMITS.passwordMinLength} and ${BLUEPRINT_LIMITS.passwordMaxLength} characters.`
      );
      return;
    }

    if (trimmedNew !== trimmedConfirm) {
      setPasscodeError("New password and confirmation do not match.");
      return;
    }

    setSavingPasscode(true);
    try {
      const res = await fetch("/api/user/passcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPasscode: currentPasscode.trim(),
          newPasscode: trimmedNew,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasscodeError(data?.error || "Could not update workspace password.");
        setSavingPasscode(false);
        return;
      }

      const hadPasscode = Boolean(personalPasscodeHash);
      setPersonalPasscodeHash("configured");
      setPersonalPasscodeUpdatedAt(
        data?.user?.passcodeUpdatedAt
          ? new Date(data.user.passcodeUpdatedAt)
          : new Date()
      );
      setCurrentPasscode("");
      setNewPasscode("");
      setConfirmPasscode("");
      toast.success(
        hadPasscode
          ? "Workspace password updated"
          : "Workspace password configured"
      );
    } catch (err) {
      setPasscodeError(err?.message || "Failed to update workspace password.");
    } finally {
      setSavingPasscode(false);
    }
  };

  const handleUpdateRoomPassword = async (e, room) => {
    e.preventDefault();
    if (!user?.uid || room.ownerId !== user.uid) return;
    setRoomPwdError("");

    const trimmed = roomPwdInput.trim();
    if (
      trimmed.length < BLUEPRINT_LIMITS.passwordMinLength ||
      trimmed.length > BLUEPRINT_LIMITS.passwordMaxLength
    ) {
      setRoomPwdError(
        `Room password must be ${BLUEPRINT_LIMITS.passwordMinLength}–${BLUEPRINT_LIMITS.passwordMaxLength} characters.`
      );
      return;
    }

    setSavingRoomPwdId(room.id);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(room.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoomPwdError(data?.error || "Failed to update room password.");
        return;
      }
      const nextHash = data?.room?.passwordHash || "";
      if (nextHash) {
        markRoomAccessVerified(room.id, user.uid, nextHash);
      }
      setResourceRooms((prev) =>
        prev.map((item) =>
          item.id === room.id ? { ...item, passwordHash: nextHash } : item
        )
      );
      setEditingRoomPwdId(null);
      setRoomPwdInput("");
      toast.success(`Password updated for "${room.name}"`);
    } catch (err) {
      setRoomPwdError(err?.message || "Failed to update room password.");
    } finally {
      setSavingRoomPwdId(null);
    }
  };

  const handleToggleRoomDownloadPermission = async (room) => {
    if (!user?.uid || room.ownerId !== user.uid) return;
    const nextValue = !Boolean(room.allowDownload);
    setTogglingDownloadId(room.id);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(room.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ allowDownload: nextValue }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Update failed");
      }
      setResourceRooms((prev) =>
        prev.map((item) =>
          item.id === room.id ? { ...item, allowDownload: nextValue } : item
        )
      );
      toast.success(
        nextValue
          ? `Collaborator downloads enabled for "${room.name}"`
          : `Collaborator downloads restricted for "${room.name}"`
      );
    } catch (err) {
      toast.error(err?.message || "Could not update download setting.");
    } finally {
      setTogglingDownloadId(null);
    }
  };

  const toggleExpandRoom = (roomId) => {
    setExpandedRoomIds((prev) => {
      const next = new Set(prev);
      if (next.has(roomId)) {
        next.delete(roomId);
      } else {
        next.add(roomId);
      }
      return next;
    });
  };

  const handleDownloadProject = async (room) => {
    const canDownload = room.isHost || Boolean(room.allowDownload);
    if (!canDownload) {
      toast.error("Host has not granted download permission for this project.");
      return;
    }
    if (!room.files || room.files.length === 0) {
      toast.error("No files in this project yet.");
      return;
    }
    setDownloadingRoomId(room.id);
    try {
      await downloadProjectArchive(room.name, room.files);
      toast.success(`Downloaded ${room.name}.zip`);
    } catch (err) {
      toast.error(err?.message || "Failed to create project archive.");
    } finally {
      setDownloadingRoomId(null);
    }
  };

  const handleDownloadResourceFile = (room, entry) => {
    const canDownload = room.isHost || Boolean(room.allowDownload);
    if (!canDownload) {
      toast.error("Host has not granted download permission for this project.");
      return;
    }
    downloadSingleFile(entry.path, entry.content ?? "");
    toast.success(`Downloaded ${entry.path.split("/").pop()}`);
  };

  const hostedRooms = resourceRooms.filter((r) => r.isHost);
  const activeHostedCount = hostedRooms.filter((r) => r.status === "active").length;
  const joinedCount = resourceRooms.filter((r) => !r.isHost).length;
  const totalFilesCreated = resourceRooms.reduce(
    (sum, r) => sum + (r.files?.length || 0),
    0
  );
  const downloadableProjectsCount = resourceRooms.filter(
    (r) => r.isHost || Boolean(r.allowDownload)
  ).length;

  const initials = (profile.name || "D").trim().charAt(0).toUpperCase();
  const displayEmail = profile.email || user?.email || "Not available";

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Fixed Top Workspace Header */}
      <header className="h-16 shrink-0 glass-bar border-b border-slate-200/75 dark:border-slate-800/75 px-6 lg:px-8 flex items-center justify-between gap-4 z-20">
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 dark:text-slate-400">Workspace</span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 dark:text-white truncate">
            {pageTitle}
          </h1>
        </div>
        <div className="hidden md:block">
          <ThemePaletteControl />
        </div>
      </header>

      {/* Scrollable Inner Content */}
      <div className="flex-1 min-h-0 w-full min-w-0 overflow-y-auto workspace-scroll">
        <div className="box-border w-full min-w-0 max-w-none p-4 sm:p-6 lg:p-8 space-y-6">
          {loadingProfile ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
              <div className="lg:col-span-4 space-y-6">
                <div className="glass-panel border rounded-xl p-6 space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-800" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-3 w-24 bg-slate-100 dark:bg-slate-800/70 rounded" />
                    </div>
                  </div>
                  <div className="h-14 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
                </div>
              </div>

              <div className="lg:col-span-8 glass-panel border rounded-xl p-6 space-y-4">
                <div className="h-10 w-72 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                <div className="h-10 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
                <div className="h-10 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
                <div className="h-24 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Developer Identity + Appearance */}
              <div className="lg:col-span-4 space-y-6">
                <section className="glass-panel border rounded-xl p-6 space-y-6">
                  <div className="flex items-center gap-4 min-w-0">
                    {profile.photoURL && !avatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.photoURL}
                        alt={profile.name}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-16 h-16 rounded-2xl object-cover border border-slate-200/80 dark:border-slate-700/80 shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-accent text-white flex items-center justify-center text-xl font-semibold shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
                        {profile.name}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
                        {profile.role}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {displayEmail}
                      </p>
                    </div>
                  </div>

                  {profile.bio && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-slate-800/70 pt-4">
                      {profile.bio}
                    </p>
                  )}

                  <div className="grid grid-cols-3 border-t border-slate-200/70 dark:border-slate-800/70 pt-4 divide-x divide-slate-200/70 dark:divide-slate-800/70">
                    <div className="pr-3">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Hosted
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                        {hostedRooms.length}
                      </div>
                    </div>
                    <div className="px-3">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Active
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                        {activeHostedCount}
                      </div>
                    </div>
                    <div className="pl-3">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Joined
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                        {joinedCount}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Personal Dashboard Appearance */}
                <section className="glass-panel border rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Personal appearance
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Applies to your dashboard and settings. Inside coding rooms, the host controls the shared room appearance.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg glass-subtle border border-slate-200/75 dark:border-slate-700/75">
                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      className={`h-9 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${personalTheme === "light"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        }`}
                    >
                      <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      className={`h-9 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${personalTheme === "dark"
                          ? "bg-slate-950 text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        }`}
                    >
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dark</span>
                    </button>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Accent palette
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {COLOR_PALETTES.map((item) => {
                        const selected = item.id === personalPalette;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setPalette(item.id)}
                            className={`h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${selected
                                ? "border-accent bg-accent-soft text-slate-900 dark:text-white"
                                : "border-slate-200/75 dark:border-slate-800/75 glass-subtle text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/70"
                              }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.swatch }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Settings Navigation Tabs + Tab Content */}
              <div className="lg:col-span-8 space-y-6">
                {/* Settings Tab Bar */}
                <div
                  role="tablist"
                  aria-label="Settings sections"
                  className="glass-panel border rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto"
                >
                  {SETTINGS_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveTab(tab.id)}
                        className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${selected
                            ? "bg-accent text-white shadow-xs"
                            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/50"
                          }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{tab.label}</span>
                        {tab.id === "resources" && (
                          <span
                            className={`text-[11px] tabular-nums ${selected
                                ? "text-white/80"
                                : "text-slate-400 dark:text-slate-500"
                              }`}
                          >
                            ({totalFilesCreated})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: Manage Profile */}
                {activeTab === "profile" && (
                  <div className="space-y-6">
                    <section className="glass-panel border rounded-xl p-6 sm:p-7">
                      <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200/70 dark:border-slate-800/70">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                            Developer details
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Shown to collaborators when you host or join a coding session.
                          </p>
                        </div>

                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => setIsEditing(true)}
                            className="h-9 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit profile</span>
                          </button>
                        )}
                      </div>

                      {!isEditing ? (
                        <dl className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                          <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Display name
                            </dt>
                            <dd className="sm:col-span-2 text-slate-900 dark:text-white font-medium">
                              {profile.name || "Developer"}
                            </dd>
                          </div>

                          <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Role
                            </dt>
                            <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100">
                              {profile.role || "Developer"}
                            </dd>
                          </div>

                          <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Email ID
                            </dt>
                            <dd className="sm:col-span-2 text-slate-700 dark:text-slate-200 break-all">
                              {displayEmail}
                            </dd>
                          </div>

                          <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Bio
                            </dt>
                            <dd className="sm:col-span-2 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                              {profile.bio ? (
                                profile.bio
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">
                                  No bio added yet. Click Edit profile to add your stack or background.
                                </span>
                              )}
                            </dd>
                          </div>
                        </dl>
                      ) : (
                        <form onSubmit={handleSaveProfile} className="pt-5 space-y-5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label
                                htmlFor="profile-name"
                                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                              >
                                Display name
                              </label>
                              <input
                                id="profile-name"
                                type="text"
                                name="name"
                                maxLength={BLUEPRINT_LIMITS.displayNameMaxLength}
                                value={profile.name}
                                onChange={handleChange}
                                className="w-full h-10 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="profile-role"
                                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                              >
                                Role
                              </label>
                              <input
                                id="profile-role"
                                type="text"
                                name="role"
                                maxLength={BLUEPRINT_LIMITS.roleMaxLength}
                                value={profile.role}
                                onChange={handleChange}
                                className="w-full h-10 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                              Quick role:
                            </span>
                            {SUGGESTED_ROLES.map((roleLabel) => (
                              <button
                                key={roleLabel}
                                type="button"
                                onClick={() =>
                                  setProfile((prev) => ({ ...prev, role: roleLabel }))
                                }
                                className={`h-7 px-2.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${profile.role === roleLabel
                                    ? "border-accent bg-accent-soft text-slate-900 dark:text-white"
                                    : "border-slate-200/80 dark:border-slate-700/80 glass-subtle text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                  }`}
                              >
                                {roleLabel}
                              </button>
                            ))}
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <label
                                htmlFor="profile-bio"
                                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                              >
                                Bio
                              </label>
                              <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                                {profile.bio.length} / {BLUEPRINT_LIMITS.bioMaxLength}
                              </span>
                            </div>
                            <textarea
                              id="profile-bio"
                              name="bio"
                              maxLength={BLUEPRINT_LIMITS.bioMaxLength}
                              value={profile.bio}
                              onChange={handleChange}
                              rows={4}
                              placeholder="Add a brief note about your stack, primary languages, or current projects..."
                              className="w-full p-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 resize-none focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                            />
                          </div>

                          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200/70 dark:border-slate-800/70">
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              disabled={saving}
                              className="h-10 px-4 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-sm font-medium whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                            >
                              <Save className="h-4 w-4" aria-hidden="true" />
                              <span>{saving ? "Saving..." : "Save changes"}</span>
                            </button>
                          </div>
                        </form>
                      )}
                    </section>

                    {/* Account & Session (Email ID instead of raw Account ID) */}
                    <section className="glass-panel border rounded-xl p-6 sm:p-7 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                            Account &amp; session
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Authenticated via Google OAuth and synced across devices.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={logout}
                          className="h-9 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-red-50/80 dark:hover:bg-red-950/40 hover:border-red-300 dark:hover:border-red-800 text-slate-700 dark:text-slate-200 hover:text-red-700 dark:hover:text-red-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sign out</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div className="space-y-1">
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Authentication provider
                          </div>
                          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-medium">
                            <ShieldCheck
                              className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Google Account</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Email ID
                          </div>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm text-slate-800 dark:text-slate-200 truncate">
                              {displayEmail}
                            </span>
                            {(profile.email || user?.email) && (
                              <button
                                type="button"
                                onClick={handleCopyEmail}
                                aria-label="Copy email ID"
                                className="h-7 px-2 rounded-md border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 shrink-0"
                              >
                                {copiedEmail ? (
                                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedEmail ? "Copied" : "Copy"}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* TAB 2: Manage Password */}
                {activeTab === "password" && (
                  <div className="space-y-6">
                    {/* Personal Workspace Security Password */}
                    <section className="glass-panel border rounded-xl p-6 sm:p-7 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                            Workspace security password
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Stored securely as a salted PBKDF2 hash in your private security record.
                          </p>
                        </div>

                        <span
                          className={`text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${personalPasscodeHash
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-500 dark:text-slate-400"
                            }`}
                        >
                          {personalPasscodeHash ? (
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {personalPasscodeHash
                              ? personalPasscodeUpdatedAt
                                ? `Configured · Updated ${personalPasscodeUpdatedAt.toLocaleDateString()}`
                                : "Configured"
                              : "Not set yet"}
                          </span>
                        </span>
                      </div>

                      <form onSubmit={handleSavePersonalPasscode} className="space-y-4">
                        {personalPasscodeHash && (
                          <div>
                            <label
                              htmlFor="current-passcode"
                              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                              Current password
                            </label>
                            <input
                              id="current-passcode"
                              type={showPasscodeFields ? "text" : "password"}
                              value={currentPasscode}
                              onChange={(e) => {
                                setCurrentPasscode(e.target.value);
                                setPasscodeError("");
                              }}
                              placeholder="Enter your current workspace password"
                              className="w-full h-10 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="new-passcode"
                              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                              {personalPasscodeHash ? "New password" : "Set workspace password"}
                            </label>
                            <div className="relative">
                              <input
                                id="new-passcode"
                                type={showPasscodeFields ? "text" : "password"}
                                value={newPasscode}
                                onChange={(e) => {
                                  setNewPasscode(e.target.value);
                                  setPasscodeError("");
                                }}
                                maxLength={BLUEPRINT_LIMITS.passwordMaxLength}
                                placeholder="Minimum 4 characters"
                                className="w-full h-10 pl-3.5 pr-10 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPasscodeFields((v) => !v)}
                                aria-label={
                                  showPasscodeFields ? "Hide password characters" : "Show password characters"
                                }
                                className="h-8 w-8 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white absolute right-1 top-1 inline-flex items-center justify-center"
                              >
                                {showPasscodeFields ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="confirm-passcode"
                              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                              Confirm password
                            </label>
                            <input
                              id="confirm-passcode"
                              type={showPasscodeFields ? "text" : "password"}
                              value={confirmPasscode}
                              onChange={(e) => {
                                setConfirmPasscode(e.target.value);
                                setPasscodeError("");
                              }}
                              maxLength={BLUEPRINT_LIMITS.passwordMaxLength}
                              placeholder="Re-enter password"
                              className="w-full h-10 px-3.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                            />
                          </div>
                        </div>

                        {passcodeError && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            {passcodeError}
                          </p>
                        )}

                        <div className="flex items-center justify-end">
                          <button
                            type="submit"
                            disabled={savingPasscode}
                            className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {savingPasscode
                                ? "Updating..."
                                : personalPasscodeHash
                                  ? "Update password"
                                  : "Save password"}
                            </span>
                          </button>
                        </div>
                      </form>
                    </section>

                    {/* Hosted Room Passwords & Download Controls */}
                    <section className="glass-panel border rounded-xl p-6 sm:p-7 space-y-5">
                      <div className="pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          Hosted room passwords &amp; access
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Rotate room passwords or manage collaborator file download permissions for rooms you host.
                        </p>
                      </div>

                      {hostedRooms.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                          You do not have any active or paused rooms right now. Create a room from Rooms to configure its password.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                          {hostedRooms.map((room) => {
                            const isEditingPwd = editingRoomPwdId === room.id;
                            const isProtected = Boolean(room.passwordHash);
                            const downloadsAllowed = Boolean(room.allowDownload);

                            return (
                              <div key={room.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                        {room.name}
                                      </h4>
                                      <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        · {PROJECT_TEMPLATES[room.template]?.label || room.language}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                                      <span
                                        className={`inline-flex items-center gap-1 font-medium ${isProtected
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-amber-600 dark:text-amber-400"
                                          }`}
                                      >
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        <span>
                                          {isProtected ? "Password protected" : "No password set"}
                                        </span>
                                      </span>
                                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                                        |
                                      </span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        Collaborator downloads:{" "}
                                        <span className="font-medium text-slate-700 dark:text-slate-200">
                                          {downloadsAllowed ? "Allowed" : "Host only"}
                                        </span>
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      disabled={togglingDownloadId === room.id}
                                      onClick={() => handleToggleRoomDownloadPermission(room)}
                                      className="h-8 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
                                    >
                                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>
                                        {downloadsAllowed ? "Allow downloads: On" : "Allow downloads: Off"}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isEditingPwd) {
                                          setEditingRoomPwdId(null);
                                          setRoomPwdInput("");
                                          setRoomPwdError("");
                                        } else {
                                          setEditingRoomPwdId(room.id);
                                          setRoomPwdInput("");
                                          setRoomPwdError("");
                                        }
                                      }}
                                      className="h-8 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                                    >
                                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>
                                        {isEditingPwd
                                          ? "Cancel"
                                          : isProtected
                                            ? "Change password"
                                            : "Set password"}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                {isEditingPwd && (
                                  <form
                                    onSubmit={(e) => handleUpdateRoomPassword(e, room)}
                                    className="p-3.5 rounded-lg glass-subtle border border-slate-200/75 dark:border-slate-700/75 space-y-2.5"
                                  >
                                    <div className="flex flex-col sm:flex-row gap-2">
                                      <div className="relative flex-1">
                                        <input
                                          type={showRoomPwdInput ? "text" : "password"}
                                          value={roomPwdInput}
                                          onChange={(e) => {
                                            setRoomPwdInput(e.target.value);
                                            setRoomPwdError("");
                                          }}
                                          maxLength={BLUEPRINT_LIMITS.passwordMaxLength}
                                          placeholder="Enter new room password (min 4 chars)"
                                          aria-label={`New password for ${room.name}`}
                                          className="w-full h-9 pl-3 pr-9 rounded-md border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setShowRoomPwdInput((v) => !v)}
                                          aria-label={
                                            showRoomPwdInput ? "Hide room password" : "Show room password"
                                          }
                                          className="h-7 w-7 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white absolute right-1 top-1 inline-flex items-center justify-center"
                                        >
                                          {showRoomPwdInput ? (
                                            <EyeOff className="h-3.5 w-3.5" />
                                          ) : (
                                            <Eye className="h-3.5 w-3.5" />
                                          )}
                                        </button>
                                      </div>

                                      <button
                                        type="submit"
                                        disabled={savingRoomPwdId === room.id}
                                        className="h-9 px-3.5 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
                                      >
                                        {savingRoomPwdId === room.id
                                          ? "Saving..."
                                          : "Save room password"}
                                      </button>
                                    </div>
                                    {roomPwdError && (
                                      <p className="text-xs text-red-600 dark:text-red-400">
                                        {roomPwdError}
                                      </p>
                                    )}
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* TAB 3: Resources (Projects, Editor Files & Downloads) */}
                {activeTab === "resources" && (
                  <div className="space-y-6">
                    {/* Resource Metrics Strip */}
                    <section className="glass-panel border rounded-xl p-5 grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-slate-800/70">
                      <div className="pr-4">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Projects
                        </div>
                        <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
                          {resourceRooms.length}
                        </div>
                      </div>
                      <div className="px-4">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Files created
                        </div>
                        <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
                          {totalFilesCreated}
                        </div>
                      </div>
                      <div className="pl-4">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Downloadable
                        </div>
                        <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
                          {downloadableProjectsCount}
                        </div>
                      </div>
                    </section>

                    {/* Project & File Inventory */}
                    <section className="glass-panel border rounded-xl p-6 sm:p-7 space-y-5">
                      <div className="pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Projects &amp; editor files
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Files created across your hosted and joined coding rooms. Shared project downloads require host permission.
                        </p>
                      </div>

                      {resourceRooms.length === 0 ? (
                        <div className="py-6 text-center space-y-3">
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            No project files found yet. Create or join a room to start building.
                          </p>
                          <button
                            type="button"
                            onClick={() => router.push("/dashboard")}
                            className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium whitespace-nowrap"
                          >
                            Go to Rooms
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                          {resourceRooms.map((room) => {
                            const isExpanded = expandedRoomIds.has(room.id);
                            const canDownload = room.isHost || Boolean(room.allowDownload);
                            const templateLabel =
                              PROJECT_TEMPLATES[room.template]?.label || room.language;

                            return (
                              <div key={room.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                        {room.name}
                                      </h3>
                                      <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        · {templateLabel}
                                      </span>
                                      <span
                                        className={`text-xs font-medium whitespace-nowrap ${room.isHost
                                            ? "text-accent-text"
                                            : "text-slate-500 dark:text-slate-400"
                                          }`}
                                      >
                                        · {room.isHost ? "Host" : "Collaborator"}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                      <span className="tabular-nums">
                                        {room.files.length}{" "}
                                        {room.files.length === 1 ? "file" : "files"}
                                      </span>
                                      {!canDownload && (
                                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                          <Lock className="h-3 w-3" aria-hidden="true" />
                                          <span>Downloads restricted by host</span>
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    <button
                                      type="button"
                                      aria-expanded={isExpanded}
                                      onClick={() => toggleExpandRoom(room.id)}
                                      className="h-8 px-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                                    >
                                      {isExpanded ? (
                                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                      ) : (
                                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                      )}
                                      <span>{isExpanded ? "Hide files" : "View files"}</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={!canDownload || room.files.length === 0 || downloadingRoomId === room.id}
                                      onClick={() => handleDownloadProject(room)}
                                      title={
                                        canDownload
                                          ? "Download entire project as ZIP"
                                          : "Host has disabled downloads for collaborators"
                                      }
                                      className="h-8 px-3 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass-subtle hover:bg-white/90 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                                    >
                                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>
                                        {downloadingRoomId === room.id ? "Zipping..." : "Download ZIP"}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => router.push(`/editor/${room.id}`)}
                                      className="h-8 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                                    >
                                      <span>Open</span>
                                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="rounded-lg glass-subtle border border-slate-200/70 dark:border-slate-800/70 divide-y divide-slate-200/60 dark:divide-slate-800/60">
                                    {room.files.length === 0 ? (
                                      <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                                        No files created in this room yet.
                                      </div>
                                    ) : (
                                      room.files.map((entry) => (
                                        <div
                                          key={entry.fileId}
                                          className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <FileCode2
                                              className="h-3.5 w-3.5 text-accent-text shrink-0"
                                              aria-hidden="true"
                                            />
                                            <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                                              {entry.path}
                                            </span>
                                            <span className="text-[11px] uppercase text-slate-400 dark:text-slate-500 shrink-0">
                                              {entry.language}
                                            </span>
                                          </div>

                                          <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums hidden sm:inline">
                                              {(entry.content || "").split("\n").length} lines
                                            </span>
                                            <button
                                              type="button"
                                              disabled={!canDownload}
                                              onClick={() => handleDownloadResourceFile(room, entry)}
                                              aria-label={`Download ${entry.path}`}
                                              title={
                                                canDownload
                                                  ? `Download ${entry.path}`
                                                  : "Downloads restricted by host"
                                              }
                                              className="h-7 px-2 rounded border border-slate-200/80 dark:border-slate-700/80 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                                            >
                                              <Download className="h-3 w-3" aria-hidden="true" />
                                              <span className="hidden sm:inline">File</span>
                                            </button>
                                          </div>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage(props) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-slate-500 dark:text-slate-400">
          Loading settings...
        </div>
      }
    >
      <ProfilePageContent {...props} />
    </Suspense>
  );
}
