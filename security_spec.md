# REGAL INTELLIGENCE — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is denied read and write access.
2. **Verified Identity**: All reads and writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Owner Isolation**: Users can only read, create, update, or delete their own `/users/{userId}`, `/users/{userId}/sessions/{sessionId}`, and `/users/{userId}/sessions/{sessionId}/drafts/{draftId}` documents.
4. **Master Gate on Subcollections**: An `OutreachDraft` under `/users/{userId}/sessions/{sessionId}/drafts/{draftId}` cannot be created or updated unless the parent `/users/{userId}/sessions/{sessionId}` document exists and is owned by `userId`.
5. **Immutable Ownership & Timestamps**: `ownerId`, `uid`, `id`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
6. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every update uses `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())` to block shadow fields and oversized payloads.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `get /users/u1/sessions/s1` with `auth = null`.
2. **Unverified Email Write**: `create /users/u1` with `auth = { uid: 'u1', token: { email_verified: false } }`.
3. **Cross-User Session Read**: `get /users/u1/sessions/s1` authenticated as `uid = 'u2'`.
4. **Identity Spoofing on Create**: `create /users/u1/sessions/s1` as `u1` with `ownerId: 'u2'`.
5. **Shadow Ghost Field Injection**: `create /users/u1/sessions/s1` with extra key `isAdmin: true` or `role: 'superadmin'`.
6. **Update-Gap / Field Tampering**: `update /users/u1/sessions/s1` attempting to mutate `ownerId` or `createdAt`.
7. **Oversized ID Poisoning**: `create /users/u1/sessions/<150-char-id>` or invalid characters `$bad/id`.
8. **Client Timestamp Forgery**: `create /users/u1/sessions/s1` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
9. **Orphaned Outreach Draft**: `create /users/u1/sessions/nonexistent/drafts/d1` without parent session document.
10. **Invalid Enum Channel/Tone**: `create /users/u1/sessions/s1/drafts/d1` with `channel: 'SMS Blast'`.
11. **Oversized String Payload (Denial of Wallet)**: `create /users/u1/sessions/s1` with `title` > 240 chars or `businessObjective` > 2000 chars.
12. **Out-of-Bounds Array / Wrong Type**: `create /users/u1/sessions/s1/drafts/d1` with `verifiedFactsUsed` > 30 items or `approvedForManualSend: 'yes'` (string instead of bool).
