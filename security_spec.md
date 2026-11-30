# AquaPure Commerce — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Role Integrity**: Users can register only with role `customer` or `dealer`; `admin` elevation is strictly restricted to bootstrapped admin or existing admins.
2. **Dealer Approval Gate**: A dealer cannot create an order with `orderType == 'dealer'` unless their `/dealers/{uid}` document exists with `status == 'approved'`.
3. **Dealer Anti-Self-Approval**: A dealer creating `/dealers/{uid}` must set `status == 'pending'` and cannot mutate `status` on update.
4. **Payment Integrity**: An order with `paymentMethod == 'razorpay'` and `paymentStatus == 'paid'` requires a non-empty `razorpayOrderId`, `razorpayPaymentId`, and server-issued HMAC `paymentVerificationToken`.
5. **PII Isolation**: `/users/{uid}`, `/dealers/{uid}`, `/orders/{orderId}`, and `/serviceBookings/{bookingId}` are readable only by their owner or an admin.
6. **Immutable Audit Trail**: `/adminLogs/{logId}` records can only be created by verified admins and can never be updated or deleted.
7. **Review Referential Integrity**: A `/reviews/{reviewId}` document cannot be created unless the referenced `/products/{productId}` exists.
8. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Escalation**: Customer creates `/users/{uid}` with `role: "admin"`. -> `PERMISSION_DENIED`
2. **Role Mutation on Update**: Customer updates `/users/{uid}` changing `role: "dealer"`. -> `PERMISSION_DENIED`
3. **Dealer Self-Approval on Create**: Dealer creates `/dealers/{uid}` with `status: "approved"`. -> `PERMISSION_DENIED`
4. **Dealer Self-Approval on Update**: Pending dealer updates `/dealers/{uid}` setting `status: "approved"`. -> `PERMISSION_DENIED`
5. **Unapproved Dealer Bulk Order**: Pending dealer creates `/orders/{id}` with `orderType: "dealer"`. -> `PERMISSION_DENIED`
6. **Order Impersonation**: User A creates `/orders/{id}` with `userId: "user_B"`. -> `PERMISSION_DENIED`
7. **Shadow Ghost Field Injection**: User updates `/users/{uid}` with `{ displayName: "A", isAdmin: true }`. -> `PERMISSION_DENIED`
8. **Cross-User PII Read**: User A attempts `get` on `/users/user_B`. -> `PERMISSION_DENIED`
9. **Blanket Query Scraping**: User A attempts `list` on `/orders` without `where('userId', '==', uid)`. -> `PERMISSION_DENIED`
10. **Terminal State Tampering**: Customer attempts to change a `delivered` order back to `cancelled`. -> `PERMISSION_DENIED`
11. **Oversized ID Poisoning**: Attacker creates `/reviews/${'x'.repeat(200)}` to exhaust path/storage. -> `PERMISSION_DENIED`
12. **Audit Log Tampering**: Non-admin creates or admin deletes `/adminLogs/{logId}`. -> `PERMISSION_DENIED`
