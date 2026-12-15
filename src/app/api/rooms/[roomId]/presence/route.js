import { NextResponse } from "next/server";
import { connectDB } from "../../../db/db";
import Room from "../../../model/room.model";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import {
  isValidFilePath,
  isValidRoomId,
  sanitizeString,
  VALIDATION_LIMITS,
} from "../../../../../lib/validation";
import { getCollaboratorColor } from "../../../../../lib/projectTemplates";

export async function POST(request, context) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  await connectDB();
  const room = await Room.findOne({ roomId });
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.status === "disabled" || room.status === "archived") {
    return NextResponse.json({ error: "Room closed." }, { status: 403 });
  }

  const now = new Date();
  const clampInt = (n, max) =>
    Math.max(1, Math.min(max, Math.floor(Number(n) || 1)));

  const displayName = sanitizeString(
    authUser.displayName || authUser.email?.split("@")[0],
    VALIDATION_LIMITS.displayNameMaxLength,
    "Collaborator"
  );
  const photoURL = sanitizeString(
    authUser.photoURL,
    VALIDATION_LIMITS.photoURLMaxLength,
    ""
  );

  const existingIdx = room.members.findIndex((m) => m.uid === authUser.id);
  const existing = existingIdx >= 0 ? room.members[existingIdx] : null;

  const activeFileId =
    typeof body?.activeFileId === "string" && isValidRoomId(body.activeFileId)
      ? body.activeFileId
      : existing?.activeFileId || null;

  const activeFilePath =
    typeof body?.activeFilePath === "string" && isValidFilePath(body.activeFilePath)
      ? body.activeFilePath
      : existing?.activeFilePath || null;

  const memberPayload = {
    uid: authUser.id,
    name: displayName,
    photoURL,
    color: getCollaboratorColor(authUser.id),
    isHost: room.ownerId === authUser.id,
    activeFileId,
    activeFilePath,
    cursorLine: clampInt(
      body?.cursorLine ?? existing?.cursorLine,
      VALIDATION_LIMITS.cursorLineMax
    ),
    cursorColumn: clampInt(
      body?.cursorColumn ?? existing?.cursorColumn,
      VALIDATION_LIMITS.cursorColumnMax
    ),
    selectionStartLine: clampInt(
      body?.selectionStartLine ?? existing?.selectionStartLine,
      VALIDATION_LIMITS.cursorLineMax
    ),
    selectionStartColumn: clampInt(
      body?.selectionStartColumn ?? existing?.selectionStartColumn,
      VALIDATION_LIMITS.cursorColumnMax
    ),
    selectionEndLine: clampInt(
      body?.selectionEndLine ?? existing?.selectionEndLine,
      VALIDATION_LIMITS.cursorLineMax
    ),
    selectionEndColumn: clampInt(
      body?.selectionEndColumn ?? existing?.selectionEndColumn,
      VALIDATION_LIMITS.cursorColumnMax
    ),
    joinedAt: existing?.joinedAt || now,
    lastActiveAt: now,
  };

  if (existingIdx >= 0) {
    room.members[existingIdx] = memberPayload;
  } else {
    room.members.push(memberPayload);
  }

  await room.save();

  return NextResponse.json({
    ok: true,
    members: room.members,
  });
}

export async function DELETE(request, context) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ ok: true });
  }

  const { roomId } = await context.params;
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ ok: true });
  }

  await connectDB();
  await Room.updateOne(
    { roomId },
    { $pull: { members: { uid: authUser.id } } }
  ).catch(() => {});

  return NextResponse.json({ ok: true });
}
