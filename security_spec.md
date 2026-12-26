# Security Specification & Threat Model

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and `/users/{userId}/records/{recordId}` can be read, created, updated, or deleted ONLY when `request.auth != null && request.auth.uid == userId`. Cross-user reads (`list` or `get`) are unconditionally denied.
2. **PII Isolation**: User email addresses reside exclusively inside `/users/{userId}` and are never written to `/usernames/{usernameKey}` or any shared collection.
3. **Immutable Identity & Timestamps**: `uid` and `createdAt` cannot change after creation, and `createdAt` / `updatedAt` must equal `request.time`.
4. **Master Gate & Atomicity**: Any subcollection record under `/users/{userId}/records/{recordId}` requires the parent `/users/{userId}` document to already exist or be created atomically in the same batch (`exists(...) || existsAfter(...)`).
5. **Bounded Payloads**: Every string (`size()` checks), numeric field (non-negative XP, bounded HP/stamina/coordinates), and array (`size() <= MAX` + element check) is strictly validated to prevent payload poisoning or Denial-of-Wallet attacks.
6. **Username Registry Integrity**: `/usernames/{usernameKey}` stores only `{ uid, username, createdAt }`, prohibits `list` queries, and rejects overwrites or hijacking by a different `uid`.

## 2. "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Unauthenticated client runs `getDoc(doc(db, 'users', 'uid_A'))` -> Denied (`isSignedIn()`).
2. **Cross-User Profile Hijack Read**: Signed in as `uid_B`, reads `/users/uid_A` or `/users/uid_A/records/progression` -> Denied (`isOwner(userId)`).
3. **Cross-User Write / Progress Injection**: Signed in as `uid_B`, updates `/users/uid_A/records/progression` with `{ xp: 999999 }` -> Denied (`isOwner(userId)`).
4. **User Directory Scraping (`list`)**: Signed in as `uid_B`, calls `getDocs(collection(db, 'users'))` -> Denied (`allow list: if false`).
5. **Username Directory Scraping (`list`)**: Signed in as `uid_B`, calls `getDocs(collection(db, 'usernames'))` -> Denied (`allow list: if false`).
6. **UID Spoofing on Create**: Signed in as `uid_B`, creates `/users/uid_B` with `{ uid: 'uid_A', ... }` -> Denied (`data.uid == request.auth.uid`).
7. **Shadow Ghost Field Injection**: Signed in as `uid_A`, updates `/users/uid_A` adding `{ isAdmin: true, vip: true }` -> Denied (`keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`).
8. **Fake Timestamp Forgery**: Signed in as `uid_A`, creates `/users/uid_A` with `{ createdAt: new Date('2020-01-01') }` -> Denied (`incoming().createdAt == request.time`).
9. **Immutable Field Mutation**: Signed in as `uid_A`, updates `/users/uid_A` changing `createdAt` or `uid` -> Denied (`incoming().uid == existing().uid && incoming().createdAt == existing().createdAt`).
10. **Path Variable Poisoning**: Signed in as `uid_A`, attempts `getDoc(doc(db, 'users', 'uid_A', 'records', '../../etc/passwd'))` -> Denied (`isValidRecordId(recordId)`).
11. **Oversized Array / String DoS**: Signed in as `uid_A`, writes `completedMissions` with > 60 items or `username` with 500 chars -> Denied (`size()` bounds).
12. **Username Takeover**: Signed in as `uid_B`, attempts to overwrite existing `/usernames/shivba` owned by `uid_A` -> Denied (`existing().uid == request.auth.uid`).
