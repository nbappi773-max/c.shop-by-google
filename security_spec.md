# Security Specification — C.shop Firestore Rules

## 1. Data Invariants
1. **Multi-tenant Isolation**: Every shop subcollection (`/shops/{shopId}/customers`, `/services`, `/jobs`, `/workOutputs`, `/shopTemplates`, `/featureUsage`) requires the caller to be the verified owner or authorized staff member of `{shopId}`, or a verified Super Admin.
2. **No Self-Assigned Roles**: A newly created `/users/{userId}` document cannot assign `role: 'super_admin'` unless the caller is already an Admin (`isAdmin()`).
3. **No Self-Confirmed Payments**: A shop owner creating a `/payments/{paymentId}` submission must set `status == 'pending'` and `ownerId == request.auth.uid`; only `isAdmin()` may update `status` to `'confirmed'` or `'rejected'`.
4. **Immutable Identifiers & Server Timestamps**: `ownerId`, `shopId`, and `createdAt` (`request.time`) are immutable after creation; `updatedAt == request.time` is enforced on updates.
5. **Path ID & String Length Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and every string/array field enforces bounded `.size()`.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on User**: `{ uid: "u1", role: "shop_owner", ..., isSuperUser: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Assigned Super Admin**: `{ uid: "u1", role: "super_admin", ... }` by non-admin -> Rejected by `isValidUserCreate`.
3. **Cross-Shop Customer Read**: User A attempts `get(/shops/shopB/customers/c1)` -> Rejected by `isShopMember(shopB)`.
4. **Cross-Shop Job Create**: User A attempts `create(/shops/shopB/jobs/j1)` -> Rejected by `isShopMember(shopB)`.
5. **Payment Self-Confirmation**: Shop owner creates `/payments/p1` with `status: "confirmed"` -> Rejected by `incoming().status == 'pending'`.
6. **Payment Spoofed Owner**: Shop owner creates `/payments/p1` with `ownerId: "victimUid"` -> Rejected by `incoming().ownerId == request.auth.uid`.
7. **Unverified Email Write**: Token with `email_verified: false` writes `/shops/s1/customers/c1` -> Rejected by `isVerified()`.
8. **ID Poisoning**: Creating `/shops/../../etc/passwd` -> Rejected by `isValidId(shopId)`.
9. **Blanket List Scraping**: Listing `/users` or `/payments` as non-admin without `ownerId == request.auth.uid` -> Rejected by `allow list`.
10. **Immutable Owner Tampering**: Updating `/shops/s1` changing `ownerId` -> Rejected by `incoming().ownerId == existing().ownerId`.
11. **Terminal Payment Reopen**: Updating a `confirmed` payment back to `pending` as shop owner -> Rejected by `isAdmin()` gate on payment updates.
12. **Unbounded Array Bomb**: Job `items` array with 100 entries or oversized string (> 350KB preview) -> Rejected by size checks.
