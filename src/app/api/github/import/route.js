import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { connectDB } from "../../db/db";
import Room from "../../model/room.model";
import GitHubConnection from "../../model/githubConnection.model";
import GitHubImportJob from "../../model/githubImportJob.model";
import { getAuthenticatedUser } from "../../../../lib/serverAuth";
import { inferLanguageFromPath, normalizeFilePath } from "../../../../lib/projectTemplates";
import { hashSecretServer } from "../../../../lib/serverRoomPassword";
import { sanitizeString, VALIDATION_LIMITS, isValidFilePath } from "../../../../lib/validation";
import { decryptGitHubToken, GITHUB_IMPORT_LIMITS, githubFetch, isBinaryBuffer, parseGitHubRepositoryUrl, repositoryMetadata } from "../../../../lib/github";

const updateJob = (jobId, update) => GitHubImportJob.updateOne({ jobId, status: "running" }, { $set: update });

async function tokenFor(userId) {
  const connection = await GitHubConnection.findOne({ userId }).select("+encryptedAccessToken").lean();
  return connection ? decryptGitHubToken(connection.encryptedAccessToken) : undefined;
}

function folderEntries(paths, userId, now) {
  const folders = new Set();
  for (const path of paths) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i += 1) folders.add(parts.slice(0, i).join("/"));
  }
  return [...folders].sort().map((path) => ({ fileId: uuidv4(), path, kind: "folder", content: "", language: "javascript", createdBy: userId, lastEditedBy: userId, createdAt: now, updatedAt: now }));
}

export async function POST(request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  const password = String(body?.password || "").trim();
  if (password.length < VALIDATION_LIMITS.passwordMinLength || password.length > VALIDATION_LIMITS.passwordMaxLength) {
    return NextResponse.json({ error: `Room password must be ${VALIDATION_LIMITS.passwordMinLength}–${VALIDATION_LIMITS.passwordMaxLength} characters.` }, { status: 400 });
  }
  let parsed;
  try { parsed = parseGitHubRepositoryUrl(body?.repositoryUrl); } catch (error) { return NextResponse.json({ error: error.message }, { status: 400 }); }
  const requestedRef = String(body?.branch || "").trim();
  await connectDB();
  const jobId = uuidv4();
  await GitHubImportJob.create({ jobId, ownerId: user.id });
  try {
    const token = await tokenFor(user.id);
    if (!token) {
      throw new Error("Connect GitHub before importing a repository.");
    }
    await updateJob(jobId, { stage: "Fetching repository metadata", progress: 10 });
    const repo = await githubFetch(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`, { token });
    const ref = requestedRef || repo.default_branch;
    await updateJob(jobId, { stage: "Fetching branch information", progress: 20 });
    const branch = await githubFetch(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/branches/${encodeURIComponent(ref)}`, { token });
    const commitSha = branch.commit?.sha;
    if (!commitSha) throw new Error("GitHub did not return a commit for the selected branch.");
    await updateJob(jobId, { stage: "Downloading repository files", progress: 30 });
    const tree = await githubFetch(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`, { token });
    if (tree.truncated) throw new Error("This repository is too large for a safe browser workspace import.");
    const candidates = (tree.tree || []).filter((entry) => entry.type === "blob" && entry.path && !entry.path.startsWith(".git/") && isValidFilePath(normalizeFilePath(entry.path)));
    if (candidates.length > GITHUB_IMPORT_LIMITS.maxFiles) throw new Error(`Repository has ${candidates.length} files; the workspace limit is ${GITHUB_IMPORT_LIMITS.maxFiles}.`);
    await updateJob(jobId, { totalFiles: candidates.length });
    let totalBytes = 0; const imported = []; const skipped = [];
    for (let index = 0; index < candidates.length; index += 1) {
      const entry = candidates[index];
      if (entry.size > GITHUB_IMPORT_LIMITS.maxFileBytes) { skipped.push(entry.path); continue; }
      const blob = await githubFetch(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/blobs/${entry.sha}`, { token });
      const bytes = Buffer.from(String(blob.content || "").replace(/\s/g, ""), "base64");
      if (isBinaryBuffer(bytes) || bytes.length > GITHUB_IMPORT_LIMITS.maxFileBytes || totalBytes + bytes.length > GITHUB_IMPORT_LIMITS.maxTotalBytes) { skipped.push(entry.path); continue; }
      const path = normalizeFilePath(entry.path);
      imported.push({ path, content: bytes.toString("utf8") }); totalBytes += bytes.length;
      await updateJob(jobId, { filesDownloaded: imported.length, progress: 30 + Math.floor(((index + 1) / Math.max(candidates.length, 1)) * 50) });
    }
    await updateJob(jobId, { stage: "Creating collaborative workspace", progress: 82 });
    const now = new Date();
    const roomId = uuidv4();
    const metadata = repositoryMetadata(repo);
    const files = [
      ...folderEntries(imported.map((file) => file.path), user.id, now),
      ...imported.map((file) => ({ fileId: uuidv4(), path: file.path, kind: "file", content: file.content, language: inferLanguageFromPath(file.path), createdBy: user.id, lastEditedBy: user.id, createdAt: now, updatedAt: now })),
    ];
    const firstFile = files.find((file) => file.kind === "file");
    const room = await Room.create({
      roomId, name: sanitizeString(body?.roomName, VALIDATION_LIMITS.roomNameMaxLength, repo.name), ownerId: user.id,
      ownerName: sanitizeString(user.displayName || user.email?.split("@")[0], VALIDATION_LIMITS.displayNameMaxLength, "Host"),
      code: firstFile?.content || "", language: firstFile?.language || "javascript", template: "react", status: "active",
      themeMode: VALIDATION_LIMITS.allowedThemes.includes(body?.themeMode) ? body.themeMode : "dark",
      themePalette: VALIDATION_LIMITS.allowedPalettes.includes(body?.themePalette) ? body.themePalette : "blue",
      passwordHash: hashSecretServer(password), allowDownload: Boolean(body?.allowDownload), files, members: [], roomHistory: [],
      repository: { ...metadata, branch: ref, commitSha, importedAt: now },
    });
    await GitHubImportJob.updateOne({ jobId }, { $set: { status: "completed", stage: "Joining collaboration room", progress: 100, filesDownloaded: imported.length, totalFiles: candidates.length, roomId } });
    return NextResponse.json({ jobId, roomId: room.roomId, filesImported: imported.length, filesSkipped: skipped.length, skippedFiles: skipped.slice(0, 25) }, { status: 201 });
  } catch (error) {
    await GitHubImportJob.updateOne({ jobId }, { $set: { status: "failed", error: error.message || "Import failed." } });
    return NextResponse.json({ jobId, error: error.message || "Could not import this repository." }, { status: error.status === 404 ? 404 : 400 });
  }
}
