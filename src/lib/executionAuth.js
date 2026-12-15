import crypto from "crypto";
import { getAuthenticatedUser } from "./serverAuth";

const EPHEMERAL_SECRET =
  process.env.CODECOLLAB_SESSION_SECRET ||
  crypto.randomBytes(32).toString("hex");

function getSessionSecret() {
  const globalKey = "__ccExecSessionSecret";
  if (!globalThis[globalKey]) {
    globalThis[globalKey] = EPHEMERAL_SECRET;
  }
  return globalThis[globalKey];
}

export async function verifyExecutionAuth(request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return null;
  return {
    ...user,
    sub: user.id,
  };
}

// Preserved export name for compatibility with execution session routes
export const verifyFirebaseBearer = verifyExecutionAuth;

export function signSessionCapability(sessionId, ownerUid) {
  const payload = `${sessionId}.${ownerUid}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${sessionId}.${sig}`;
}

export function verifySessionCapability(tokenOrId, expectedSession) {
  if (typeof tokenOrId !== "string" || !expectedSession) return false;
  const dotIdx = tokenOrId.indexOf(".");
  if (dotIdx <= 0) return false;
  const sid = tokenOrId.slice(0, dotIdx);
  const sig = tokenOrId.slice(dotIdx + 1);
  if (sid !== expectedSession.id || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${expectedSession.id}.${expectedSession.ownerUid}`)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractSessionIdFromCapability(capabilityToken) {
  if (typeof capabilityToken !== "string") return "";
  const dotIdx = capabilityToken.indexOf(".");
  return dotIdx > 0 ? capabilityToken.slice(0, dotIdx) : capabilityToken;
}
