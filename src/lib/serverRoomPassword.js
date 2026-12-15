import crypto from "crypto";
import bcrypt from "bcryptjs";

export function hashSecretServer(secret) {
  const clean = String(secret || "");
  if (!clean) return "";
  const saltHex = crypto.randomBytes(16).toString("hex");
  const iterations = 15000;
  const hashHex = crypto
    .pbkdf2Sync(clean, Buffer.from(saltHex, "hex"), iterations, 32, "sha256")
    .toString("hex");
  return `pbkdf2$${iterations}$${saltHex}$${hashHex}`;
}

export async function verifySecretServer(secret, storedHash) {
  const clean = String(secret || "");
  const stored = String(storedHash || "");
  if (!clean || !stored) return false;

  if (stored.startsWith("pbkdf2$")) {
    const parts = stored.split("$");
    if (parts.length !== 4) return false;
    const iterations = parseInt(parts[1], 10);
    if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 200000) {
      return false;
    }
    const derivedHex = crypto
      .pbkdf2Sync(clean, Buffer.from(parts[2], "hex"), iterations, 32, "sha256")
      .toString("hex");
    const a = Buffer.from(derivedHex, "utf8");
    const b = Buffer.from(parts[3], "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  return bcrypt.compare(clean, stored);
}
