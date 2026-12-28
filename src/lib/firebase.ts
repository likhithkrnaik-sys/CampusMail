import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { CampusEmail, UserCorrection, UserPreferences } from '../types/email';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];

const app = initializeApp(firebaseConfig);
export const db = getFirestoreWithDatabaseId();
export const auth = getAuth(app);

import { getFirestore } from 'firebase/firestore';

function getFirestoreWithDatabaseId() {
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export const initAuth = (
  onAuthChange: (user: User | null, accessToken: string | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthChange(user, cachedAccessToken);
      } else if (!isSigningIn) {
        onAuthChange(user, null);
      }
    } else {
      cachedAccessToken = null;
      onAuthChange(null, null);
    }
  });
};

let pendingSignInPromise: Promise<{ user: User; accessToken: string }> | null = null;

export function getFirebaseAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

export function isAuthPopupCancelledError(error: unknown): boolean {
  const code = getFirebaseAuthErrorCode(error);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

export function getFriendlyAuthErrorMessage(error: unknown): string {
  const code = getFirebaseAuthErrorCode(error);
  if (isAuthPopupCancelledError(error)) {
    return 'Google Sign-In popup was closed before completing. Click "Sign in with Google" or "Authorize & Sync Gmail (100+)" when you are ready.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during Google Sign-In. Check your internet connection and try again.';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Google Sign-In could not complete. You can continue exploring all features in Interactive Demo Mode.';
}

export const googleSignIn = async (
  forceConsent = true
): Promise<{ user: User; accessToken: string }> => {
  // Reuse an in-flight popup promise so rapid double-clicks don't cancel the first popup
  if (pendingSignInPromise) {
    return pendingSignInPromise;
  }

  pendingSignInPromise = (async () => {
    try {
      isSigningIn = true;
      // Build a fresh GoogleAuthProvider each call so custom parameters and scopes never go stale
      const authProvider = new GoogleAuthProvider();
      for (const scope of SCOPES) {
        authProvider.addScope(scope);
      }
      authProvider.setCustomParameters({
        prompt: forceConsent ? 'consent select_account' : 'select_account',
        include_granted_scopes: 'true',
      });

      const result = await signInWithPopup(auth, authProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken || '';
      cachedAccessToken = token || null;
      return { user: result.user, accessToken: token };
    } catch (error) {
      // Closing or cancelling the popup is an expected user action, not an app error
      if (!isAuthPopupCancelledError(error)) {
        console.error('Sign in error:', error);
      }
      throw error;
    } finally {
      isSigningIn = false;
      pendingSignInPromise = null;
    }
  })();

  return pendingSignInPromise;
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutUser = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

const VALID_PRIORITIES = ['URGENT', 'IMPORTANT', 'ROUTINE'] as const;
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
] as const;

function normalizePriority(val: unknown): CampusEmail['priority'] {
  const upper = String(val || '').trim().toUpperCase();
  if ((VALID_PRIORITIES as readonly string[]).includes(upper)) {
    return upper as CampusEmail['priority'];
  }
  return 'ROUTINE';
}

function normalizeCategory(val: unknown): CampusEmail['category'] {
  const upper = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/[\s&-]+/g, '_');
  if ((VALID_CATEGORIES as readonly string[]).includes(upper)) {
    return upper as CampusEmail['category'];
  }
  if (upper.includes('EXAM')) return 'EXAMINATIONS';
  if (upper.includes('ASSIGN')) return 'ASSIGNMENTS';
  if (upper.includes('PLACE') || upper.includes('CAREER') || upper.includes('RECRUIT')) return 'PLACEMENT';
  if (upper.includes('INTERN')) return 'INTERNSHIP';
  if (upper.includes('FEE') || upper.includes('ADMIN') || upper.includes('FINANC')) return 'FEES_AND_ADMIN';
  if (upper.includes('ACADEM')) return 'ACADEMIC_NOTICES';
  if (upper.includes('CLUB')) return 'CLUB_ACTIVITIES';
  if (upper.includes('EVENT') || upper.includes('HACK')) return 'EVENTS';
  if (upper.includes('SURVEY') || upper.includes('FEEDBACK')) return 'SURVEYS';
  return 'GENERAL_ANNOUNCEMENTS';
}

function ensureNonEmptyString(val: unknown, fallback: string, maxLen: number): string {
  const cleaned = String(val ?? '').trim();
  const finalStr = cleaned.length > 0 ? cleaned : fallback;
  return finalStr.slice(0, maxLen);
}

// Sanitize email payload to strictly satisfy firebase-blueprint.json & firestore.rules boundaries
function sanitizeEmailForFirestore(email: CampusEmail, uid: string) {
  const safeId =
    String(email.id || '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 128) || 'email_1';
  const safeSubject = ensureNonEmptyString(email.subject, '(No Subject)', 500);
  const safePreview = String(email.preview ?? '').trim().slice(0, 1000);
  const safeBody = ensureNonEmptyString(email.body, safePreview || safeSubject, 15000);
  const rawConf = Number(email.confidence);
  const safeConf = Number.isFinite(rawConf)
    ? Math.max(0.01, Math.min(0.99, Number(rawConf.toFixed(2))))
    : 0.85;

  return {
    id: safeId,
    ownerId: uid,
    senderName: ensureNonEmptyString(email.senderName, 'Campus Sender', 200),
    sender: ensureNonEmptyString(email.sender, 'no-reply@campus.edu', 256),
    subject: safeSubject,
    preview: safePreview,
    body: safeBody,
    receivedAt: ensureNonEmptyString(email.receivedAt, new Date().toISOString(), 64),
    priority: normalizePriority(email.priority),
    category: normalizeCategory(email.category),
    summary: ensureNonEmptyString(email.summary, safePreview || safeSubject, 1000),
    reason: ensureNonEmptyString(email.reason, 'Classified by CampusMail AI.', 1000),
    requiredAction: String(email.requiredAction ?? '').trim().slice(0, 1000),
    deadline: String(email.deadline ?? '').trim().slice(0, 64),
    deadlineTask: String(email.deadlineTask ?? '').trim().slice(0, 300),
    deadlineUncertain: Boolean(email.deadlineUncertain),
    deadlineConfirmed: Boolean(email.deadlineConfirmed),
    isCompleted: Boolean(email.isCompleted),
    confidence: safeConf,
    userCorrected: Boolean(email.userCorrected),
    isRead: Boolean(email.isRead),
    isPinned: Boolean(email.isPinned),
    snoozedUntil: String(email.snoozedUntil ?? '').trim().slice(0, 64),
    reminder24h: Boolean(email.reminder24h),
    reminder12h: Boolean(email.reminder12h),
    reminder1h: Boolean(email.reminder1h),
  };
}

// Track which email documents have been confirmed to exist in Firestore for the active session
const persistedEmailDocs = new Set<string>();

const MUTABLE_EMAIL_FIELDS = [
  'priority',
  'category',
  'summary',
  'reason',
  'requiredAction',
  'deadline',
  'deadlineTask',
  'deadlineUncertain',
  'deadlineConfirmed',
  'isCompleted',
  'confidence',
  'userCorrected',
  'isRead',
  'isPinned',
  'snoozedUntil',
  'reminder24h',
  'reminder12h',
  'reminder1h',
] as const;

export function saveRealGmailCache(uid: string, emails: CampusEmail[]): void {
  try {
    const realOnly = emails.filter((e) => !String(e.id).startsWith('email_'));
    localStorage.setItem(`campusmail_real_inbox_${uid}`, JSON.stringify(realOnly));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRealGmailCache(uid: string): CampusEmail[] {
  try {
    const raw = localStorage.getItem(`campusmail_real_inbox_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e: any) => e && e.id && !String(e.id).startsWith('email_'));
  } catch {
    return [];
  }
}

export async function fetchUserEmailsFromFirestore(uid: string): Promise<CampusEmail[]> {
  const path = `users/${uid}/emails`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const firestoreEmails = snap.docs
      .map((d) => {
        const data = d.data();
        persistedEmailDocs.add(`${uid}:${d.id}`);
        return {
          id: data.id,
          ownerId: data.ownerId,
          senderName: data.senderName,
          sender: data.sender,
          subject: data.subject,
          preview: data.preview,
          body: data.body,
          receivedAt: data.receivedAt,
          priority: normalizePriority(data.priority),
          category: normalizeCategory(data.category),
          summary: data.summary,
          reason: data.reason,
          requiredAction: data.requiredAction,
          deadline: data.deadline,
          deadlineTask: data.deadlineTask,
          deadlineUncertain: Boolean(data.deadlineUncertain),
          deadlineConfirmed: Boolean(data.deadlineConfirmed),
          isCompleted: Boolean(data.isCompleted),
          confidence: Number(data.confidence ?? 0.9),
          userCorrected: Boolean(data.userCorrected),
          isRead: Boolean(data.isRead),
          isPinned: Boolean(data.isPinned),
          snoozedUntil: data.snoozedUntil || '',
          reminder24h: Boolean(data.reminder24h),
          reminder12h: Boolean(data.reminder12h),
          reminder1h: Boolean(data.reminder1h),
        } as CampusEmail;
      })
      // Never return hardcoded sample demo emails (email_*) as part of a real user's inbox
      .filter((e) => !String(e.id).startsWith('email_'));

    // Merge with locally cached 100+ real Gmail inbox items so all 100+ real emails remain available across reloads
    const cachedReal = loadRealGmailCache(uid);
    if (cachedReal.length === 0) {
      return firestoreEmails;
    }
    const firestoreMap = new Map<string, CampusEmail>();
    for (const fe of firestoreEmails) {
      firestoreMap.set(fe.id, fe);
    }
    const mergedMap = new Map<string, CampusEmail>();
    for (const ce of cachedReal) {
      mergedMap.set(ce.id, firestoreMap.get(ce.id) || ce);
    }
    for (const fe of firestoreEmails) {
      if (!mergedMap.has(fe.id)) {
        mergedMap.set(fe.id, fe);
      }
    }
    return Array.from(mergedMap.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapFirestoreEmailDoc(data: Record<string, any>): CampusEmail {
  return {
    id: data.id,
    ownerId: data.ownerId,
    senderName: data.senderName,
    sender: data.sender,
    subject: data.subject,
    preview: data.preview,
    body: data.body,
    receivedAt: data.receivedAt,
    priority: normalizePriority(data.priority),
    category: normalizeCategory(data.category),
    summary: data.summary,
    reason: data.reason,
    requiredAction: data.requiredAction,
    deadline: data.deadline,
    deadlineTask: data.deadlineTask,
    deadlineUncertain: Boolean(data.deadlineUncertain),
    deadlineConfirmed: Boolean(data.deadlineConfirmed),
    isCompleted: Boolean(data.isCompleted),
    confidence: Number(data.confidence ?? 0.9),
    userCorrected: Boolean(data.userCorrected),
    isRead: Boolean(data.isRead),
    isPinned: Boolean(data.isPinned),
    snoozedUntil: data.snoozedUntil || '',
    reminder24h: Boolean(data.reminder24h),
    reminder12h: Boolean(data.reminder12h),
    reminder1h: Boolean(data.reminder1h),
  } as CampusEmail;
}

/**
 * Real-time Firestore subscription for the signed-in user's emails (bounded with limit(200)).
 * Never writes inside the snapshot callback. Merges with cached real Gmail emails so all
 * synced messages remain available and update dynamically across tabs and devices.
 */
export function subscribeToUserEmails(
  uid: string,
  onData: (emails: CampusEmail[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/emails`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snap) => {
      const firestoreEmails = snap.docs
        .map((d) => {
          persistedEmailDocs.add(`${uid}:${d.id}`);
          return mapFirestoreEmailDoc(d.data());
        })
        .filter((e) => !String(e.id).startsWith('email_'));

      const cachedReal = loadRealGmailCache(uid);
      if (cachedReal.length === 0) {
        onData(firestoreEmails);
        return;
      }

      const firestoreMap = new Map<string, CampusEmail>();
      for (const fe of firestoreEmails) {
        firestoreMap.set(fe.id, fe);
      }
      const mergedMap = new Map<string, CampusEmail>();
      for (const ce of cachedReal) {
        mergedMap.set(ce.id, firestoreMap.get(ce.id) || ce);
      }
      for (const fe of firestoreEmails) {
        if (!mergedMap.has(fe.id)) {
          mergedMap.set(fe.id, fe);
        }
      }
      onData(Array.from(mergedMap.values()));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Real-time Firestore subscription for user corrections (bounded with limit(30)).
 */
export function subscribeToUserCorrections(
  uid: string,
  onData: (corrections: UserCorrection[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/corrections`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(30)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          ownerId: data.ownerId,
          emailId: data.emailId,
          sender: data.sender,
          subject: data.subject,
          previousPriority: data.previousPriority,
          newPriority: data.newPriority,
          previousCategory: data.previousCategory,
          newCategory: data.newCategory,
          correctedDeadline: data.correctedDeadline || '',
          note: data.note || '',
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : typeof data.createdAt === 'string'
              ? data.createdAt
              : new Date().toISOString(),
        } as UserCorrection;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Real-time Firestore subscription for user preferences document.
 */
export function subscribeToUserPreferences(
  uid: string,
  onData: (prefs: UserPreferences) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const prefId = 'settings';
  const path = `users/${uid}/preferences/${prefId}`;
  const ref = doc(db, 'users', uid, 'preferences', prefId);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onData({
        id: d.id,
        ownerId: d.ownerId,
        reminder24h: Boolean(d.reminder24h),
        reminder12h: Boolean(d.reminder12h),
        reminder1h: Boolean(d.reminder1h),
        dailySummaryEnabled: Boolean(d.dailySummaryEnabled),
        dailySummaryTime: d.dailySummaryTime || '08:00',
        defaultSort: d.defaultSort === 'CHRONOLOGICAL' ? 'CHRONOLOGICAL' : 'PRIORITY',
        seededDemo: Boolean(d.seededDemo),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveEmailToFirestore(uid: string, email: CampusEmail): Promise<void> {
  await upsertEmailInFirestore(uid, email);
}

export async function upsertEmailInFirestore(
  uid: string,
  fullEmail: CampusEmail,
  updates?: Partial<CampusEmail>
): Promise<void> {
  const merged = updates ? { ...fullEmail, ...updates } : fullEmail;
  const sanitized = sanitizeEmailForFirestore(merged, uid);
  const path = `users/${uid}/emails/${sanitized.id}`;
  const docKey = `${uid}:${sanitized.id}`;
  try {
    const ref = doc(db, 'users', uid, 'emails', sanitized.id);
    if (!persistedEmailDocs.has(docKey)) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        persistedEmailDocs.add(docKey);
      }
    }

    if (persistedEmailDocs.has(docKey)) {
      const mutablePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      const fieldsToPick =
        updates && Object.keys(updates).length > 0
          ? MUTABLE_EMAIL_FIELDS.filter((k) => k in updates)
          : MUTABLE_EMAIL_FIELDS;
      for (const key of fieldsToPick) {
        mutablePayload[key] = sanitized[key];
      }
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      persistedEmailDocs.add(docKey);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialEmailsBatch(uid: string, emails: CampusEmail[]): Promise<void> {
  const realEmails = emails.filter((e) => !String(e.id).startsWith('email_'));
  saveRealGmailCache(uid, realEmails);

  // Prioritize persisting urgent, deadline-bearing, and important emails first using safe existence-checked upserts
  const prioritized = [...realEmails].sort((a, b) => {
    const score = (e: CampusEmail) =>
      (e.priority === 'URGENT' ? 4 : e.priority === 'IMPORTANT' ? 2 : 0) +
      (e.deadline ? 3 : 0);
    return score(b) - score(a);
  });

  for (const email of prioritized.slice(0, 25)) {
    try {
      await upsertEmailInFirestore(uid, email);
    } catch {
      // Continue syncing remaining emails if any individual document fails
    }
  }
}

export async function updateEmailFieldsInFirestore(
  uid: string,
  emailId: string,
  updates: Partial<
    Pick<
      CampusEmail,
      | 'priority'
      | 'category'
      | 'summary'
      | 'reason'
      | 'requiredAction'
      | 'deadline'
      | 'deadlineTask'
      | 'deadlineUncertain'
      | 'deadlineConfirmed'
      | 'isCompleted'
      | 'confidence'
      | 'userCorrected'
      | 'isRead'
      | 'isPinned'
      | 'snoozedUntil'
      | 'reminder24h'
      | 'reminder12h'
      | 'reminder1h'
    >
  >
): Promise<void> {
  const safeId = emailId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/emails/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'emails', safeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    persistedEmailDocs.add(`${uid}:${safeId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmailFromFirestore(uid: string, emailId: string): Promise<void> {
  const safeId = emailId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/emails/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'emails', safeId));
    persistedEmailDocs.delete(`${uid}:${safeId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCorrectionsFromFirestore(uid: string): Promise<UserCorrection[]> {
  const path = `users/${uid}/corrections`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        emailId: data.emailId,
        sender: data.sender,
        subject: data.subject,
        previousPriority: data.previousPriority,
        newPriority: data.newPriority,
        previousCategory: data.previousCategory,
        newCategory: data.newCategory,
        correctedDeadline: data.correctedDeadline || '',
        note: data.note || '',
        createdAt: new Date().toISOString(),
      } as UserCorrection;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCorrectionToFirestore(
  uid: string,
  correction: UserCorrection
): Promise<void> {
  const safeId = correction.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeEmailId = correction.emailId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/corrections/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'corrections', safeId), {
      id: safeId,
      ownerId: uid,
      emailId: safeEmailId,
      sender: correction.sender.slice(0, 256),
      subject: correction.subject.slice(0, 500),
      previousPriority: correction.previousPriority.slice(0, 32),
      newPriority: correction.newPriority.slice(0, 32),
      previousCategory: correction.previousCategory.slice(0, 64),
      newCategory: correction.newCategory.slice(0, 64),
      correctedDeadline: (correction.correctedDeadline || '').slice(0, 64),
      note: (correction.note || '').slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOrCreateUserPreferences(uid: string): Promise<UserPreferences> {
  const prefId = 'settings';
  const path = `users/${uid}/preferences/${prefId}`;
  try {
    const ref = doc(db, 'users', uid, 'preferences', prefId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        id: d.id,
        ownerId: d.ownerId,
        reminder24h: Boolean(d.reminder24h),
        reminder12h: Boolean(d.reminder12h),
        reminder1h: Boolean(d.reminder1h),
        dailySummaryEnabled: Boolean(d.dailySummaryEnabled),
        dailySummaryTime: d.dailySummaryTime || '08:00',
        defaultSort: d.defaultSort === 'CHRONOLOGICAL' ? 'CHRONOLOGICAL' : 'PRIORITY',
        seededDemo: Boolean(d.seededDemo),
      };
    }

    const defaultPrefs: UserPreferences = {
      id: prefId,
      ownerId: uid,
      reminder24h: true,
      reminder12h: true,
      reminder1h: true,
      dailySummaryEnabled: true,
      dailySummaryTime: '08:00',
      defaultSort: 'PRIORITY',
      seededDemo: false,
    };

    if (auth.currentUser?.emailVerified) {
      await setDoc(ref, {
        ...defaultPrefs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return defaultPrefs;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserPreferencesInFirestore(
  uid: string,
  updates: Partial<
    Pick<
      UserPreferences,
      | 'reminder24h'
      | 'reminder12h'
      | 'reminder1h'
      | 'dailySummaryEnabled'
      | 'dailySummaryTime'
      | 'defaultSort'
      | 'seededDemo'
    >
  >
): Promise<void> {
  const prefId = 'settings';
  const path = `users/${uid}/preferences/${prefId}`;
  try {
    const ref = doc(db, 'users', uid, 'preferences', prefId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: prefId,
        ownerId: uid,
        reminder24h: updates.reminder24h ?? true,
        reminder12h: updates.reminder12h ?? true,
        reminder1h: updates.reminder1h ?? true,
        dailySummaryEnabled: updates.dailySummaryEnabled ?? true,
        dailySummaryTime: (updates.dailySummaryTime || '08:00').slice(0, 16),
        defaultSort: updates.defaultSort === 'CHRONOLOGICAL' ? 'CHRONOLOGICAL' : 'PRIORITY',
        seededDemo: Boolean(updates.seededDemo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
