"use client";

import JSZip from "jszip";

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const clean = String(hex || "").trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(password, saltBytes, iterations = 15000) {
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function hashRoomPassword(password) {
  const clean = String(password || "");
  if (!clean) return "";
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const iterations = 15000;
  const hashHex = await derivePbkdf2Hex(clean, saltBytes, iterations);
  return `pbkdf2$${iterations}$${bytesToHex(saltBytes)}$${hashHex}`;
}

export async function verifyRoomPassword(password, storedHash) {
  const clean = String(password || "");
  const stored = String(storedHash || "");
  if (!clean || !stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") {
    return false;
  }
  const iterations = parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 200000) {
    return false;
  }
  const saltBytes = hexToBytes(parts[2]);
  const derivedHex = await derivePbkdf2Hex(clean, saltBytes, iterations);
  return constantTimeEqual(derivedHex, parts[3]);
}

export function getRoomAccessSessionKey(roomId, uid) {
  return `codecollab_room_verified_${roomId}_${uid}`;
}

export function markRoomAccessVerified(roomId, uid, passwordHash) {
  if (!roomId || !uid || !passwordHash) return;
  try {
    sessionStorage.setItem(
      getRoomAccessSessionKey(roomId, uid),
      String(passwordHash).slice(0, 64)
    );
  } catch {
    // ignore storage errors
  }
}

export function isRoomAccessVerified(roomId, uid, passwordHash) {
  if (!passwordHash) return true;
  if (!roomId || !uid) return false;
  try {
    const saved = sessionStorage.getItem(getRoomAccessSessionKey(roomId, uid));
    return Boolean(saved && saved === String(passwordHash).slice(0, 64));
  } catch {
    return false;
  }
}

export function canUserDownloadWorkspace({ isHost, allowDownload }) {
  return Boolean(isHost || allowDownload);
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSingleFile(filePath, content) {
  const cleanName = (filePath || "file.txt").split("/").pop() || "file.txt";
  const blob = new Blob([content ?? ""], { type: "text/plain;charset=utf-8" });
  triggerBlobDownload(blob, cleanName);
}

export async function downloadProjectArchive(roomName, files) {
  const zip = new JSZip();
  const safeBase =
    (roomName || "codecollab-project")
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "codecollab-project";

  const fileEntries = (files || []).filter((f) => f.kind === "file");
  if (fileEntries.length === 0) {
    throw new Error("No files available to download in this project.");
  }

  for (const entry of fileEntries) {
    const cleanPath = String(entry.path || "").replace(/^\/+/, "");
    if (!cleanPath || cleanPath.includes("..")) continue;
    zip.file(cleanPath, entry.content ?? "");
  }

  const blob = await zip.generateAsync({ type: "blob" });
  triggerBlobDownload(blob, `${safeBase}.zip`);
}
