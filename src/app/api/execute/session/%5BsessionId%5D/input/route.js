import { NextResponse } from "next/server";
import { verifyFirebaseBearer } from "../../../../../../lib/executionAuth";
import {
  getExecutionSession,
  sendExecutionInput,
} from "../../../../../../lib/executionOrchestrator";

export const runtime = "nodejs";

export async function POST(request, context) {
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

  const res = sendExecutionInput(
    sessionId,
    typeof body?.data === "string" ? body.data : "",
    Boolean(body?.closeStdin)
  );
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }
  return NextResponse.json(res);
}
