/**
 * Phase 0 TDD Security Rules Test Specification (Firestore Rules Unit Testing).
 * Covers the Dirty Dozen adversarial payloads against firestore.rules including RoomFile & presence.
 */
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import fs from "fs";

const PROJECT_ID = "codecollab-security-test";

async function runSecurityTests() {
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync("firestore.rules", "utf8"),
    },
  });

  const ownerCtx = testEnv.authenticatedContext("owner-uid", {
    email: "owner@example.com",
    email_verified: true,
  });
  const memberCtx = testEnv.authenticatedContext("member-uid", {
    email: "member@example.com",
    email_verified: true,
  });
  const attackerCtx = testEnv.authenticatedContext("attacker-uid", {
    email: "attacker@example.com",
    email_verified: true,
  });
  const unverifiedCtx = testEnv.authenticatedContext("unverified-uid", {
    email: "unverified@example.com",
    email_verified: false,
  });

  // 1. Identity Spoofing on Room Creation -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(attackerCtx.firestore(), "rooms", "room-1"), {
      roomId: "room-1",
      name: "Room 1",
      ownerId: "owner-uid",
      ownerName: "Victim",
      code: "",
      language: "javascript",
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 2. Ghost Field Injection -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-ghost"), {
      roomId: "room-ghost",
      name: "Room Ghost",
      ownerId: "owner-uid",
      ownerName: "Owner",
      code: "",
      language: "javascript",
      status: "active",
      isAdmin: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 3. Unverified Email Spoofing -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(unverifiedCtx.firestore(), "rooms", "room-unverified"), {
      roomId: "room-unverified",
      name: "Unverified Room",
      ownerId: "unverified-uid",
      ownerName: "Unverified",
      code: "",
      language: "javascript",
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 4. PII Blanket Read -> PERMISSION_DENIED
  await assertFails(getDoc(doc(attackerCtx.firestore(), "users", "owner-uid", "private", "info")));

  // 5. Unbounded Query Scraping -> PERMISSION_DENIED
  await assertFails(getDocs(collection(attackerCtx.firestore(), "rooms")));

  // 6. ID Poisoning -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(ownerCtx.firestore(), "rooms", "bad$id!"), {
      roomId: "bad$id!",
      name: "Bad ID",
      ownerId: "owner-uid",
      ownerName: "Owner",
      code: "",
      language: "javascript",
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Valid room creation succeeds
  await assertSucceeds(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      roomId: "room-valid",
      name: "Valid Room",
      ownerId: "owner-uid",
      ownerName: "Owner",
      code: "// hello",
      language: "cpp",
      template: "cpp",
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Valid member presence creation & cursor update succeeds
  await assertSucceeds(
    setDoc(doc(memberCtx.firestore(), "rooms", "room-valid", "members", "member-uid"), {
      uid: "member-uid",
      name: "Member",
      color: "#3b82f6",
      isHost: false,
      joinedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid", "members", "member-uid"), {
      activeFileId: "file-app",
      activeFilePath: "src/main.cpp",
      cursorLine: 10,
      cursorColumn: 5,
      selectionStartLine: 10,
      selectionStartColumn: 5,
      selectionEndLine: 10,
      selectionEndColumn: 12,
      lastActiveAt: serverTimestamp(),
    })
  );

  // Cross-user presence spoofing & invalid cursor coordinates -> PERMISSION_DENIED
  await assertFails(
    updateDoc(doc(attackerCtx.firestore(), "rooms", "room-valid", "members", "member-uid"), {
      cursorLine: 2,
      lastActiveAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid", "members", "member-uid"), {
      cursorLine: -1,
      lastActiveAt: serverTimestamp(),
    })
  );

  // Valid RoomFile creation by owner succeeds
  await assertSucceeds(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-valid", "files", "file-app"), {
      fileId: "file-app",
      path: "src/main.cpp",
      kind: "file",
      content: "#include <iostream>\nint main() { return 0; }",
      language: "cpp",
      createdBy: "owner-uid",
      lastEditedBy: "owner-uid",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Path traversal in RoomFile -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-valid", "files", "file-bad"), {
      fileId: "file-bad",
      path: "../secret.js",
      kind: "file",
      content: "",
      language: "javascript",
      createdBy: "owner-uid",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Non-member cannot create RoomFile -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(attackerCtx.firestore(), "rooms", "room-valid", "files", "file-atk"), {
      fileId: "file-atk",
      path: "src/evil.js",
      kind: "file",
      content: "",
      language: "javascript",
      createdBy: "attacker-uid",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 7. Value Poisoning (Oversized code) -> PERMISSION_DENIED
  await assertFails(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      code: "x".repeat(200001),
      updatedAt: serverTimestamp(),
    })
  );

  // 8. State Shortcutting (Non-owner tries to disable room or change room themeMode) -> PERMISSION_DENIED
  await assertFails(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid"), {
      status: "disabled",
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid"), {
      themeMode: "light",
      updatedAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      themeMode: "light",
      themePalette: "emerald",
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid"), {
      allowDownload: true,
      updatedAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      allowDownload: true,
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(memberCtx.firestore(), "rooms", "room-valid"), {
      passwordHash: "pbkdf2$15000$00$00",
      updatedAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      passwordHash: "pbkdf2$15000$00$00",
      updatedAt: serverTimestamp(),
    })
  );

  // 9. Terminal State Mutation -> PERMISSION_DENIED
  await assertSucceeds(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      status: "disabled",
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid"), {
      code: "// edit after disabled",
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-valid", "files", "file-app"), {
      content: "// edit file after disabled",
      updatedAt: serverTimestamp(),
    })
  );

  // 10. Immortal Field Tampering -> PERMISSION_DENIED
  await assertSucceeds(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-2"), {
      roomId: "room-2",
      name: "Room 2",
      ownerId: "owner-uid",
      ownerName: "Owner",
      code: "",
      language: "javascript",
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(ownerCtx.firestore(), "rooms", "room-2"), {
      ownerId: "attacker-uid",
      updatedAt: serverTimestamp(),
    })
  );

  // 11. Client Timestamp Forgery -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(ownerCtx.firestore(), "rooms", "room-time"), {
      roomId: "room-time",
      name: "Time Room",
      ownerId: "owner-uid",
      ownerName: "Owner",
      code: "",
      language: "javascript",
      status: "active",
      createdAt: new Date("2020-01-01T00:00:00Z"),
      updatedAt: serverTimestamp(),
    })
  );

  // 12. Orphaned / Host-Spoofed Subcollection Write -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(attackerCtx.firestore(), "rooms", "room-2", "members", "attacker-uid"), {
      uid: "attacker-uid",
      name: "Attacker",
      isHost: true,
      joinedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(attackerCtx.firestore(), "rooms", "nonexistent-room", "members", "attacker-uid"), {
      uid: "attacker-uid",
      name: "Attacker",
      isHost: false,
      joinedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    })
  );

  await testEnv.cleanup();
}

export { runSecurityTests };
