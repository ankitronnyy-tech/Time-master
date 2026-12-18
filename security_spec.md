# TimeMaster Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}/...` where `userId == request.auth.uid`.
2. Every document contains an immutable `ownerId` field equal to `userId` and `request.auth.uid`.
3. Zero PII (`email`, `phone`, `address`) is stored in any Firestore document.
4. All writes require `request.auth != null && request.auth.token.email_verified == true`.
5. Document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. All strings enforce strict `.size()` bounds synchronized verbatim with `firebase-blueprint.json`.
7. `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
8. `ownerId` and `createdAt` are immutable on updates.
9. Updates follow named action branches with `affectedKeys().hasOnly(...)` allowlists.
10. Dismissed reminders (`status == 'dismissed'`) can only be deleted or reactivated via the explicit reactivation branch, never mutated via shadow fields.
11. All `allow list` rules explicitly evaluate `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads (all must return PERMISSION_DENIED)
1. **Cross-user read**: Authenticated user A reads `/users/userB/tasks/t1`.
2. **Cross-user list**: Authenticated user A queries `/users/userB/events`.
3. **Owner spoofing create**: Authenticated user A creates `/users/userA/tasks/t1` with `ownerId: "userB"`.
4. **Unverified email write**: Authenticated user A with `email_verified: false` creates a task.
5. **Shadow field injection**: User A creates a task with extra field `isAdmin: true`.
6. **Shadow update injection**: User A updates a task's title while also sending `extraFlag: 1`.
7. **Immutable ownerId hijack**: User A updates `ownerId` from `"userA"` to `"userB"`.
8. **Client timestamp forgery**: User A creates a task with `createdAt` set to a fake past timestamp instead of `request.time`.
9. **Oversized string poisoning**: User A creates a task with a 500-char `title` (limit 140).
10. **Invalid ID poisoning**: User A writes to `/users/userA/tasks/bad$id!with*chars`.
11. **Value poisoning on allowlisted update**: User A updates `completed` to `"yes"` (string instead of boolean).
12. **Invalid enum injection**: User A sets task `priority: "critical"` (outside `['low', 'medium', 'high']`).
