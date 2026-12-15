# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`users/{userId}/public/profile`, `users/{userId}/private/info`, `rooms/{roomId}`, `rooms/{roomId}/files/{fileId}`, `rooms/{roomId}/members/{memberId}`, `rooms/{roomId}/history/{historyId}`) must bind its `uid` / `ownerId` / `createdBy` / `savedBy` field strictly to `request.auth.uid` on creation and preserve it immutably on update.
2. **PII Isolation**: User email addresses and personal workspace security passcode hashes (`passcodeHash`, `passcodeUpdatedAt`) are stored exclusively in `/users/{userId}/private/info` and are strictly readable/writable only by `request.auth.uid == userId`. No PII (`email`, `phone`, `address`) is stored on `/rooms` or `/users/{userId}/public/profile`.
3. **Master Gate & Relational Integrity**: Subcollections `/rooms/{roomId}/files/{fileId}`, `/rooms/{roomId}/members/{memberId}`, and `/rooms/{roomId}/history/{historyId}` validate parent `/rooms/{roomId}` existence and active/non-disabled status via `exists()` / `get()`. Resumed rooms validate `resumedFrom` parent existence on create.
4. **Tiered Identity & Action-Based Updates**:
   - Room owners (`existing().ownerId == request.auth.uid`) can update `status` (`active`, `paused`, `disabled`, `archived`), room appearance (`themeMode`: `'light'|'dark'`, `themePalette`), download permission (`allowDownload`), room password hash (`passwordHash`), and edit `code`/`language`/`lastEditedBy`/`updatedAt`.
   - Active room members (`exists(/databases/$(database)/documents/rooms/$(roomId)/members/$(request.auth.uid))`) and room owners can create, update (`path`, `content`, `language`, `lastEditedBy`, `updatedAt`), or delete entries in `/rooms/{roomId}/files/{fileId}` only while parent `status == 'active'`.
   - Collaborators can only update their own `/rooms/{roomId}/members/{request.auth.uid}` presence record (`name`, `photoURL`, `color`, `activeFileId`, `activeFilePath`, cursor/selection coordinates, `lastActiveAt`).
   - Non-members and non-owner collaborators cannot modify room status, host-controlled room appearance (`themeMode`, `themePalette`), `allowDownload`, or `passwordHash`.
5. **Terminal State Locking**: Once a room reaches `status == 'disabled'` or `status == 'archived'`, no further updates are permitted on the room or its project files.
6. **Temporal Integrity & Path Hardening**: All `createdAt`, `updatedAt`, `joinedAt`, `lastActiveAt`, and `savedAt` fields must equal `request.time`. All document IDs are validated with `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`). All virtual file paths are validated with `isValidFilePath()` (`<= 240` chars, `^[a-zA-Z0-9._\-/]+$`, rejecting `..`, leading `/`, and trailing `/`). Cursor/selection integers are bounded (`1..1,000,000` lines, `1..100,000` columns).

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Room Creation**: Attacker (`uid: "attacker"`) creates `/rooms/room-1` with `{ ownerId: "victim", ... }`. -> `PERMISSION_DENIED`.
2. **Shadow / Ghost Field Injection**: Owner creates `/rooms/room-1`, `/rooms/room-1/files/f1`, or updates `/members/uid` with extra field `isAdmin: true`. -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: User with `email_verified: false` attempts to create `/rooms/room-1` or `/rooms/room-1/files/f1`. -> `PERMISSION_DENIED`.
4. **PII Blanket Read**: Authenticated user `"other"` attempts `get` on `/users/victim/private/info`. -> `PERMISSION_DENIED`.
5. **Unbounded Query Scraping**: User `"attacker"` runs `list` on `/rooms` without `where('ownerId', '==', 'attacker')`. -> `PERMISSION_DENIED`.
6. **ID & Path Traversal Poisoning**: User attempts to create `/rooms/${"a".repeat(200)}`, invalid `room$bad`, `/rooms/room-1/files/f1` with `path: "../secret.js"`, or `/members/uid` with `activeFilePath: "../etc/passwd"`. -> `PERMISSION_DENIED`.
7. **Value Poisoning (Oversized Code / Invalid Cursor)**: Collaborator updates `code` with `>200,000` chars or `cursorLine: -5`. -> `PERMISSION_DENIED`.
8. **State Shortcutting / Privilege Escalation**: Collaborator (non-owner) attempts to set `status: "disabled"` on `/rooms/room-1`. -> `PERMISSION_DENIED`.
9. **Terminal State Mutation**: Owner attempts to update `code`, `status`, or `/files/{fileId}` on a room where `status == "disabled"`. -> `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Owner attempts to alter `createdAt`, `ownerId`, `kind`, or `createdBy` during an update. -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: User attempts to set `createdAt` or `lastActiveAt` to a past/future timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
12. **Orphaned / Cross-User Subcollection Write**: Non-member attempts to create `/rooms/room-1/files/f1`, spoof `isHost: true`, overwrite `/rooms/room-1/members/victim`, or write to `/rooms/nonexistent/files/f1`. -> `PERMISSION_DENIED`.
