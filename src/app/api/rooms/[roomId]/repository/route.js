import { NextResponse } from "next/server";
import { connectDB } from "../../../db/db";
import Room from "../../../model/room.model";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import { isValidRoomId } from "../../../../../lib/validation";

export async function GET(request, context) {
  const user = await getAuthenticatedUser(request); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { roomId } = await context.params; if (!isValidRoomId(roomId)) return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  await connectDB(); const room = await Room.findOne({ roomId }).select("ownerId repository").lean();
  if (!room) return NextResponse.json({ error: "Room not found." }, { status: 404 });
  return NextResponse.json({ repository: room.repository?.repositoryId ? room.repository : null });
}
