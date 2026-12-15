"use client";

import React, { useEffect } from "react";
import { X, Lock, Eye, EyeOff, Sun, Moon, Download } from "lucide-react";
import { BLUEPRINT_LIMITS } from "../../lib/validation";
import { PROJECT_TEMPLATES } from "../../lib/projectTemplates";

export default function RoomCreateJoinModal({
  open = false,
  mode = "create",
  formData,
  formErrors = {},
  showPassword = false,
  isSubmitting = false,
  onToggleShowPassword,
  onChangeField,
  onSubmit,
  onClose,
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose?.();
      }}
      className="fixed inset-0 bg-slate-900/45 dark:bg-black/70 backdrop-blur-sm flex justify-center items-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel border rounded-xl w-full max-w-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200/75 dark:border-slate-800/75 flex items-center justify-between">
          <h2
            id="room-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            {mode === "create" ? "Create a new room" : "Join an existing room"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={onSubmit}
          className="p-6 space-y-5 max-h-[82dvh] overflow-y-auto workspace-scroll"
        >
          {mode === "join" ? (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="modal-room-id"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Room ID
                </label>
                <input
                  id="modal-room-id"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.idMaxLength}
                  value={formData.roomId}
                  onChange={(e) => onChangeField("roomId", e.target.value)}
                  placeholder="Paste the shared room ID"
                  disabled={isSubmitting}
                  className={`w-full h-10 px-3.5 rounded-lg border glass-subtle text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                    formErrors.roomId
                      ? "border-red-500 focus:ring-red-200 dark:focus:ring-red-900"
                      : "border-slate-200/80 dark:border-slate-700/80 focus:ring-accent focus:border-accent"
                  }`}
                />
                {formErrors.roomId && (
                  <p className="text-red-600 dark:text-red-400 text-xs mt-1.5">
                    {formErrors.roomId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="modal-join-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Room password
                </label>
                <div className="relative">
                  <Lock
                    className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="modal-join-password"
                    type={showPassword ? "text" : "password"}
                    maxLength={BLUEPRINT_LIMITS.passwordMaxLength}
                    value={formData.roomPassword}
                    onChange={(e) => onChangeField("roomPassword", e.target.value)}
                    placeholder="Enter password if protected"
                    disabled={isSubmitting}
                    className={`w-full h-10 pl-10 pr-10 rounded-lg border glass-subtle text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                      formErrors.roomPassword
                        ? "border-red-500 focus:ring-red-200 dark:focus:ring-red-900"
                        : "border-slate-200/80 dark:border-slate-700/80 focus:ring-accent focus:border-accent"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={onToggleShowPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="h-8 w-8 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {formErrors.roomPassword && (
                  <p className="text-red-600 dark:text-red-400 text-xs mt-1.5">
                    {formErrors.roomPassword}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="modal-room-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Room name
                  </label>
                  <input
                    id="modal-room-name"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.roomNameMaxLength}
                    value={formData.roomName}
                    onChange={(e) => onChangeField("roomName", e.target.value)}
                    placeholder="e.g. API Refactor Pairing"
                    disabled={isSubmitting}
                    className={`w-full h-10 px-3.5 rounded-lg border glass-subtle text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                      formErrors.roomName
                        ? "border-red-500 focus:ring-red-200 dark:focus:ring-red-900"
                        : "border-slate-200/80 dark:border-slate-700/80 focus:ring-accent focus:border-accent"
                    }`}
                  />
                  {formErrors.roomName && (
                    <p className="text-red-600 dark:text-red-400 text-xs mt-1.5">
                      {formErrors.roomName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="modal-room-password"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Room password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="modal-room-password"
                      type={showPassword ? "text" : "password"}
                      maxLength={BLUEPRINT_LIMITS.passwordMaxLength}
                      value={formData.roomPassword}
                      onChange={(e) =>
                        onChangeField("roomPassword", e.target.value)
                      }
                      placeholder="Min 4 characters"
                      disabled={isSubmitting}
                      className={`w-full h-10 pl-10 pr-10 rounded-lg border glass-subtle text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                        formErrors.roomPassword
                          ? "border-red-500 focus:ring-red-200 dark:focus:ring-red-900"
                          : "border-slate-200/80 dark:border-slate-700/80 focus:ring-accent focus:border-accent"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={onToggleShowPassword}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="h-8 w-8 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {formErrors.roomPassword && (
                    <p className="text-red-600 dark:text-red-400 text-xs mt-1.5">
                      {formErrors.roomPassword}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Project template
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(PROJECT_TEMPLATES).map((tpl) => {
                    const selected = formData.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onChangeField("template", tpl.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                          selected
                            ? "border-accent bg-accent-soft"
                            : "border-slate-200/80 dark:border-slate-800/80 glass-subtle hover:bg-white/80 dark:hover:bg-slate-800/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-white">
                            {tpl.label}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tpl.category}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {tpl.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Host room appearance
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg glass-subtle border border-slate-200/75 dark:border-slate-700/75">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onChangeField("themeMode", "light")}
                      className={`h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        formData.themeMode === "light"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      <Sun
                        className="h-3.5 w-3.5 text-amber-500"
                        aria-hidden="true"
                      />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onChangeField("themeMode", "dark")}
                      className={`h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        formData.themeMode === "dark"
                          ? "bg-slate-950 text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Collaborator downloads
                  </span>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      onChangeField("allowDownload", !formData.allowDownload)
                    }
                    className={`w-full h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-between gap-2 transition-colors ${
                      formData.allowDownload
                        ? "border-accent bg-accent-soft text-slate-900 dark:text-white"
                        : "border-slate-200/80 dark:border-slate-700/80 glass-subtle text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Allow shared download</span>
                    </span>
                    <span>{formData.allowDownload ? "On" : "Off"}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              {isSubmitting && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>{mode === "create" ? "Create room" : "Join room"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
