import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { connectDB } from "../db/db";
import Room from "../model/room.model";
import User from "../model/user.model";
import { getAuthenticatedUser } from "../../../lib/serverAuth";
import {
  isValidRoomId,
  sanitizeString,
  VALIDATION_LIMITS,
} from "../../../lib/validation";
import {
  inferLanguageFromPath,
  PROJECT_TEMPLATES,
} from "../../../lib/projectTemplates";
import { hashSecretServer } from "../../../lib/serverRoomPassword";

function formatRoomSummary(room, uid, { includeFiles = false, includeHistory = false } = {}) {
  const isHost = room.ownerId === uid;
  const allEntries = Array.isArray(room.files) ? room.files : [];
  const fileEntries = allEntries
    .filter((f) => f.kind === "file")
    .sort((a, b) => (a.path || "").localeCompare(b.path || ""));

  const out = {
    id: room.roomId,
    roomId: room.roomId,
    name: room.name || `Room ${room.roomId.slice(0, 8)}`,
    ownerId: room.ownerId,
    ownerName: room.ownerName || "Host",
    role: isHost ? "Host" : "Member",
    isHost,
    status: room.status || "active",
    language: room.language || "javascript",
    template: room.template || "react",
    themeMode: room.themeMode || "dark",
    themePalette: room.themePalette || "blue",
    hasPassword: Boolean(room.passwordHash),
    passwordHash: room.passwordHash || "",
    allowDownload: Boolean(room.allowDownload),
    host: isHost ? room.ownerName || "You" : room.ownerName || "Unknown",
    updatedAt: room.updatedAt
      ? new Date(room.updatedAt).toISOString()
      : new Date().toISOString(),
    createdAt: room.createdAt
      ? new Date(room.createdAt).toISOString()
      : new Date().toISOString(),
    folderCount: allEntries.filter((f) => f.kind === "folder").length,
  };

  if (includeFiles) {
    out.files = fileEntries;
  }
  if (includeHistory) {
    out.history = (Array.isArray(room.roomHistory) ? room.roomHistory : [])
      .slice(-5)
      .reverse();
  }
  return out;
}

export async function GET(request) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const includeFiles = searchParams.get("includeFiles") === "1";
  const includeHistory = searchParams.get("includeHistory") === "1";

  await connectDB();
  const dbUser = await User.findById(authUser.id).select("joinedRooms").lean();
  const joinedIds = Array.isArray(dbUser?.joinedRooms)
    ? dbUser.joinedRooms.filter((id) => isValidRoomId(id))
    : [];

  const queryFilter = {
    status: { $ne: "archived" },
    $or: [
      { ownerId: authUser.id },
      ...(joinedIds.length > 0 ? [{ roomId: { $in: joinedIds } }] : []),
    ],
  };

  const rooms = await Room.find(queryFilter)
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean();

  return NextResponse.json({
    rooms: rooms.map((r) =>
      formatRoomSummary(r, authUser.id, { includeFiles, includeHistory })
    ),
  });
}

export async function POST(request) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const roomName = sanitizeString(
    body?.name ?? body?.roomName,
    VALIDATION_LIMITS.roomNameMaxLength,
    "Collaborative Project"
  );
  const rawPassword = String(body?.password ?? body?.roomPassword ?? "").trim();
  const preHashedPassword = String(body?.passwordHash || "").trim();

  if (!rawPassword && !preHashedPassword) {
    return NextResponse.json(
      { error: "Room password is required." },
      { status: 400 }
    );
  }
  if (
    rawPassword &&
    (rawPassword.length < VALIDATION_LIMITS.passwordMinLength ||
      rawPassword.length > VALIDATION_LIMITS.passwordMaxLength)
  ) {
    return NextResponse.json(
      {
        error: `Password must be between ${VALIDATION_LIMITS.passwordMinLength} and ${VALIDATION_LIMITS.passwordMaxLength} characters.`,
      },
      { status: 400 }
    );
  }

  const template = VALIDATION_LIMITS.allowedTemplates.includes(body?.template)
    ? body.template
    : "react";
  const themeMode = VALIDATION_LIMITS.allowedThemes.includes(body?.themeMode)
    ? body.themeMode
    : "dark";
  const themePalette = VALIDATION_LIMITS.allowedPalettes.includes(
    body?.themePalette
  )
    ? body.themePalette
    : "blue";

  const templateConfig = PROJECT_TEMPLATES[template];
  const entryFile = templateConfig.entries.find(
    (e) => e.path === templateConfig.defaultOpenPath
  );

  const newRoomId =
    body?.roomId && isValidRoomId(body.roomId) ? body.roomId : uuidv4();
  const passwordHash = rawPassword
    ? hashSecretServer(rawPassword)
    : preHashedPassword;

  const now = new Date();
  const files = templateConfig.entries.map((entry) => ({
    fileId: uuidv4(),
    path: entry.path,
    kind: entry.kind,
    content: (entry.content || "").slice(0, VALIDATION_LIMITS.codeMaxLength),
    language:
      entry.kind === "folder"
        ? "javascript"
        : inferLanguageFromPath(entry.path),
    createdBy: authUser.id,
    lastEditedBy: authUser.id,
    createdAt: now,
    updatedAt: now,
  }));

  const ownerName = sanitizeString(
    authUser.displayName || authUser.email?.split("@")[0],
    VALIDATION_LIMITS.displayNameMaxLength,
    "Host"
  );

  await connectDB();
  const created = await Room.create({
    roomId: newRoomId,
    name: roomName,
    ownerId: authUser.id,
    ownerName,
    code: (entryFile?.content || "").slice(0, VALIDATION_LIMITS.codeMaxLength),
    language: templateConfig.defaultLanguage,
    template,
    status: "active",
    themeMode,
    themePalette,
    passwordHash,
    allowDownload: Boolean(body?.allowDownload),
    files,
    members: [],
    roomHistory: [],
  });

  return NextResponse.json(
    {
      room: formatRoomSummary(created.toObject(), authUser.id, {
        includeFiles: true,
      }),
    },
    { status: 201 }
  );
}
