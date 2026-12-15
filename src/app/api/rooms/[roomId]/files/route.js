import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { connectDB } from "../../../db/db";
import Room from "../../../model/room.model";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import {
  isValidFilePath,
  isValidRoomId,
  VALIDATION_LIMITS,
} from "../../../../../lib/validation";
import {
  inferLanguageFromPath,
  normalizeFilePath,
} from "../../../../../lib/projectTemplates";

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
      { error: "Room is not active for editing." },
      { status: 403 }
    );
  }

  const now = new Date();

  if (body?.action === "initialize") {
    if (room.files.length === 0) {
      const folderId = uuidv4();
      const fileId = uuidv4();
      const initialContent = (
        room.code || `console.log("Workspace initialized");\n`
      ).slice(0, VALIDATION_LIMITS.codeMaxLength);

      room.files.push(
        {
          fileId: folderId,
          path: "src",
          kind: "folder",
          content: "",
          language: "javascript",
          createdBy: authUser.id,
          lastEditedBy: authUser.id,
          createdAt: now,
          updatedAt: now,
        },
        {
          fileId,
          path: "src/index.js",
          kind: "file",
          content: initialContent,
          language: "javascript",
          createdBy: authUser.id,
          lastEditedBy: authUser.id,
          createdAt: now,
          updatedAt: now,
        }
      );
      await room.save();
    }
    return NextResponse.json({ files: room.files });
  }

  const cleanPath = normalizeFilePath(body?.path || "");
  const kind = body?.kind === "folder" ? "folder" : "file";
  if (!isValidFilePath(cleanPath)) {
    return NextResponse.json(
      { error: "Invalid file or folder path." },
      { status: 400 }
    );
  }

  const existingPaths = new Set(room.files.map((f) => normalizeFilePath(f.path)));
  if (existingPaths.has(cleanPath)) {
    return NextResponse.json(
      { error: "An item already exists at that path." },
      { status: 409 }
    );
  }

  const segments = cleanPath.split("/");
  for (let i = 1; i < segments.length; i++) {
    const folderPath = segments.slice(0, i).join("/");
    if (!existingPaths.has(folderPath)) {
      room.files.push({
        fileId: uuidv4(),
        path: folderPath,
        kind: "folder",
        content: "",
        language: "javascript",
        createdBy: authUser.id,
        lastEditedBy: authUser.id,
        createdAt: now,
        updatedAt: now,
      });
      existingPaths.add(folderPath);
    }
  }

  const newFileId = uuidv4();
  const inferredLang =
    kind === "folder" ? "javascript" : inferLanguageFromPath(cleanPath);
  let starterContent =
    typeof body?.content === "string"
      ? body.content.slice(0, VALIDATION_LIMITS.codeMaxLength)
      : "";

  if (!starterContent && kind === "file") {
    if (cleanPath.endsWith(".jsx") || cleanPath.endsWith(".tsx")) {
      starterContent = `export default function Component() {\n  return <div>New component</div>;\n}\n`;
    } else if (cleanPath.endsWith(".py")) {
      starterContent = `def run():\n    print("Hello from ${cleanPath}")\n\n\nif __name__ == "__main__":\n    run()\n`;
    } else if (cleanPath.endsWith(".cpp")) {
      starterContent = `#include <iostream>\n\nint main() {\n  std::cout << "Hello from ${cleanPath}\\n";\n  return 0;\n}\n`;
    } else if (cleanPath.endsWith(".c")) {
      starterContent = `#include <stdio.h>\n\nint main(void) {\n  printf("Hello from ${cleanPath}\\n");\n  return 0;\n}\n`;
    }
  }

  const createdEntry = {
    fileId: newFileId,
    path: cleanPath,
    kind,
    content: starterContent,
    language: inferredLang,
    createdBy: authUser.id,
    lastEditedBy: authUser.id,
    createdAt: now,
    updatedAt: now,
  };
  room.files.push(createdEntry);
  await room.save();

  return NextResponse.json(
    { fileId: newFileId, entry: createdEntry, files: room.files },
    { status: 201 }
  );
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
  if (room.status !== "active") {
    return NextResponse.json(
      { error: "Room is not active for editing." },
      { status: 403 }
    );
  }

  const fileId = body?.fileId;
  const entry = room.files.find((f) => f.fileId === fileId);
  if (!entry) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const now = new Date();

  if (typeof body?.nextPath === "string") {
    const oldPath = normalizeFilePath(entry.path);
    const nextPath = normalizeFilePath(body.nextPath);
    if (!isValidFilePath(nextPath)) {
      return NextResponse.json({ error: "Invalid path name." }, { status: 400 });
    }

    if (entry.kind === "folder") {
      entry.path = nextPath;
      entry.lastEditedBy = authUser.id;
      entry.updatedAt = now;
      const prefix = `${oldPath}/`;
      for (const item of room.files) {
        if (item.fileId === entry.fileId) continue;
        const itemPath = normalizeFilePath(item.path);
        if (itemPath.startsWith(prefix)) {
          const updatedChildPath = `${nextPath}/${itemPath.slice(prefix.length)}`;
          if (isValidFilePath(updatedChildPath)) {
            item.path = updatedChildPath;
            item.lastEditedBy = authUser.id;
            item.updatedAt = now;
          }
        }
      }
    } else {
      entry.path = nextPath;
      entry.language = inferLanguageFromPath(nextPath);
      entry.lastEditedBy = authUser.id;
      entry.updatedAt = now;
    }

    await room.save();
    return NextResponse.json({ files: room.files });
  }

  const nextContent =
    typeof body?.content === "string"
      ? body.content.slice(0, VALIDATION_LIMITS.codeMaxLength)
      : "";
  entry.content = nextContent;
  entry.lastEditedBy = authUser.id;
  entry.updatedAt = now;

  await room.save();
  return NextResponse.json({ ok: true, fileId, updatedAt: now.toISOString() });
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
      { error: "Room is not active for editing." },
      { status: 403 }
    );
  }

  const target = room.files.find((f) => f.fileId === body?.fileId);
  if (!target) {
    return NextResponse.json({ error: "Entry not found." }, { status: 404 });
  }

  const oldPath = normalizeFilePath(target.path);
  const deleteIds = new Set([target.fileId]);
  if (target.kind === "folder") {
    const prefix = `${oldPath}/`;
    for (const item of room.files) {
      if (normalizeFilePath(item.path).startsWith(prefix)) {
        deleteIds.add(item.fileId);
      }
    }
  }

  room.files = room.files.filter((f) => !deleteIds.has(f.fileId));
  await room.save();

  return NextResponse.json({
    deletedIds: Array.from(deleteIds),
    files: room.files,
  });
}
