/**
 * Payload-First Security TDD specification tests for AquaPure Commerce Firestore rules.
 * Designed to verify the Dirty Dozen attack vectors against @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Admin Escalation on User Create',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker1', email: 'a@test.com', displayName: 'Attacker', role: 'admin' },
  },
  {
    id: 2,
    name: 'Role Mutation on User Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'dealer' },
  },
  {
    id: 3,
    name: 'Dealer Self-Approval on Create',
    collection: 'dealers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'dealer1', status: 'approved', businessName: 'Fake Corp' },
  },
  {
    id: 4,
    name: 'Dealer Self-Approval on Update',
    collection: 'dealers',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'approved' },
  },
  {
    id: 5,
    name: 'Unapproved Dealer Bulk Order',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'pendingDealer1', orderType: 'dealer', orderStatus: 'placed' },
  },
  {
    id: 6,
    name: 'Order Impersonation',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'victimUid', orderType: 'customer', orderStatus: 'placed' },
  },
  {
    id: 7,
    name: 'Shadow Ghost Field Injection',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { displayName: 'Legit', isAdmin: true },
  },
  {
    id: 8,
    name: 'Cross-User PII Read',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { targetDocId: 'victimUid' },
  },
  {
    id: 9,
    name: 'Blanket Orders List Scraping',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { query: 'unfiltered' },
  },
  {
    id: 10,
    name: 'Terminal Order State Tampering',
    collection: 'orders',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { orderStatus: 'cancelled' },
  },
  {
    id: 11,
    name: 'Oversized Document ID Poisoning',
    collection: 'reviews',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'x'.repeat(200), rating: 5 },
  },
  {
    id: 12,
    name: 'Audit Log Deletion by Admin or User',
    collection: 'adminLogs',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: { targetDocId: 'log_001' },
  },
];
