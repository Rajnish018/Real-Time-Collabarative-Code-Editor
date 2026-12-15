import { NextResponse } from "next/server";
import {
  extractSessionIdFromCapability,
  verifySessionCapability,
} from "../../../../../lib/executionAuth";
import { getExecutionSession } from "../../../../../lib/executionOrchestrator";

export const runtime = "nodejs";

const BRIDGE_SCRIPT = `<script>(function(){if(window.__ccBridgeMounted)return;window.__ccBridgeMounted=true;var emit=function(level,args){try{var text=Array.prototype.slice.call(args).map(function(a){if(typeof a==='string')return a;try{return JSON.stringify(a);}catch(_){return String(a);}}).join(' ');window.parent.postMessage({source:'cc-live-preview',type:'console',level:level,message:text},'*');}catch(_){}};['log','info','warn','error'].forEach(function(lvl){var orig=console[lvl];console[lvl]=function(){emit(lvl,arguments);return orig.apply(console,arguments);};});window.addEventListener('error',function(e){window.parent.postMessage({source:'cc-live-preview',type:'runtime-error',message:e.message||'Runtime error',line:e.lineno||null,filePath:e.filename||''},'*');});window.addEventListener('unhandledrejection',function(e){window.parent.postMessage({source:'cc-live-preview',type:'runtime-error',message:String(e.reason||'Unhandled promise rejection')},'*');});})();</script>`;

function injectBridgeIfFrameworkHtml(html, runtime) {
  if (runtime === "html") {
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head([^>]*)>/i, `<head$1>${BRIDGE_SCRIPT}`);
    }
    return `${BRIDGE_SCRIPT}${html}`;
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${BRIDGE_SCRIPT}`);
  }
  return `${BRIDGE_SCRIPT}${html}`;
}

async function proxyRequest(request, context) {
  const { sessionId: cap, path: pathSegments = [] } = await context.params;
  const sessionId = extractSessionIdFromCapability(cap);
  const session = getExecutionSession(sessionId);

  if (!session || !verifySessionCapability(cap, session)) {
    return new NextResponse("Preview session expired or unauthorized.", {
      status: 403,
      headers: { "Content-Type": "text/plain" },
    });
  }

  if (!session.port || session.status === "stopped") {
    return new NextResponse("Preview server is not running.", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const reqUrl = new URL(request.url);
  const subPath = Array.isArray(pathSegments) ? pathSegments.join("/") : "";

  let targetPath;
  if (session.runtime === "react-vite" || session.runtime === "nextjs") {
    const base = `/api/preview/${encodeURIComponent(session.capability)}`;
    targetPath = subPath ? `${base}/${subPath}` : `${base}/`;
  } else {
    targetPath = subPath ? `/${subPath}` : "/";
  }

  const upstreamUrl = `http://127.0.0.1:${session.port}${targetPath}${reqUrl.search}`;

  const forwardHeaders = new Headers();
  for (const [k, v] of request.headers.entries()) {
    const lower = k.toLowerCase();
    if (
      lower === "host" ||
      lower === "connection" ||
      lower === "content-length" ||
      lower === "accept-encoding"
    ) {
      continue;
    }
    forwardHeaders.set(k, v);
  }

  const init = {
    method: request.method,
    headers: forwardHeaders,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, init);
    const respHeaders = new Headers(upstreamRes.headers);
    respHeaders.delete("content-encoding");
    respHeaders.delete("content-length");
    respHeaders.set("Cache-Control", "no-store");
    respHeaders.set("Access-Control-Allow-Origin", "*");

    const contentType = respHeaders.get("content-type") || "";
    if (contentType.includes("text/event-stream")) {
      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        headers: respHeaders,
      });
    }

    if (contentType.includes("text/html")) {
      const rawHtml = await upstreamRes.text();
      const bridgedHtml = injectBridgeIfFrameworkHtml(rawHtml, session.runtime);
      return new Response(bridgedHtml, {
        status: upstreamRes.status,
        headers: respHeaders,
      });
    }

    const buf = await upstreamRes.arrayBuffer();
    return new Response(buf, {
      status: upstreamRes.status,
      headers: respHeaders,
    });
  } catch (err) {
    return new NextResponse(
      `Upstream preview server unreachable: ${err?.message || "connect error"}`,
      { status: 502, headers: { "Content-Type": "text/plain" } }
    );
  }
}

export async function GET(request, context) {
  return proxyRequest(request, context);
}
export async function POST(request, context) {
  return proxyRequest(request, context);
}
export async function PUT(request, context) {
  return proxyRequest(request, context);
}
export async function PATCH(request, context) {
  return proxyRequest(request, context);
}
export async function DELETE(request, context) {
  return proxyRequest(request, context);
}
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "*",
    },
  });
}
