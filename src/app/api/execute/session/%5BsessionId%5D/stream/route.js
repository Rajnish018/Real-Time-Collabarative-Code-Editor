import { NextResponse } from "next/server";
import {
  extractSessionIdFromCapability,
  verifySessionCapability,
} from "../../../../../../lib/executionAuth";
import {
  getExecutionSession,
  subscribeSessionEvents,
} from "../../../../../../lib/executionOrchestrator";

export const runtime = "nodejs";

export async function GET(request, context) {
  const { sessionId: tokenOrId } = await context.params;
  const reqUrl = new URL(request.url);
  const cap = reqUrl.searchParams.get("cap") || tokenOrId;
  const sessionId = extractSessionIdFromCapability(cap);
  const session = getExecutionSession(sessionId);

  if (!session || !verifySessionCapability(cap, session)) {
    return NextResponse.json({ error: "Unauthorized or expired session." }, { status: 401 });
  }

  const afterSeq = Number(reqUrl.searchParams.get("after") || 0) || 0;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (evt) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(evt)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      for (const evt of session.events) {
        if (evt.seq > afterSeq) {
          send(evt);
        }
      }

      const unsubscribe = subscribeSessionEvents(session, (evt) => {
        send(evt);
        if (evt.type === "closed") {
          closed = true;
          unsubscribe();
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      });

      const keepAlive = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          closed = true;
        }
      }, 15000);

      request.signal?.addEventListener("abort", () => {
        closed = true;
        clearInterval(keepAlive);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
