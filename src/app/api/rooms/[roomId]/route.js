import { NextResponse } from "next/server";
import { connectDB } from "../../db/db";
import Room from "../../model/room.model";
import { getAuthenticatedUser } from "../../../../lib/serverAuth";
import { isValidRoomId, sanitizeString, VALIDATION_LIMITS } from "../../../../lib/validation";
import { hashSecretServer } from "../../../../lib/serverRoomPassword";

const MEMBER_ACTIVE_WINDOW_MS = 2 * 60 * 1000;

export async function GET(request, context) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  }

  await connectDB();
  const room = await Room.findOne({ roomId }).lean();
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const cutoff = Date.now() - MEMBER_ACTIVE_WINDOW_MS;
  const activeMembers = (Array.isArray(room.members) ? room.members : []).filter(
    (m) => {
      const ts = m.lastActiveAt ? new Date(m.lastActiveAt).getTime() : 0;
      return ts >= cutoff;
    }
  );

  return NextResponse.json({
    room: {
      roomId: room.roomId,
      name: room.name || "Collaborative Workspace",
      ownerId: room.ownerId,
      ownerName: room.ownerName || "Host",
      code: room.code || "",
      language: room.language || "javascript",
      template: room.template || "react",
      status: room.status || "active",
      themeMode: room.themeMode || "dark",
      themePalette: room.themePalette || "blue",
      hasPassword: Boolean(room.passwordHash),
      passwordHash: room.passwordHash || "",
      allowDownload: Boolean(room.allowDownload),
      updatedAt: room.updatedAt
        ? new Date(room.updatedAt).toISOString()
        : new Date().toISOString(),
    },
    files: Array.isArray(room.files) ? room.files : [],
    members: activeMembers,
  });
}

export async function PATCH(request, context) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  await connectDB();
  const room = await Room.findOne({ roomId });
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.ownerId !== authUser.id) {
    return NextResponse.json(
      { error: "Only the room host can update room settings." },
      { status: 403 }
    );
  }

  if (room.status === "disabled" || room.status === "archived") {
    return NextResponse.json(
      { error: "Closed rooms cannot be modified." },
      { status: 409 }
    );
  }

  if (
    typeof body?.status === "string" &&
    VALIDATION_LIMITS.allowedStatuses.includes(body.status)
  ) {
    room.status = body.status;
    if (body.status === "disabled") {
      room.disabledAt = new Date();
    }
  }

  if (
    typeof body?.themeMode === "string" &&
    VALIDATION_LIMITS.allowedThemes.includes(body.themeMode)
  ) {
    room.themeMode = body.themeMode;
  }

  if (
    typeof body?.themePalette === "string" &&
    VALIDATION_LIMITS.allowedPalettes.includes(body.themePalette)
  ) {
    room.themePalette = body.themePalette;
  }

  if (typeof body?.allowDownload === "boolean") {
    room.allowDownload = body.allowDownload;
  }

  if (typeof body?.name === "string" && body.name.trim()) {
    room.name = sanitizeString(
      body.name,
      VALIDATION_LIMITS.roomNameMaxLength,
      room.name
    );
  }

  if (typeof body?.password === "string" && body.password.trim()) {
    const cleanPwd = body.password.trim();
    if (
      cleanPwd.length < VALIDATION_LIMITS.passwordMinLength ||
      cleanPwd.length > VALIDATION_LIMITS.passwordMaxLength
    ) {
      return NextResponse.json(
        {
          error: `Room password must be ${VALIDATION_LIMITS.passwordMinLength}–${VALIDATION_LIMITS.passwordMaxLength} characters.`,
        },
        { status: 400 }
      );
    }
    room.passwordHash = hashSecretServer(cleanPwd);
  } else if (typeof body?.passwordHash === "string" && body.passwordHash) {
    room.passwordHash = body.passwordHash.slice(
      0,
      VALIDATION_LIMITS.passwordHashMaxLength
    );
  }

  await room.save();

  return NextResponse.json({
    room: {
      roomId: room.roomId,
      name: room.name,
      ownerId: room.ownerId,
      ownerName: room.ownerName,
      status: room.status,
      themeMode: room.themeMode,
      themePalette: room.themePalette,
      hasPassword: Boolean(room.passwordHash),
      passwordHash: room.passwordHash || "",
      allowDownload: Boolean(room.allowDownload),
      updatedAt: room.updatedAt
        ? new Date(room.updatedAt).toISOString()
        : new Date().toISOString(),
    },
  });
}

export async function DELETE(request, context) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  if (!isValidRoomId(roomId)) {
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  }

  await connectDB();
  await User.updateOne(
    { _id: authUser.id },
    { $pull: { joinedRooms: roomId } }
  ).catch(() => {});

  return NextResponse.json({ ok: true });
}
