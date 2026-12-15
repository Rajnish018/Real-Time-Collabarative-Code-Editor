import { NextResponse } from "next/server";
import { verifyFirebaseBearer } from "../../../../../lib/executionAuth";
import {
  getExecutionSession,
  stopExecutionSession,
  syncExecutionSessionFiles,
} from "../../../../../lib/executionOrchestrator";

export const runtime = "nodejs";

export async function PATCH(request, context) {
  const user = await verifyFirebaseBearer(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await context.params;
  const session = getExecutionSession(sessionId);
  if (!session || session.ownerUid !== user.sub) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const res = await syncExecutionSessionFiles(sessionId, body?.files || []);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }
  return NextResponse.json(res);
}

export async function DELETE(request, context) {
  const user = await verifyFirebaseBearer(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await context.params;
  const session = getExecutionSession(sessionId);
  if (!session) {
    return NextResponse.json({ ok: true });
  }
  if (session.ownerUid !== user.sub) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await stopExecutionSession(sessionId, "Stopped by user");
  return NextResponse.json({ ok: true });
}
