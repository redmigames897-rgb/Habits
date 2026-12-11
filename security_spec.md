# Firestore Security Specification — Habits

## 1. Data Invariants
1. **User Isolation**: Every `/users/{userId}` document and subcollection (`habits`, `routine`, `todos`, `reminders`) can only be read, queried (`list`), created, updated, or deleted by `request.auth.uid == userId` (with `request.auth.token.email_verified == true` for writes) or a verified `isAdmin()`.
2. **Master Gate Parent Integrity**: Subcollection writes (`habits`, `routine`, `todos`, `reminders`) require the parent `/users/{userId}` profile document to exist (or be created atomically in the same batch via `existsAfter`).
3. **Owner & Timestamp Immutability**: `uid`, `ownerId`, and `createdAt` are set strictly to `request.auth.uid` and `request.time` on creation and cannot be mutated on update. `updatedAt` must equal `request.time` on every write.
4. **Strict Schema & Bounds**: Every document enforces `keys().hasAll(...) && keys().hasOnly(...)` on creation, `affectedKeys().hasOnly(...)` on action-based updates, `.size()` bounds on every string and array (`completedDates.size() <= 3660`), and `isValidId()` on document path IDs.
5. **Privilege Escalation Lock**: `/admins/{adminUid}` is strictly read-only to verified admins (`mdfarhanjoy900@gmail.com` with `email_verified == true` or existing `/admins/$(request.auth.uid)` doc) and cannot be self-created by standard users.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing (Profile Creation)**: `{ "uid": "victim_uid", "profileName": "Attacker", "focusGoal": "", "dailyTarget": 4, "avatarColor": "#0D9488", "theme": "light", "createdAt": "REQUEST_TIME", "updatedAt": "REQUEST_TIME" }` at `/users/attacker_uid` -> Rejected (`uid != request.auth.uid`).
2. **Cross-Tenant Habit Injection**: `{ "ownerId": "attacker_uid", "title": "Steal", "category": "General", "frequency": "daily", "completedDates": [], "createdAt": "REQUEST_TIME", "updatedAt": "REQUEST_TIME" }` at `/users/victim_uid/habits/hab1` -> Rejected (`!isOwner(victim_uid)`).
3. **Shadow Field Injection**: `{ "uid": "user_1", "profileName": "Alex", "focusGoal": "", "dailyTarget": 4, "avatarColor": "#0D9488", "theme": "light", "isAdmin": true, "createdAt": "REQUEST_TIME", "updatedAt": "REQUEST_TIME" }` -> Rejected (`keys().hasOnly(...)` blocks `isAdmin`).
4. **Self-Assigned Admin Escalation**: `{ "role": "admin", "createdAt": "REQUEST_TIME" }` written to `/admins/user_1` by non-admin -> Rejected (`/admins` client write denied).
5. **Email Spoofing Attack**: Request with `token.email == "mdfarhanjoy900@gmail.com"` and `token.email_verified == false` attempting admin read/write -> Rejected (`email_verified == true` required).
6. **ID Poisoning Attack**: Writing a habit with `habitId` containing spaces or > 128 chars (`"hab$bad!"` or 200-char string) -> Rejected (`isValidId(habitId)` fails).
7. **Unbounded Array / Denial-of-Wallet**: Creating a habit with `completedDates` containing 5,000 entries -> Rejected (`completedDates.size() <= 3660`).
8. **Array Element Type Poisoning**: Creating a habit with `completedDates: [12345]` -> Rejected (`completedDates[0] is string && completedDates[0].size() == 10`).
9. **Value Poisoning on Update**: Updating a To-Do `priority` to `"urgent"` or a 10KB string -> Rejected (`isValidTodo` checks `priority in ['high', 'medium', 'low']`).
10. **Immortal Field Mutation**: Updating `createdAt` or `ownerId` on an existing habit -> Rejected (`incoming().createdAt == existing().createdAt && incoming().ownerId == existing().ownerId`).
11. **Client Timestamp Forgery**: Creating a routine block with backdated `createdAt` instead of server `request.time` -> Rejected (`incoming().createdAt == request.time`).
12. **Cross-User List Scraping**: Querying `list` on `/users/victim_uid/todos` as `attacker_uid` -> Rejected (`allow list` enforces `isOwner(userId)` and `resource.data.ownerId == request.auth.uid`).
