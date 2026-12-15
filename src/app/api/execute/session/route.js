import { NextResponse } from "next/server";
import { verifyFirebaseBearer } from "../../../../lib/executionAuth";
import { createExecutionSession } from "../../../../lib/executionOrchestrator";

export const runtime = "nodejs";

export async function POST(request) {
  const user = await verifyFirebaseBearer(request);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to start an execution session." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  try {
    const session = await createExecutionSession({
      ownerUid: user.sub,
      roomId: typeof body?.roomId === "string" ? body.roomId : "workspace",
      roomTemplate: typeof body?.roomTemplate === "string" ? body.roomTemplate : "",
      activeFile: body?.activeFile || null,
      files: body?.files || [],
      stdin: typeof body?.stdin === "string" ? body.stdin : "",
    });

    return NextResponse.json({
      sessionId: session.id,
      capability: session.capability,
      mode: session.mode,
      runtime: session.runtime,
      framework: session.framework,
      label: session.label,
      entryPath: session.entryPath,
      reasons: session.reasons,
      status: session.status,
      previewUrl: session.previewUrl || `/api/preview/${encodeURIComponent(session.capability)}/`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Could not start execution session." },
      { status: 400 }
    );
  }
}
