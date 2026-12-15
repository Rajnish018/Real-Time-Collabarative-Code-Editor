import { NextResponse } from "next/server";
import { connectDB } from "../../../db/db";
import Room from "../../../model/room.model";
import User from "../../../model/user.model";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import { isValidRoomId } from "../../../../../lib/validation";
import { verifySecretServer } from "../../../../../lib/serverRoomPassword";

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
  const room = await Room.findOne({ roomId }).lean();
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.status === "disabled" || room.status === "archived") {
    return NextResponse.json(
      { error: "This room has been closed by the host." },
      { status: 403 }
    );
  }

  const isHost = room.ownerId === authUser.id;
  if (room.passwordHash && !isHost && !body?.alreadyVerified) {
    const cleanPwd = String(body?.password || "").trim();
    if (!cleanPwd) {
      return NextResponse.json(
        { error: "Enter the room password set by the host.", passwordRequired: true },
        { status: 401 }
      );
    }
    const ok = await verifySecretServer(cleanPwd, room.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Incorrect room password.", passwordRequired: true },
        { status: 401 }
      );
    }
  }

  if (!isHost) {
    await User.updateOne(
      { _id: authUser.id },
      { $addToSet: { joinedRooms: roomId } }
    );
  }

  return NextResponse.json({
    ok: true,
    room: {
      roomId: room.roomId,
      name: room.name,
      ownerId: room.ownerId,
      ownerName: room.ownerName,
      status: room.status,
      template: room.template,
      language: room.language,
      themeMode: room.themeMode,
      themePalette: room.themePalette,
      passwordHash: room.passwordHash || "",
      hasPassword: Boolean(room.passwordHash),
      allowDownload: Boolean(room.allowDownload),
    },
  });
}
