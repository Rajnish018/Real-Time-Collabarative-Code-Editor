"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ChevronRight,
  ChevronDown,
  FilePlus,
  FolderPlus,
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  FileText,
  FileType,
  Pencil,
  Trash2,
  Check,
  X,
  Download,
} from "lucide-react";
import { buildFileTree, normalizeFilePath } from "../../lib/projectTemplates";
import { isValidFilePath } from "../../lib/validation";
import CollaboratorAvatar from "./CollaboratorAvatar";

function FileIcon({ path }) {
  const lower = (path || "").toLowerCase();
  if (lower.endsWith(".py")) {
    return <FileCode2 className="h-4 w-4 text-amber-500 dark:text-yellow-400 shrink-0" aria-hidden="true" />;
  }
  if (
    lower.endsWith(".cpp") ||
    lower.endsWith(".cc") ||
    lower.endsWith(".cxx") ||
    lower.endsWith(".hpp") ||
    lower.endsWith(".hh")
  ) {
    return <FileCode2 className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".c") || lower.endsWith(".h")) {
    return <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".jsx") || lower.endsWith(".tsx")) {
    return <FileCode2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".js") || lower.endsWith(".ts")) {
    return <FileCode2 className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".css")) {
    return <FileType className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return <FileCode2 className="h-4 w-4 text-orange-600 dark:text-orange-400 shrink-0" aria-hidden="true" />;
  }
  if (lower.endsWith(".json")) {
    return <FileJson className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />;
}

export default function FileExplorer({
  files,
  activeFileId,
  selectedFolderPath,
  collaboratorsByFile,
  readOnly,
  canDownload = false,
  onSelectFile,
  onSelectFolder,
  onCreateEntry,
  onRenameEntry,
  onDeleteEntry,
  onDownloadFile,
  onInitializeWorkspace,
}) {
  const [expandedFolders, setExpandedFolders] = useState(
    () => new Set(["src", "include", "src/components", "src/utils"])
  );
  const [creatingState, setCreatingState] = useState(null); // { kind: "file" | "folder", parentPath: string, value: string }
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [inlineError, setInlineError] = useState("");

  const createInputRef = useRef(null);
  const renameInputRef = useRef(null);
  const createHandledRef = useRef(false);
  const renameHandledRef = useRef(false);

  const tree = useMemo(() => buildFileTree(files), [files]);

  const creatingKey = creatingState
    ? `${creatingState.kind}:${creatingState.parentPath}`
    : "";

  useEffect(() => {
    if (creatingKey && createInputRef.current) {
      createHandledRef.current = false;
      createInputRef.current.focus();
    }
  }, [creatingKey]);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameHandledRef.current = false;
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const toggleFolder = (folderPath) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
    onSelectFolder?.(folderPath);
  };

  const startCreating = (kind) => {
    if (readOnly) return;
    setInlineError("");
    setRenamingId(null);
    setConfirmDeleteId(null);
    createHandledRef.current = false;
    const parent = selectedFolderPath || "";
    if (parent) {
      setExpandedFolders((prev) => new Set([...prev, parent]));
    }
    setCreatingState({
      kind,
      parentPath: parent,
      value: "",
    });
  };

  const cancelCreate = () => {
    createHandledRef.current = true;
    setCreatingState(null);
    setInlineError("");
  };

  const commitCreate = async (source = "submit") => {
    if (!creatingState || createHandledRef.current) return;
    const rawName = normalizeFilePath(creatingState.value);
    if (!rawName) {
      cancelCreate();
      return;
    }

    const fullPath = creatingState.parentPath
      ? normalizeFilePath(`${creatingState.parentPath}/${rawName}`)
      : rawName;

    if (!isValidFilePath(fullPath)) {
      setInlineError("Use letters, numbers, '.', '_', '-', and '/' only.");
      if (source === "blur") {
        // Keep error visible or discard invalid path cleanly if user clicked away
        cancelCreate();
        setInlineError("Use letters, numbers, '.', '_', '-', and '/' only.");
      }
      return;
    }

    const exists = files.some((f) => normalizeFilePath(f.path) === fullPath);
    if (exists) {
      if (source === "blur") {
        cancelCreate();
        setInlineError("An item with that path already exists.");
      } else {
        setInlineError("An item with that path already exists.");
      }
      return;
    }

    createHandledRef.current = true;
    setInlineError("");
    const kind = creatingState.kind;
    setCreatingState(null);
    if (fullPath.includes("/")) {
      const parts = fullPath.split("/");
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        for (let i = 1; i < parts.length; i++) {
          next.add(parts.slice(0, i).join("/"));
        }
        return next;
      });
    }
    await onCreateEntry?.({ path: fullPath, kind });
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    await commitCreate("submit");
  };

  const startRename = (entry) => {
    if (readOnly || !entry) return;
    setInlineError("");
    setCreatingState(null);
    setConfirmDeleteId(null);
    renameHandledRef.current = false;
    setRenamingId(entry.fileId);
    setRenameValue(entry.path);
  };

  const cancelRename = () => {
    renameHandledRef.current = true;
    setRenamingId(null);
    setInlineError("");
  };

  const commitRename = async (entry, source = "submit") => {
    if (!entry || renameHandledRef.current) return;
    const nextPath = normalizeFilePath(renameValue);
    if (!nextPath || nextPath === entry.path) {
      cancelRename();
      return;
    }
    if (!isValidFilePath(nextPath)) {
      if (source === "blur") {
        cancelRename();
      }
      setInlineError("Invalid path characters.");
      return;
    }
    const collision = files.some(
      (f) => f.fileId !== entry.fileId && normalizeFilePath(f.path) === nextPath
    );
    if (collision) {
      if (source === "blur") {
        cancelRename();
      }
      setInlineError("Target path already exists.");
      return;
    }
    renameHandledRef.current = true;
    setInlineError("");
    setRenamingId(null);
    await onRenameEntry?.(entry, nextPath);
  };

  const submitRename = async (e, entry) => {
    e.preventDefault();
    await commitRename(entry, "submit");
  };

  const renderNodes = (nodes, depth = 0) => {
    return nodes.map((node) => {
      const isFolder = node.kind === "folder";
      const isExpanded = expandedFolders.has(node.path);
      const entry = node.file;
      const isActive = !isFolder && entry?.fileId === activeFileId;
      const isSelectedFolder = isFolder && selectedFolderPath === node.path;
      const isRenaming = entry && renamingId === entry.fileId;
      const isConfirmingDelete = entry && confirmDeleteId === entry.fileId;
      const paddingLeft = 10 + depth * 14;

      return (
        <div key={node.path}>
          {isRenaming ? (
            <form
              onSubmit={(e) => submitRename(e, entry)}
              className="px-2 py-1 flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800/80"
              style={{ paddingLeft }}
            >
              <input
                ref={renameInputRef}
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => commitRename(entry, "blur")}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    cancelRename();
                  }
                }}
                aria-label="Rename path"
                className="flex-1 min-w-0 h-7 px-2 rounded border border-accent bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                aria-label="Confirm rename"
                className="h-6 w-6 rounded text-emerald-600 dark:text-emerald-400 hover:bg-slate-300/70 dark:hover:bg-slate-700 inline-flex items-center justify-center shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                aria-label="Cancel rename"
                onClick={cancelRename}
                className="h-6 w-6 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-300/70 dark:hover:bg-slate-700 inline-flex items-center justify-center shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <div
              className={`group h-8 pr-2 flex items-center justify-between gap-1 text-xs cursor-pointer select-none transition-colors ${
                isActive
                  ? "bg-accent-soft text-slate-900 dark:text-white font-medium"
                  : isSelectedFolder
                  ? "bg-slate-200/70 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white"
              }`}
              style={{ paddingLeft }}
              onClick={() => {
                setConfirmDeleteId(null);
                if (isFolder) {
                  toggleFolder(node.path);
                } else if (entry) {
                  onSelectFile?.(entry);
                }
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {isFolder ? (
                  <>
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    )}
                    {isExpanded ? (
                      <FolderOpen className="h-4 w-4 text-accent-text shrink-0" />
                    ) : (
                      <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    )}
                  </>
                ) : (
                  <>
                    <span className="w-3.5 shrink-0" aria-hidden="true" />
                    <FileIcon path={node.path} />
                  </>
                )}
                <span className="truncate">{node.name}</span>
              </div>

              {!isFolder && entry && collaboratorsByFile?.get(entry.fileId)?.length > 0 && (
                <div className="flex items-center -space-x-1 shrink-0 mr-1">
                  {collaboratorsByFile
                    .get(entry.fileId)
                    .slice(0, 3)
                    .map((member) => (
                      <CollaboratorAvatar
                        key={member.uid}
                        member={member}
                        size="xs"
                      />
                    ))}
                  {collaboratorsByFile.get(entry.fileId).length > 3 && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 pl-1.5 tabular-nums">
                      +{collaboratorsByFile.get(entry.fileId).length - 3}
                    </span>
                  )}
                </div>
              )}

              {!isFolder && entry && (canDownload || !readOnly) && (
                <div
                  className="flex items-center gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!readOnly && isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteEntry?.(entry);
                        }}
                        className="px-1.5 py-0.5 rounded bg-red-600 hover:bg-red-700 text-[11px] font-medium text-white whitespace-nowrap"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 transition-opacity">
                      {canDownload && onDownloadFile && (
                        <button
                          type="button"
                          onClick={() => onDownloadFile(entry)}
                          title={`Download ${node.name}`}
                          aria-label={`Download ${node.name}`}
                          className="h-6 w-6 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      )}
                      {!readOnly && (
                        <>
                          <button
                            type="button"
                            onClick={() => startRename(entry)}
                            title="Rename"
                            aria-label={`Rename ${node.name}`}
                            className="h-6 w-6 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.fileId)}
                            title="Delete"
                            aria-label={`Delete ${node.name}`}
                            className="h-6 w-6 rounded text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {isFolder && isExpanded && (
            <div>
              {creatingState && creatingState.parentPath === node.path && (
                <form
                  onSubmit={submitCreate}
                  className="py-1 pr-2 flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-800/70"
                  style={{ paddingLeft: paddingLeft + 14 }}
                >
                  {creatingState.kind === "folder" ? (
                    <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  ) : (
                    <FileCode2 className="h-4 w-4 text-accent-text shrink-0" />
                  )}
                  <input
                    ref={createInputRef}
                    type="text"
                    value={creatingState.value}
                    onChange={(e) => setCreatingState((p) => (p ? { ...p, value: e.target.value } : p))}
                    onBlur={() => commitCreate("blur")}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        cancelCreate();
                      }
                    }}
                    placeholder={
                      creatingState.kind === "folder" ? "folder-name" : "Component.jsx"
                    }
                    className="flex-1 min-w-0 h-7 px-2 rounded border border-accent bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  />
                </form>
              )}
              {renderNodes(node.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <aside className="flex-1 min-w-0 min-h-0 flex flex-col select-none bg-slate-50/95 dark:bg-slate-900/95">
      {/* Explorer Header */}
      <div className="h-10 px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Explorer
        </span>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => startCreating("file")}
              title={
                selectedFolderPath
                  ? `New file in ${selectedFolderPath}`
                  : "New file in root"
              }
              aria-label="New file"
              className="h-7 w-7 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors"
            >
              <FilePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => startCreating("folder")}
              title={
                selectedFolderPath
                  ? `New folder in ${selectedFolderPath}`
                  : "New folder in root"
              }
              aria-label="New folder"
              className="h-7 w-7 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {selectedFolderPath && !readOnly && (
        <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800/80 bg-slate-100/80 dark:bg-slate-950/50 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="truncate font-mono">/{selectedFolderPath}</span>
          <button
            type="button"
            onClick={() => onSelectFolder?.("")}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 shrink-0"
          >
            Root
          </button>
        </div>
      )}

      {inlineError && (
        <div className="px-3 py-1.5 bg-red-50 dark:bg-red-950/70 border-b border-red-200 dark:border-red-900 text-[11px] text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span className="truncate">{inlineError}</span>
          <button
            type="button"
            onClick={() => setInlineError("")}
            aria-label="Dismiss error"
            className="text-red-500 hover:text-red-800 dark:hover:text-red-200 shrink-0"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {creatingState && creatingState.parentPath === "" && (
          <form
            onSubmit={submitCreate}
            className="px-3 py-1 flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-800/70"
          >
            {creatingState.kind === "folder" ? (
              <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
            ) : (
              <FileCode2 className="h-4 w-4 text-accent-text shrink-0" />
            )}
            <input
              ref={createInputRef}
              type="text"
              value={creatingState.value}
              onChange={(e) => setCreatingState((p) => (p ? { ...p, value: e.target.value } : p))}
              onBlur={() => commitCreate("blur")}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  cancelCreate();
                }
              }}
              placeholder={
                creatingState.kind === "folder" ? "src/components" : "src/index.js"
              }
              className="flex-1 min-w-0 h-7 px-2 rounded border border-accent bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </form>
        )}

        {tree.length === 0 ? (
          <div className="p-4 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No files in this workspace yet.
            </p>
            {!readOnly && onInitializeWorkspace && (
              <button
                type="button"
                onClick={onInitializeWorkspace}
                className="h-8 px-3 rounded-md bg-accent hover:bg-accent-hover text-xs font-medium text-white whitespace-nowrap"
              >
                Initialize project files
              </button>
            )}
          </div>
        ) : (
          renderNodes(tree, 0)
        )}
      </div>
    </aside>
  );
}
