"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, GitFork, LoaderCircle, Search, X } from "lucide-react";

const initialProgress = { stage: "", progress: 0, filesDownloaded: 0, totalFiles: 0 };

export default function GitHubImportModal({ open, onClose, onImported, themeMode = "dark", themePalette = "blue" }) {
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [roomName, setRoomName] = useState("");
  const [password, setPassword] = useState("");
  const [connected, setConnected] = useState(false);
  const [repositories, setRepositories] = useState([]);
  const [query, setQuery] = useState("");
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(initialProgress);

  const loadRepositories = async (search = "") => {
    setLoadingRepos(true);
    try {
      const res = await fetch(`/api/github/repositories${search ? `?q=${encodeURIComponent(search)}` : ""}`, { credentials: "include", cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load GitHub repositories.");
      setConnected(Boolean(data.connected)); setRepositories(data.repositories || []);
    } catch (err) { setError(err.message); } finally { setLoadingRepos(false); }
  };

  useEffect(() => { if (open) { setError(""); loadRepositories(); } }, [open]);
  useEffect(() => { if (!open || !connected) return undefined; const timer = setTimeout(() => loadRepositories(query), 250); return () => clearTimeout(timer); }, [query, open, connected]);
  if (!open) return null;

  const chooseRepository = async (repo) => {
    setRepositoryUrl(repo.repositoryUrl); setRoomName(repo.repositoryName); setBranch(repo.defaultBranch || ""); setError("");
    try {
      const url = new URL(repo.repositoryUrl); const [, owner, name] = url.pathname.split("/");
      const res = await fetch(`/api/github/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/branches`, { credentials: "include" });
      const data = await res.json();
      if (res.ok && data.branches?.length) setBranch(data.branches[0].name || repo.defaultBranch);
    } catch { /* The default branch remains valid. */ }
  };

  const submit = async (event) => {
    event.preventDefault(); setError("");
    if (!connected) { setError("Connect GitHub before importing a repository."); return; }
    if (!repositoryUrl || !password) { setError("Repository URL and room password are required."); return; }
    setImporting(true); setProgress({ stage: "Validating repository", progress: 5, filesDownloaded: 0, totalFiles: 0 });
    try {
      const res = await fetch("/api/github/import", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ repositoryUrl, branch, roomName, password, themeMode, themePalette }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed.");
      setProgress({ stage: "Joining collaboration room", progress: 100, filesDownloaded: data.filesImported, totalFiles: data.filesImported + data.filesSkipped });
      onImported(data);
    } catch (err) { setError(err.message); setImporting(false); }
  };

  return <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" onMouseDown={() => !importing && onClose()}>
    <div className="glass-panel w-full max-w-3xl overflow-hidden rounded-xl border" onMouseDown={(event) => event.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-slate-200/75 px-6 py-4 dark:border-slate-800/75">
        <div><h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white"><GitFork className="h-5 w-5" /> Import from GitHub</h2><p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Connect GitHub, select a repository, and create a collaborative workspace.</p></div>
        <button type="button" onClick={onClose} disabled={importing} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"><X className="h-4 w-4" /></button>
      </div>
      <form onSubmit={submit} className="grid max-h-[78dvh] grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">GitHub repository URL<input value={repositoryUrl} onChange={(e) => setRepositoryUrl(e.target.value)} disabled={importing || !connected} placeholder={connected ? "https://github.com/owner/repository" : "Connect GitHub first"} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Branch or ref<input value={branch} onChange={(e) => setBranch(e.target.value)} disabled={importing} placeholder="Default branch" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-accent dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Room name<input value={roomName} onChange={(e) => setRoomName(e.target.value)} disabled={importing} placeholder="Repository name" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-accent dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          </div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">New room password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={importing} minLength="4" maxLength="64" placeholder="At least 4 characters" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-accent dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          {importing && <div className="rounded-lg border border-accent/30 bg-accent-soft p-3 text-sm text-slate-700 dark:text-slate-200"><div className="flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin text-accent" />{progress.stage}</div><div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-700"><div className="h-full bg-accent transition-all" style={{ width: `${progress.progress}%` }} /></div></div>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
          <div className="flex justify-end gap-3 pt-1"><button type="button" onClick={onClose} disabled={importing} className="h-10 rounded-lg border border-slate-300 px-4 text-sm dark:border-slate-700">Cancel</button>{connected ? <button type="submit" disabled={importing} className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white disabled:opacity-50">{importing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Import repository</button> : <button type="button" onClick={() => { window.location.href = "/api/github/connect"; }} className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white"><GitFork className="h-4 w-4" />Connect GitHub</button>}</div>
        </div>
        <aside className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800/80">
          <div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-slate-900 dark:text-white">Your repositories</span>{connected ? <button type="button" onClick={() => fetch("/api/github/repositories", { method: "DELETE", credentials: "include" }).then(() => loadRepositories())} className="text-xs text-slate-500 hover:text-red-500">Disconnect</button> : <button type="button" onClick={() => { window.location.href = "/api/github/connect"; }} className="inline-flex items-center gap-1 text-xs font-medium text-accent"><GitFork className="h-3.5 w-3.5" />Connect GitHub</button>}</div>
          {connected && <div className="relative mb-3"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search repositories" className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2 text-xs dark:border-slate-700 dark:bg-slate-900" /></div>}
          <div className="max-h-72 space-y-1 overflow-y-auto workspace-scroll">{loadingRepos ? <p className="p-2 text-xs text-slate-500">Loading repositories…</p> : connected ? repositories.map((repo) => <button key={repo.repositoryId} type="button" onClick={() => chooseRepository(repo)} className="w-full rounded-lg p-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"><div className="truncate text-xs font-medium text-slate-900 dark:text-white">{repo.repositoryOwner}/{repo.repositoryName}</div><div className="mt-0.5 flex gap-2 text-[11px] text-slate-500"><span>{repo.visibility}</span><span>{repo.defaultBranch}</span></div></button>) : <p className="p-2 text-xs leading-5 text-slate-500">GitHub connection is required before importing a repository.</p>}</div>
        </aside>
      </form>
    </div>
  </div>;
}
