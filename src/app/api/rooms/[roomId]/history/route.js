import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { connectDB } from "../../../db/db";
import Room from "../../../model/room.model";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import {
  isValidRoomId,
  sanitizeString,
  VALIDATION_LIMITS,
} from "../../../../../lib/validation";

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
  const room = await Room.findOne({ roomId }).select("roomHistory").lean();
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const list = (Array.isArray(room.roomHistory) ? room.roomHistory : [])
    .map((h) => ({
      id: h.historyId || String(h._id || uuidv4()),
      historyId: h.historyId,
      fileId: h.fileId || "",
      filePath: h.filePath || "",
      code: h.code || "",
      language: h.language || "javascript",
      savedBy: h.savedBy || "",
      savedByName: h.savedByName || "Collaborator",
      savedAt: h.savedAt ? new Date(h.savedAt).toISOString() : new Date().toISOString(),
    }))
    .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))
    .slice(0, 20);

  return NextResponse.json({ snapshots: list });
}

export async function POST(request, context) {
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
  if (room.status !== "active") {
    return NextResponse.json(
      { error: "Room is not active." },
      { status: 403 }
    );
  }

  const historyId = uuidv4();
  const entry = {
    historyId,
    fileId: typeof body?.fileId === "string" ? body.fileId : "",
    filePath: typeof body?.filePath === "string" ? body.filePath : "",
    code:
      typeof body?.code === "string"
        ? body.code.slice(0, VALIDATION_LIMITS.codeMaxLength)
        : "",
    language: typeof body?.language === "string" ? body.language : "javascript",
    savedBy: authUser.id,
    savedByName: sanitizeString(
      authUser.displayName || authUser.email?.split("@")[0],
      VALIDATION_LIMITS.displayNameMaxLength,
      "Collaborator"
    ),
    savedAt: new Date(),
  };

  room.roomHistory.push(entry);
  if (room.roomHistory.length > 50) {
    room.roomHistory = room.roomHistory.slice(-50);
  }
  await room.save();

  return NextResponse.json(
    {
      snapshot: {
        id: historyId,
        ...entry,
        savedAt: entry.savedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
