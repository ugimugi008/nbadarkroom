# Blacktop Blind Draft — Security Specification

## 1. Data Invariants

1. **Identity Integrity**: A room's `hostUid` must equal `request.auth.uid` on creation and remain immutable forever. No player may spoof another user's UID or assign themselves as `guestUid` if a guest is already seated.
2. **Email Verification**: All Firestore writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Room Code Format**: Document IDs in `/rooms/{roomCode}` must strictly match `^[A-Z0-9]{6}$` (6 uppercase alphanumeric characters) to prevent ID poisoning.
4. **Immutable Draft Deck & Seed**: `roomCode`, `hostUid`, `roundPacks`, `simSeed`, and `createdAt` are locked upon creation so neither player can tamper with dealt cards or simulation RNG mid-draft.
5. **Bounded Payloads**: `hostName` and `guestName` are bounded to `1..24` characters; `roundPacks` and `picks` are strictly bounded to length `6`; reaction labels are bounded to `<= 24` characters.
6. **Terminal State Locking**: Once `status == 'finished'`, the room is immutable; no further writes are permitted.
7. **No PII Storage**: Emails, phone numbers, and addresses are never stored in `/rooms/{roomCode}`.
8. **Query Isolation**: `allow list` restricts queries strictly to documents where `resource.data.hostUid == request.auth.uid || resource.data.guestUid == request.auth.uid`, preventing room scraping.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Create**: Create `/rooms/BLK123` with `request.auth == null`.
2. **Unverified Email Create**: Create `/rooms/BLK123` with `email_verified == false`.
3. **Host UID Spoofing**: Create `/rooms/BLK123` where `hostUid != request.auth.uid`.
4. **Invalid Room Code ID Poisoning**: Create `/rooms/invalid_long_id_poisoning_payload` (fails `^[A-Z0-9]{6}$`).
5. **Shadow / Ghost Field Injection**: Create `/rooms/BLK123` with extra field `isAdmin: true`.
6. **Client Timestamp Forgery**: Create `/rooms/BLK123` with `createdAt` set to a client Date instead of `request.time`.
7. **Deck Tampering on Update**: Update `roundPacks` during `'drafting'` to swap in legends.
8. **Seed Tampering on Update**: Update `simSeed` during `'drafting'`.
9. **Hijack Full Room**: Third user (`uid3`) attempts Join Action when `guestUid != null` and `status == 'drafting'`.
10. **Host Self-Join**: Host attempts Join Action to set `guestUid == hostUid`.
11. **Terminal State Mutation**: Update `picks` or `status` after `status == 'finished'`.
12. **Blanket List Scraping**: Run `list` query on `/rooms` without filtering to `hostUid` or `guestUid` equal to `request.auth.uid`.
