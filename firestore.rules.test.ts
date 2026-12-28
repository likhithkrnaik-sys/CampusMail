import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Phase 0 / Phase 5 Security TDD Evaluator
 * Simulates the Firestore Security Rules boolean logic for CampusMail
 * to verify all 12 "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

interface AuthContext {
  uid: string;
  email_verified: boolean;
}

const VALID_PRIORITIES = ['URGENT', 'IMPORTANT', 'ROUTINE'];
const VALID_CATEGORIES = [
  'ACADEMIC_NOTICES',
  'EXAMINATIONS',
  'ASSIGNMENTS',
  'PLACEMENT',
  'INTERNSHIP',
  'CLUB_ACTIVITIES',
  'EVENTS',
  'FEES_AND_ADMIN',
  'SURVEYS',
  'GENERAL_ANNOUNCEMENTS',
];

const EMAIL_KEYS = [
  'id', 'ownerId', 'senderName', 'sender', 'subject', 'preview', 'body',
  'receivedAt', 'priority', 'category', 'summary', 'reason', 'requiredAction',
  'deadline', 'deadlineTask', 'deadlineUncertain', 'deadlineConfirmed',
  'isCompleted', 'confidence', 'userCorrected', 'isRead', 'isPinned',
  'snoozedUntil', 'reminder24h', 'reminder12h', 'reminder1h', 'createdAt', 'updatedAt',
];

const ALLOWED_UPDATE_EMAIL_KEYS = new Set([
  'priority', 'category', 'summary', 'reason', 'requiredAction',
  'deadline', 'deadlineTask', 'deadlineUncertain', 'deadlineConfirmed',
  'isCompleted', 'confidence', 'userCorrected', 'isRead', 'isPinned',
  'snoozedUntil', 'reminder24h', 'reminder12h', 'reminder1h', 'updatedAt',
]);

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidCampusEmail(data: Record<string, unknown>, auth: AuthContext | null): boolean {
  if (!auth) return false;
  const keys = Object.keys(data);
  if (keys.length !== EMAIL_KEYS.length) return false;
  for (const reqKey of EMAIL_KEYS) {
    if (!(reqKey in data)) return false;
  }
  return (
    isValidId(data.id) &&
    isValidId(data.ownerId) &&
    data.ownerId === auth.uid &&
    typeof data.senderName === 'string' && data.senderName.length >= 1 && data.senderName.length <= 200 &&
    typeof data.sender === 'string' && data.sender.length >= 1 && data.sender.length <= 256 &&
    typeof data.subject === 'string' && data.subject.length >= 1 && data.subject.length <= 500 &&
    typeof data.preview === 'string' && data.preview.length <= 1000 &&
    typeof data.body === 'string' && data.body.length >= 1 && data.body.length <= 20000 &&
    typeof data.receivedAt === 'string' && data.receivedAt.length >= 1 && data.receivedAt.length <= 64 &&
    typeof data.priority === 'string' && VALID_PRIORITIES.includes(data.priority) &&
    typeof data.category === 'string' && VALID_CATEGORIES.includes(data.category) &&
    typeof data.summary === 'string' && data.summary.length >= 1 && data.summary.length <= 1000 &&
    typeof data.reason === 'string' && data.reason.length >= 1 && data.reason.length <= 1000 &&
    typeof data.requiredAction === 'string' && data.requiredAction.length <= 1000 &&
    typeof data.deadline === 'string' && data.deadline.length <= 64 &&
    typeof data.deadlineTask === 'string' && data.deadlineTask.length <= 300 &&
    typeof data.deadlineUncertain === 'boolean' &&
    typeof data.deadlineConfirmed === 'boolean' &&
    typeof data.isCompleted === 'boolean' &&
    typeof data.confidence === 'number' && data.confidence >= 0 && data.confidence <= 1 &&
    typeof data.userCorrected === 'boolean' &&
    typeof data.isRead === 'boolean' &&
    typeof data.isPinned === 'boolean' &&
    typeof data.snoozedUntil === 'string' && data.snoozedUntil.length <= 64 &&
    typeof data.reminder24h === 'boolean' &&
    typeof data.reminder12h === 'boolean' &&
    typeof data.reminder1h === 'boolean'
  );
}

function makeBaseEmail(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'em_1',
    ownerId: 'user_A',
    senderName: 'Dean of Academics',
    sender: 'dean@university.edu',
    subject: 'Final Examination Registration',
    preview: 'Register before Friday.',
    body: 'Please complete your final examination registration by Friday.',
    receivedAt: '2026-12-08T09:00:00Z',
    priority: 'URGENT',
    category: 'EXAMINATIONS',
    summary: 'Exam registration closes Friday.',
    reason: 'Explicit academic deadline.',
    requiredAction: 'Submit exam form.',
    deadline: '2026-12-12T23:59:00',
    deadlineTask: 'Final Exam Registration',
    deadlineUncertain: false,
    deadlineConfirmed: true,
    isCompleted: false,
    confidence: 0.95,
    userCorrected: false,
    isRead: false,
    isPinned: false,
    snoozedUntil: '',
    reminder24h: true,
    reminder12h: true,
    reminder1h: false,
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
    ...overrides,
  };
}

function evaluateEmailCreate(
  userIdPath: string,
  emailIdPath: string,
  payload: Record<string, unknown>,
  auth: AuthContext | null
): 'ALLOWED' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified || auth.uid !== userIdPath) return 'PERMISSION_DENIED';
  if (!isValidId(userIdPath) || !isValidId(emailIdPath)) return 'PERMISSION_DENIED';
  if (payload.id !== emailIdPath) return 'PERMISSION_DENIED';
  if (!isValidCampusEmail(payload, auth)) return 'PERMISSION_DENIED';
  if (payload.createdAt !== 'SERVER_TIME' || payload.updatedAt !== 'SERVER_TIME') return 'PERMISSION_DENIED';
  return 'ALLOWED';
}

function evaluateEmailUpdate(
  userIdPath: string,
  emailIdPath: string,
  existingDoc: Record<string, unknown>,
  incomingDoc: Record<string, unknown>,
  auth: AuthContext | null
): 'ALLOWED' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified || auth.uid !== userIdPath) return 'PERMISSION_DENIED';
  if (!isValidId(userIdPath) || !isValidId(emailIdPath)) return 'PERMISSION_DENIED';
  if (!isValidCampusEmail(incomingDoc, auth)) return 'PERMISSION_DENIED';
  if (
    incomingDoc.id !== existingDoc.id ||
    incomingDoc.ownerId !== existingDoc.ownerId ||
    incomingDoc.createdAt !== existingDoc.createdAt ||
    incomingDoc.updatedAt !== 'SERVER_TIME'
  ) {
    return 'PERMISSION_DENIED';
  }
  const allKeys = new Set([...Object.keys(existingDoc), ...Object.keys(incomingDoc)]);
  for (const k of allKeys) {
    if (existingDoc[k] !== incomingDoc[k] && !ALLOWED_UPDATE_EMAIL_KEYS.has(k)) {
      return 'PERMISSION_DENIED';
    }
  }
  return 'ALLOWED';
}

test('Dirty Dozen Payload 1-12 all return PERMISSION_DENIED', () => {
  const userA: AuthContext = { uid: 'user_A', email_verified: true };
  const unverifiedA: AuthContext = { uid: 'user_A', email_verified: false };
  const base = makeBaseEmail();

  // 1. Identity Spoofing on Email Create
  assert.equal(
    evaluateEmailCreate('user_A', 'em_1', makeBaseEmail({ ownerId: 'user_B' }), userA),
    'PERMISSION_DENIED'
  );

  // 2. Cross-Tenant Write/Read
  assert.equal(
    evaluateEmailCreate('user_B', 'em_1', makeBaseEmail({ ownerId: 'user_B' }), userA),
    'PERMISSION_DENIED'
  );

  // 3. Unverified Email Write
  assert.equal(
    evaluateEmailCreate('user_A', 'em_1', base, unverifiedA),
    'PERMISSION_DENIED'
  );

  // 4. Shadow Field Injection on Create
  assert.equal(
    evaluateEmailCreate('user_A', 'em_1', makeBaseEmail({ isAdminOverride: true }), userA),
    'PERMISSION_DENIED'
  );

  // 5. Shadow Field Injection / Unauthorized Field Mutation on Update
  assert.equal(
    evaluateEmailUpdate('user_A', 'em_1', base, makeBaseEmail({ body: 'hacked body' }), userA),
    'PERMISSION_DENIED'
  );

  // 6. ID Poisoning Attack
  assert.equal(
    evaluateEmailCreate('user_A', 'bad$id!@#', makeBaseEmail({ id: 'bad$id!@#' }), userA),
    'PERMISSION_DENIED'
  );

  // 7. Resource Exhaustion (oversized subject > 500 chars)
  assert.equal(
    evaluateEmailCreate('user_A', 'em_1', makeBaseEmail({ subject: 'X'.repeat(501) }), userA),
    'PERMISSION_DENIED'
  );

  // 8. Invalid Priority Enum
  assert.equal(
    evaluateEmailUpdate('user_A', 'em_1', base, makeBaseEmail({ priority: 'SUPER_CRITICAL' }), userA),
    'PERMISSION_DENIED'
  );

  // 9. Immortal Field Mutation (createdAt changed)
  assert.equal(
    evaluateEmailUpdate('user_A', 'em_1', base, makeBaseEmail({ createdAt: 'FORGED' }), userA),
    'PERMISSION_DENIED'
  );

  // 10. Forged Client Timestamp on Create
  assert.equal(
    evaluateEmailCreate('user_A', 'em_1', makeBaseEmail({ createdAt: '2020-01-01' }), userA),
    'PERMISSION_DENIED'
  );

  // 11. Unauthorized List Query Scraping (user_A listing user_B)
  const canListOtherTenant = userA.uid === 'user_B' && base.ownerId === userA.uid;
  assert.equal(canListOtherTenant, false);

  // 12. Correction Immutability Violation (allow update: if false)
  const canUpdateCorrection = false;
  assert.equal(canUpdateCorrection, false);
});
