"use client";

import { auth } from "./firebase";

export const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write",
};

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  idMaxLength: 128,
  filePathPattern: /^[a-zA-Z0-9._\-/]+$/,
  filePathMaxLength: 240,
  colorPattern: /^#[0-9a-fA-F]{6}$/,
  displayNameMaxLength: 100,
  photoURLMaxLength: 500,
  roleMaxLength: 60,
  bioMaxLength: 500,
  emailMaxLength: 254,
  roomNameMaxLength: 120,
  codeMaxLength: 200000,
  cursorLineMax: 1000000,
  cursorColumnMax: 100000,
  allowedLanguages: [
    "javascript",
    "typescript",
    "python",
    "c",
    "cpp",
    "java",
    "html",
    "css",
    "json",
  ],
  allowedFileLanguages: [
    "javascript",
    "typescript",
    "jsx",
    "tsx",
    "python",
    "c",
    "cpp",
    "java",
    "html",
    "css",
    "json",
    "markdown",
  ],
  allowedTemplates: [
    "react",
    "vite-react",
    "nextjs",
    "html",
    "vanilla",
    "nodejs",
    "python",
    "cpp",
    "c",
    "java",
  ],
  allowedStatuses: ["active", "paused", "disabled", "archived"],
  allowedThemes: ["light", "dark"],
  allowedPalettes: ["blue", "emerald", "violet", "amber", "rose", "cyan"],
  passwordMinLength: 4,
  passwordMaxLength: 64,
  passwordHashMaxLength: 200,
};

export function isValidBlueprintId(id) {
  return (
    typeof id === "string" &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.idMaxLength &&
    BLUEPRINT_LIMITS.idPattern.test(id)
  );
}

export function isValidFilePath(filePath) {
  return (
    typeof filePath === "string" &&
    filePath.length >= 1 &&
    filePath.length <= BLUEPRINT_LIMITS.filePathMaxLength &&
    BLUEPRINT_LIMITS.filePathPattern.test(filePath) &&
    !filePath.includes("..") &&
    !filePath.startsWith("/") &&
    !filePath.endsWith("/") &&
    !filePath.includes("//")
  );
}

export function sanitizeString(value, maxLength, fallback = "") {
  const str = typeof value === "string" ? value.trim() : "";
  if (!str) return fallback;
  return str.slice(0, maxLength);
}

export function handleFirestoreError(error, operationType, path) {
  const currentUser = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
