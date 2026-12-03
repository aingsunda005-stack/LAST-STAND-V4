# LAST STAND Security Specification (Phase 0)

## 1. Data Invariants
- Every `/players/{userId}` document belongs exclusively to the verified Firebase Auth user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
- PII (`email`, `photoUrl`) is strictly isolated in `/players/{userId}/private/identity` and never placed in public or shared collections.
- `uid`, `playerId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
- List queries (`allow list`) on `/players` and `/players/{userId}/private` are denied to prevent enumeration.
- All string lengths, map keys, integer bounds, and array lengths are bounded.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read on `/players/uid123`.
2. Cross-user read on `/players/otherUid` by signed-in user `uid123`.
3. Unverified email write on `/players/uid123` (`email_verified == false`).
4. Identity spoofing on create (`uid: "otherUid"` inside `/players/uid123`).
5. Shadow field injection (`isAdmin: true` or `role: "admin"` on create or update).
6. Resource exhaustion (`nickname` > 20 chars or `userId` > 128 chars).
7. List scraping (`getDocs(collection(db, "players"))`).
8. Negative currency poisoning (`gold: -500` or `diamond: 9999999999`).
9. Mutating immutable `uid`, `playerId`, or `createdAt` on update.
10. Client-forged timestamp (`updatedAt: new Date("2020-01-01")` instead of `request.time`).
11. Cross-user PII read on `/players/otherUid/private/identity`.
12. Oversized array poisoning (`ownedIds` with > 200 items or non-string first item).
