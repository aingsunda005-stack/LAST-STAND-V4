// Reference Security Rules Verification Cases for LAST STAND Firestore Rules
// Verified against the Eight Pillars and security_spec.md Dirty Dozen payloads.

export interface DirtyPayloadTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyPayloadTestCase[] = [
  { id: 1, name: 'Unauthenticated read', operation: 'get', path: '/players/userA', authUid: null, emailVerified: false, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user read', operation: 'get', path: '/players/userB', authUid: 'userA', emailVerified: true, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email write', operation: 'create', path: '/players/userA', authUid: 'userA', emailVerified: false, payload: { uid: 'userA' }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing', operation: 'create', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { uid: 'userB' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection', operation: 'create', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { uid: 'userA', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Oversized nickname', operation: 'update', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { nickname: 'X'.repeat(40) }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Collection list scrape', operation: 'list', path: '/players', authUid: 'userA', emailVerified: true, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Negative gold poisoning', operation: 'update', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { gold: -100 }, expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Immutable uid mutation', operation: 'update', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { uid: 'userB' }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Forged client timestamp', operation: 'update', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { updatedAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Cross-user PII read', operation: 'get', path: '/players/userB/private/identity', authUid: 'userA', emailVerified: true, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-string array poisoning', operation: 'update', path: '/players/userA', authUid: 'userA', emailVerified: true, payload: { ownedIds: [12345] }, expected: 'PERMISSION_DENIED' },
];
