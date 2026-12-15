import test from "node:test";
import assert from "node:assert/strict";
import {
  canUserDownloadWorkspace,
  hashRoomPassword,
  verifyRoomPassword,
} from "./roomSecurity.js";

test("hashRoomPassword and verifyRoomPassword validate matching passwords and reject wrong ones", async () => {
  const hash = await hashRoomPassword("secret-room-2026");
  assert.ok(hash.startsWith("pbkdf2$15000$"));
  assert.equal(await verifyRoomPassword("secret-room-2026", hash), true);
  assert.equal(await verifyRoomPassword("wrong-password", hash), false);
  assert.equal(await verifyRoomPassword("", hash), false);
  assert.equal(await verifyRoomPassword("secret-room-2026", "invalid-hash"), false);
});

test("canUserDownloadWorkspace allows host always and gates collaborators on allowDownload", () => {
  assert.equal(canUserDownloadWorkspace({ isHost: true, allowDownload: false }), true);
  assert.equal(canUserDownloadWorkspace({ isHost: true, allowDownload: true }), true);
  assert.equal(canUserDownloadWorkspace({ isHost: false, allowDownload: true }), true);
  assert.equal(canUserDownloadWorkspace({ isHost: false, allowDownload: false }), false);
});
