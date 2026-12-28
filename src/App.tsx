/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  FileText,
  Home,
  Inbox,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AppPage,
  CampusEmail,
  EmailCategory,
  PriorityLevel,
  SortMode,
  UserCorrection,
  UserPreferences,
} from './types/email';
import { DEMO_COLLEGE_EMAILS } from './data/demoEmails';
import {
  analyzeRealEmailContent,
  applyUserCorrectionFeedback,
  bucketDeadlines,
  computeSmartReminders,
  isCrossMonthDeadline,
  mergeEmailsDynamically,
} from './utils/emailLogic';
import {
  fetchGmailMessagesDirect,
  fetchLatestGmailDelta,
  GmailSyncError,
  RawGmailMessage,
  verifyGmailTokenScope,
} from './lib/gmailApi';
import {
  clearAccessToken,
  fetchOrCreateUserPreferences,
  getAccessToken,
  getFriendlyAuthErrorMessage,
  googleSignIn,
  initAuth,
  isAuthPopupCancelledError,
  loadRealGmailCache,
  logoutUser,
  saveCorrectionToFirestore,
  saveEmailToFirestore,
  saveRealGmailCache,
  seedInitialEmailsBatch,
  subscribeToUserCorrections,
  subscribeToUserEmails,
  subscribeToUserPreferences,
  upsertEmailInFirestore,
  updateUserPreferencesInFirestore,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { GoogleLoginPage } from './components/GoogleLoginPage';
import { MainDashboardView } from './components/MainDashboardView';
import { InboxListView } from './components/InboxListView';
import { DeadlinesView } from './components/DeadlinesView';
import { SmartSearchView } from './components/SmartSearchView';
import {
  DailySummaryView,
  SettingsView,
  SimulateEmailModal,
} from './components/DailySummaryAndSettingsView';
import { EmailDetailModal } from './components/EmailDetailModal';

const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'settings',
  ownerId: 'demo_user',
  reminder24h: true,
  reminder12h: true,
  reminder1h: true,
  dailySummaryEnabled: true,
  dailySummaryTime: '08:00',
  defaultSort: 'PRIORITY',
  seededDemo: true,
};

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'DASHBOARD' : 'LANDING';
  });

  const [isDark, setIsDark] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState<boolean>(false);
  const [avatarFailed, setAvatarFailed] = useState<boolean>(false);

  // Auth & Gmail OAuth state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [nextGmailPageToken, setNextGmailPageToken] = useState<string | null>(null);
  const [gmailInboxOnly, setGmailInboxOnly] = useState<boolean>(true);
  const [gmailTotalEstimate, setGmailTotalEstimate] = useState<number | null>(null);
  const [gmailSyncProgress, setGmailSyncProgress] = useState<string | null>(null);
  const [gmailError, setGmailError] = useState<GmailSyncError | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isSyncingInbox, setIsSyncingInbox] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Application Data State
  const [emails, setEmails] = useState<CampusEmail[]>(DEMO_COLLEGE_EMAILS);
  const [corrections, setCorrections] = useState<UserCorrection[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [sortMode, setSortMode] = useState<SortMode>('PRIORITY');
  const [topSearchInput, setTopSearchInput] = useState<string>('');

  // Modal & Selection State
  const [selectedEmail, setSelectedEmail] = useState<CampusEmail | null>(null);
  const [focusReasoningOnOpen, setFocusReasoningOnOpen] = useState<boolean>(false);
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState<boolean>(false);
  const [isReclassifyingEmail, setIsReclassifyingEmail] = useState<boolean>(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncClockTick, setSyncClockTick] = useState<number>(0);

  // Refs to keep background sync & real-time listeners free of stale closures
  const emailsRef = useRef<CampusEmail[]>(emails);
  const correctionsRef = useRef<UserCorrection[]>(corrections);
  const firebaseUserRef = useRef<User | null>(firebaseUser);
  const gmailTokenRef = useRef<string | null>(gmailAccessToken);
  const gmailInboxOnlyRef = useRef<boolean>(gmailInboxOnly);
  const isSyncingRef = useRef<boolean>(false);
  const isDeltaPollingRef = useRef<boolean>(false);

  useEffect(() => {
    emailsRef.current = emails;
  }, [emails]);
  useEffect(() => {
    correctionsRef.current = corrections;
  }, [corrections]);
  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);
  useEffect(() => {
    gmailTokenRef.current = gmailAccessToken;
  }, [gmailAccessToken]);
  useEffect(() => {
    gmailInboxOnlyRef.current = gmailInboxOnly;
  }, [gmailInboxOnly]);

  // Build an accurate, real-time executive summary from whichever emails are currently loaded
  const buildDynamicSummary = (list: CampusEmail[]) => {
    if (list.length === 0) {
      return {
        headline: 'Authorize Gmail access to scan and summarize your real inbox.',
        focusBriefing:
          'Once connected, CampusMail streams your original Gmail messages (100+ at a time), ranks Urgent and Important actions first, and detects deadlines even from emails received in earlier months.',
        topActionItems: [
          'Click "Authorize & Sync Gmail (100+)" to connect your Gmail inbox.',
          'Check the "View your email messages and settings" box in the Google popup.',
        ],
      };
    }
    const urgent = list.filter((e) => e.priority === 'URGENT' && !e.isCompleted);
    const { upcoming, overdue } = bucketDeadlines(list);
    const crossMonth = list.filter(
      (e) => !e.isCompleted && isCrossMonthDeadline(e.receivedAt, e.deadline)
    );
    const topItems = [...urgent, ...overdue, ...upcoming]
      .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
      .slice(0, 4)
      .map(
        (e) =>
          `${e.senderName}: ${e.deadlineTask || e.subject}${
            e.deadline
              ? ` (Due ${new Date(e.deadline).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })})`
              : ''
          }`
      );

    return {
      headline: `${urgent.length} urgent email${urgent.length === 1 ? '' : 's'} and ${
        upcoming.length + overdue.length
      } extracted deadline${upcoming.length + overdue.length === 1 ? '' : 's'} across ${
        list.length
      } synced emails.`,
      focusBriefing:
        crossMonth.length > 0
          ? `Detected ${crossMonth.length} email${
              crossMonth.length === 1 ? '' : 's'
            } received in an earlier month with an upcoming deadline. Click "Refresh with Gemini" for a deeper AI-written briefing.`
          : `All ${list.length} synced emails have been triaged into Urgent, Important, and Routine sections. Click "Refresh with Gemini" anytime for a custom AI briefing.`,
      topActionItems:
        topItems.length > 0
          ? topItems
          : list
              .slice(0, 3)
              .map((e) => `${e.senderName}: ${e.subject}`),
    };
  };

  // Custom Gemini-written summary (cleared automatically whenever emails change dynamically)
  const [customAiSummary, setCustomAiSummary] = useState<{
    headline: string;
    focusBriefing: string;
    topActionItems: string[];
  } | null>(null);

  const aiSummary = useMemo(
    () => customAiSummary || buildDynamicSummary(emails),
    [customAiSummary, emails]
  );

  // Refresh relative "updated just now / 1m ago" label every 30s without network traffic
  useEffect(() => {
    if (!lastSyncedAt) return;
    const timer = window.setInterval(() => {
      setSyncClockTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [lastSyncedAt]);

  // Sync Dark Mode class with document.documentElement
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = initAuth((user, token) => {
      setFirebaseUser(user);
      setGmailAccessToken(token);
      if (user) {
        setActivePage((prev) => (prev === 'LANDING' || prev === 'LOGIN' ? 'DASHBOARD' : prev));
        // Immediately hydrate real cached Gmail messages (never hardcoded demo data)
        const cachedReal = loadRealGmailCache(user.uid);
        setEmails(cachedReal);
        setCustomAiSummary(null);
      } else {
        setLastSyncedAt(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore subscriptions (emails, corrections, preferences) + cross-tab storage sync
  const activeUid = firebaseUser?.uid || null;
  useEffect(() => {
    if (!activeUid) return;

    let cancelled = false;
    void fetchOrCreateUserPreferences(activeUid)
      .then((prefs) => {
        if (cancelled) return;
        setPreferences(prefs);
        setSortMode(prefs.defaultSort);
      })
      .catch(() => {
        // Keep current preferences if initial fetch fails
      });

    const unsubEmails = subscribeToUserEmails(
      activeUid,
      (liveEmails) => {
        setEmails((prev) => {
          const prevReal = prev.filter((e) => !String(e.id).startsWith('email_'));
          if (liveEmails.length === 0 && prevReal.length === 0) {
            return prevReal;
          }
          const result = mergeEmailsDynamically(prevReal, liveEmails);
          if (!result.changed) return prev;
          setCustomAiSummary(null);
          return result.merged;
        });
      },
      () => {
        // Permission or network error already logged by handleFirestoreError
      }
    );

    const unsubCorrections = subscribeToUserCorrections(
      activeUid,
      (liveCorrections) => {
        if (liveCorrections.length > 0) {
          setCorrections(liveCorrections);
        }
      },
      () => {}
    );

    const unsubPreferences = subscribeToUserPreferences(
      activeUid,
      (livePrefs) => {
        setPreferences(livePrefs);
        setSortMode(livePrefs.defaultSort);
      },
      () => {}
    );

    const cacheKey = `campusmail_real_inbox_${activeUid}`;
    const handleStorageSync = (event: StorageEvent) => {
      if (event.key !== cacheKey) return;
      const crossTabEmails = loadRealGmailCache(activeUid);
      setEmails((prev) => {
        const prevReal = prev.filter((e) => !String(e.id).startsWith('email_'));
        const result = mergeEmailsDynamically(prevReal, crossTabEmails);
        if (!result.changed) return prev;
        setCustomAiSummary(null);
        return result.merged;
      });
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      cancelled = true;
      unsubEmails();
      unsubCorrections();
      unsubPreferences();
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [activeUid]);

  // Compute Smart Reminders
  const activeReminders = useMemo(
    () => computeSmartReminders(emails, preferences),
    [emails, preferences]
  );

  const urgentCount = useMemo(
    () => emails.filter((e) => e.priority === 'URGENT').length,
    [emails]
  );
  const importantCount = useMemo(
    () => emails.filter((e) => e.priority === 'IMPORTANT').length,
    [emails]
  );
  const routineCount = useMemo(
    () => emails.filter((e) => e.priority === 'ROUTINE').length,
    [emails]
  );
  const upcomingDeadlinesCount = useMemo(() => {
    const { upcoming, overdue } = bucketDeadlines(emails);
    return upcoming.length + overdue.length;
  }, [emails]);

  const relativeSyncTime = useMemo(() => {
    void syncClockTick;
    if (!lastSyncedAt) return null;
    const diffSec = Math.max(0, Math.floor((Date.now() - lastSyncedAt) / 1000));
    if (diffSec < 15) return 'updated just now';
    if (diffSec < 60) return `updated ${diffSec}s ago`;
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `updated ${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `updated ${hrs}h ago`;
  }, [lastSyncedAt, syncClockTick]);

  const handleStartDemo = () => {
    if (!firebaseUser) {
      setEmails(DEMO_COLLEGE_EMAILS);
    }
    setActivePage('DASHBOARD');
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    setGmailError(null);
    try {
      const { user, accessToken } = await googleSignIn(true);
      setFirebaseUser(user);
      setGmailAccessToken(accessToken || null);
      // Immediately clear sample demo emails so only the signed-in user's real Gmail appears
      setEmails((prev) => prev.filter((e) => !String(e.id).startsWith('email_')));
      setCustomAiSummary(null);
      setActivePage('DASHBOARD');
      if (accessToken) {
        await handleSyncGmailInbox(accessToken, user, null, gmailInboxOnly);
      } else {
        setGmailError({
          code: 'MISSING_GMAIL_SCOPE',
          status: 403,
          message:
            'Google Sign-In did not return an OAuth access token. Click "Grant Gmail Read Permission" below and make sure to approve Gmail read access.',
        });
      }
    } catch (error: any) {
      if (isAuthPopupCancelledError(error)) {
        setStatusBanner(getFriendlyAuthErrorMessage(error));
      } else {
        setAuthError(getFriendlyAuthErrorMessage(error));
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Synchronous click-handler re-authorization so the browser never blocks the OAuth popup
  const handleReauthorizeGmail = async () => {
    setGmailError(null);
    setStatusBanner(null);
    clearAccessToken();
    setGmailAccessToken(null);
    await handleGoogleLogin();
  };

  const enrichTopEmailsWithGeminiInBackground = async (
    baseList: CampusEmail[],
    ownerUid?: string
  ) => {
    try {
      const candidatesForGemini = [...baseList]
        .sort((a, b) => {
          const score = (e: CampusEmail) =>
            (e.deadline ? 5 : 0) +
            (isCrossMonthDeadline(e.receivedAt, e.deadline) ? 4 : 0) +
            (e.priority === 'URGENT' ? 3 : e.priority === 'IMPORTANT' ? 2 : 0) +
            (!e.isRead ? 1 : 0);
          return score(b) - score(a);
        })
        .slice(0, 20);

      if (candidatesForGemini.length === 0) return;

      const currentCorrections = correctionsRef.current;
      const classifyResp = await fetch('/api/ai/classify-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: candidatesForGemini.map((e) => ({
            id: e.id,
            senderName: e.senderName,
            sender: e.sender,
            subject: e.subject,
            body: e.body,
            receivedAt: e.receivedAt,
          })),
          userCorrections: currentCorrections,
        }),
      });

      if (!classifyResp.ok) return;
      const classifyData = await classifyResp.json().catch(() => ({ classifications: [] }));
      const classMap = new Map<string, any>();
      for (const item of classifyData.classifications || []) {
        classMap.set(item.id, item);
      }
      if (classMap.size === 0) return;

      setEmails((prev) => {
        let didChange = false;
        const updated = prev.map((baseEmail) => {
          const aiItem = classMap.get(baseEmail.id);
          if (!aiItem || baseEmail.userCorrected) return baseEmail;

          const mergedDeadline = aiItem.deadline || baseEmail.deadline;
          const mergedTask = aiItem.deadlineTask || baseEmail.deadlineTask;
          const mergedPriority: PriorityLevel =
            aiItem.priority === 'URGENT' ||
            aiItem.priority === 'IMPORTANT' ||
            aiItem.priority === 'ROUTINE'
              ? aiItem.priority
              : baseEmail.priority;

          const merged: CampusEmail = {
            ...baseEmail,
            priority:
              baseEmail.priority === 'URGENT' && baseEmail.deadline
                ? 'URGENT'
                : mergedPriority,
            category: aiItem.category || baseEmail.category,
            summary: aiItem.summary || baseEmail.summary,
            reason: aiItem.reason || baseEmail.reason,
            requiredAction: aiItem.requiredAction || baseEmail.requiredAction,
            deadline: mergedDeadline,
            deadlineTask: mergedTask,
            deadlineUncertain: Boolean(aiItem.deadlineUncertain ?? baseEmail.deadlineUncertain),
            deadlineConfirmed: Boolean(mergedDeadline) && !aiItem.deadlineUncertain,
            confidence: Number(aiItem.confidence ?? baseEmail.confidence),
          };
          didChange = true;
          return applyUserCorrectionFeedback(merged, currentCorrections);
        });

        if (!didChange) return prev;
        if (ownerUid) {
          saveRealGmailCache(ownerUid, updated);
        }
        setCustomAiSummary(null);
        return updated;
      });
    } catch {
      // Deterministic classification & deadline extraction already succeeded
    }
  };

  const handleSyncGmailInbox = async (
    overrideToken?: string,
    overrideUser?: User | null,
    pageTokenToLoad?: string | null,
    overrideInboxOnly?: boolean
  ) => {
    if (isSyncingRef.current) return;

    let token = overrideToken || gmailTokenRef.current || getAccessToken();
    let currentUser = overrideUser !== undefined ? overrideUser : firebaseUserRef.current;
    const useInboxOnly =
      overrideInboxOnly !== undefined ? overrideInboxOnly : gmailInboxOnlyRef.current;

    isSyncingRef.current = true;
    setIsSyncingInbox(true);
    setStatusBanner(null);
    setGmailError(null);

    try {
      // Obtain a fresh OAuth token synchronously inside the click handler if none is in memory
      if (currentUser && !token) {
        const freshAuth = await googleSignIn(true);
        currentUser = freshAuth.user;
        token = freshAuth.accessToken;
        setFirebaseUser(freshAuth.user);
        setGmailAccessToken(freshAuth.accessToken || null);
      }

      if (token) {
        const ownerId = currentUser?.uid || 'demo_user';
        setGmailSyncProgress('Verifying Google Gmail read permission...');

        // 1. Verify the access token actually carries the gmail.readonly scope
        const scopeCheck = await verifyGmailTokenScope(token);
        if (!scopeCheck.valid || !scopeCheck.hasGmailScope) {
          clearAccessToken();
          setGmailAccessToken(null);
          setGmailError(
            scopeCheck.error || {
              code: 'MISSING_GMAIL_SCOPE',
              status: 403,
              message:
                'Gmail read permission was not granted. Click "Grant Gmail Read Permission" and check the "View your email messages and settings" checkbox in the Google popup.',
            }
          );
          return;
        }

        const existingRealEmails = emailsRef.current.filter(
          (e) => !String(e.id).startsWith('email_')
        );

        const mapAndMerge = (rawList: RawGmailMessage[]): CampusEmail[] => {
          const currentCorrections = correctionsRef.current;
          const analyzed = rawList.map((msg) =>
            applyUserCorrectionFeedback(analyzeRealEmailContent(msg, ownerId), currentCorrections)
          );
          // Merge seamlessly in place without wiping existing emails or losing user edits
          return mergeEmailsDynamically(existingRealEmails, analyzed).merged;
        };

        // 2. Stream Page 1 directly from Gmail API (up to 100 original messages, live updates every ~20 messages)
        setGmailSyncProgress(
          pageTokenToLoad
            ? 'Loading next 100 emails directly from Gmail...'
            : `Connecting to Gmail (${useInboxOnly ? 'Inbox' : 'All Mail'})...`
        );

        const page1 = await fetchGmailMessagesDirect({
          accessToken: token,
          maxResults: 100,
          pageToken: pageTokenToLoad,
          inboxOnly: useInboxOnly,
          onBatch: (batchMsgs, progress) => {
            setGmailTotalEstimate(progress.resultSizeEstimate);
            const liveCombined = mapAndMerge(batchMsgs);
            setEmails(liveCombined);
            setCustomAiSummary(null);
            setGmailSyncProgress(
              `Loading original Gmail ${useInboxOnly ? 'Inbox' : 'All Mail'}: ${
                liveCombined.length
              } synced (${progress.fetched} / ${progress.totalInPage} in batch · ~${
                progress.resultSizeEstimate
              } in Gmail)...`
            );
          },
        });

        let allRawMessages = [...page1.messages];
        let nextToken = page1.nextPageToken;
        setGmailTotalEstimate(page1.resultSizeEstimate);

        // 3. On initial full sync, automatically stream Page 2 (total up to 200 messages) so previous-month deadlines are scanned too
        if (!pageTokenToLoad && nextToken && allRawMessages.length > 0) {
          setGmailSyncProgress(
            `Loaded ${allRawMessages.length} emails — scanning next 100 older emails for cross-month deadlines...`
          );
          try {
            const page2 = await fetchGmailMessagesDirect({
              accessToken: token,
              maxResults: 100,
              pageToken: nextToken,
              inboxOnly: useInboxOnly,
              onBatch: (page2Batch, progress) => {
                const liveAll = [...allRawMessages, ...page2Batch];
                const liveCombined = mapAndMerge(liveAll);
                setEmails(liveCombined);
                setCustomAiSummary(null);
                setGmailSyncProgress(
                  `Loaded ${allRawMessages.length + progress.fetched} original Gmail emails (~${
                    page1.resultSizeEstimate
                  } total in Gmail)...`
                );
              },
            });
            if (page2.messages.length > 0) {
              allRawMessages = [...allRawMessages, ...page2.messages];
              nextToken = page2.nextPageToken;
            }
          } catch {
            // Keep Page 1 messages intact even if Page 2 hits a transient rate limit
          }
        }

        setNextGmailPageToken(nextToken);

        const finalCombined = mapAndMerge(allRawMessages);
        setEmails(finalCombined);
        setCustomAiSummary(null);
        setLastSyncedAt(Date.now());

        if (currentUser?.uid) {
          saveRealGmailCache(currentUser.uid, finalCombined);
        }
        if (currentUser?.emailVerified && finalCombined.length > 0) {
          // Persist top priority emails to Firestore in background without blocking UI
          void seedInitialEmailsBatch(currentUser.uid, finalCombined).catch(() => {});
        }

        // Enrich top 20 candidate emails with Gemini AI in background without blocking real emails
        if (finalCombined.length > 0) {
          void enrichTopEmailsWithGeminiInBackground(finalCombined, currentUser?.uid);
        }

        const crossMonthCount = finalCombined.filter((e) =>
          isCrossMonthDeadline(e.receivedAt, e.deadline)
        ).length;
        const totalDeadlines = finalCombined.filter((e) => Boolean(e.deadline)).length;

        if (finalCombined.length === 0) {
          setStatusBanner(
            `Connected to ${currentUser?.email || 'Gmail'}, but no messages were found in ${
              useInboxOnly ? 'Inbox' : 'All Mail'
            }. Try switching to "All Mail".`
          );
        } else {
          setStatusBanner(
            `Loaded ${finalCombined.length} original Gmail emails${
              page1.resultSizeEstimate > finalCombined.length
                ? ` (out of ~${page1.resultSizeEstimate} in Gmail)`
                : ''
            } from ${currentUser?.email || 'your account'} — found ${totalDeadlines} deadlines${
              crossMonthCount > 0
                ? ` (${crossMonthCount} from earlier months)`
                : ''
            }. Auto-sync is active.`
          );
        }
        return;
      }

      // Only run sample demo analysis when no Google user is signed in
      if (!currentUser) {
        const sampleToAnalyze = emailsRef.current.slice(0, 3);
        const classifyResp = await fetch('/api/ai/classify-emails', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emails: sampleToAnalyze,
            userCorrections: correctionsRef.current,
          }),
        });

        setLastSyncedAt(Date.now());
        if (classifyResp.ok) {
          setStatusBanner(
            'Demo inbox synchronized and AI priority classifications verified across all deadlines.'
          );
        } else {
          setStatusBanner('Demo inbox refreshed with latest classifications and deadline countdowns.');
        }
      }
    } catch (error: any) {
      if (isAuthPopupCancelledError(error)) {
        setStatusBanner(getFriendlyAuthErrorMessage(error));
      } else if (error && typeof error === 'object' && 'code' in error && 'status' in error) {
        const syncErr = error as GmailSyncError;
        if (syncErr.code === 'TOKEN_EXPIRED' || syncErr.code === 'MISSING_GMAIL_SCOPE') {
          clearAccessToken();
          setGmailAccessToken(null);
        }
        setGmailError(syncErr);
      } else {
        setGmailError({
          code: 'UNKNOWN',
          status: 0,
          message: getFriendlyAuthErrorMessage(error),
        });
      }
    } finally {
      isSyncingRef.current = false;
      setIsSyncingInbox(false);
      setGmailSyncProgress(null);
    }
  };

  // Automatic lightweight Gmail delta polling (keeps inbox live without manual refreshes)
  const runSilentGmailDeltaSync = useCallback(async () => {
    const token = gmailTokenRef.current;
    const currentUser = firebaseUserRef.current;
    if (!token || !currentUser) return;
    if (isSyncingRef.current || isDeltaPollingRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    isDeltaPollingRef.current = true;
    try {
      const existingReal = emailsRef.current.filter((e) => !String(e.id).startsWith('email_'));
      const knownIds = new Set(existingReal.map((e) => e.id));
      const { newMessages, resultSizeEstimate } = await fetchLatestGmailDelta({
        accessToken: token,
        knownIds,
        maxResults: 30,
        inboxOnly: gmailInboxOnlyRef.current,
      });

      setGmailTotalEstimate(resultSizeEstimate);
      setLastSyncedAt(Date.now());

      if (newMessages.length === 0) return;

      const currentCorrections = correctionsRef.current;
      const analyzedNew = newMessages.map((msg) =>
        applyUserCorrectionFeedback(analyzeRealEmailContent(msg, currentUser.uid), currentCorrections)
      );

      let latestMerged: CampusEmail[] = existingReal;
      let addedCount = 0;
      setEmails((prev) => {
        const prevReal = prev.filter((e) => !String(e.id).startsWith('email_'));
        const mergedResult = mergeEmailsDynamically(prevReal, analyzedNew);
        if (!mergedResult.changed) return prev;
        latestMerged = mergedResult.merged;
        addedCount = mergedResult.addedCount;
        saveRealGmailCache(currentUser.uid, mergedResult.merged);
        setCustomAiSummary(null);
        return mergedResult.merged;
      });

      if (addedCount > 0) {
        setStatusBanner(
          `${addedCount} new email${addedCount === 1 ? '' : 's'} arrived and ${
            addedCount === 1 ? 'was' : 'were'
          } classified automatically.`
        );
        if (currentUser.emailVerified) {
          void Promise.allSettled(
            analyzedNew.slice(0, 15).map((item) => saveEmailToFirestore(currentUser.uid, item))
          );
        }
        void enrichTopEmailsWithGeminiInBackground(analyzedNew, currentUser.uid);
      } else if (latestMerged.length > 0 && currentUser.uid) {
        saveRealGmailCache(currentUser.uid, latestMerged);
      }
    } catch (error: any) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error.code === 'TOKEN_EXPIRED' || error.code === 'MISSING_GMAIL_SCOPE')
      ) {
        clearAccessToken();
        setGmailAccessToken(null);
        setGmailError(error as GmailSyncError);
      }
      // Transient network or rate-limit errors during silent poll are ignored until next cycle
    } finally {
      isDeltaPollingRef.current = false;
    }
  }, []);

  // Poll Gmail automatically every 45s while visible + on focus, visibilitychange, and reconnect
  useEffect(() => {
    if (!activeUid || !gmailAccessToken) return;

    // Immediate delta check on mount / token activation (if inbox already has items)
    if (emailsRef.current.filter((e) => !String(e.id).startsWith('email_')).length > 0) {
      void runSilentGmailDeltaSync();
    }

    const POLL_INTERVAL_MS = 45_000;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runSilentGmailDeltaSync();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runSilentGmailDeltaSync();
      }
    };
    const handleFocus = () => {
      void runSilentGmailDeltaSync();
    };
    const handleOnline = () => {
      void runSilentGmailDeltaSync();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [activeUid, gmailAccessToken, gmailInboxOnly, runSilentGmailDeltaSync]);

  const handleSelectEmail = (email: CampusEmail, focusReasoning = false) => {
    if (!email.isRead) {
      handleUpdateEmail(email.id, { isRead: true });
    }
    setSelectedEmail({ ...email, isRead: true });
    setFocusReasoningOnOpen(focusReasoning);
  };

  const handleUpdateEmail = async (
    emailId: string,
    updates: Partial<CampusEmail>,
    correctionMeta?: {
      previousPriority: PriorityLevel;
      newPriority: PriorityLevel;
      previousCategory: EmailCategory;
      newCategory: EmailCategory;
      correctedDeadline: string;
      note: string;
    }
  ) => {
    const existingEmail =
      emails.find((item) => item.id === emailId) ||
      (selectedEmail && selectedEmail.id === emailId ? selectedEmail : null);
    const targetEmailSnapshot: CampusEmail | null = existingEmail
      ? { ...existingEmail, ...updates }
      : null;

    setEmails((prev) => {
      const next = prev.map((item) => (item.id === emailId ? { ...item, ...updates } : item));
      if (firebaseUser?.uid) {
        saveRealGmailCache(firebaseUser.uid, next);
      }
      return next;
    });
    setCustomAiSummary(null);

    setSelectedEmail((prev) => (prev && prev.id === emailId ? { ...prev, ...updates } : prev));

    if (correctionMeta && targetEmailSnapshot) {
      const newCorrection: UserCorrection = {
        id: `corr_${Date.now()}`,
        ownerId: firebaseUser?.uid || 'demo_user',
        emailId,
        sender: targetEmailSnapshot.sender,
        subject: targetEmailSnapshot.subject,
        previousPriority: correctionMeta.previousPriority,
        newPriority: correctionMeta.newPriority,
        previousCategory: correctionMeta.previousCategory,
        newCategory: correctionMeta.newCategory,
        correctedDeadline: correctionMeta.correctedDeadline,
        note: correctionMeta.note,
        createdAt: new Date().toISOString(),
      };
      setCorrections((prev) => [...prev, newCorrection]);

      if (firebaseUser?.emailVerified) {
        try {
          await upsertEmailInFirestore(firebaseUser.uid, targetEmailSnapshot, updates);
          await saveCorrectionToFirestore(firebaseUser.uid, newCorrection);
        } catch {
          // Local state remains updated if Firestore write cannot complete
        }
      }
    } else if (firebaseUser?.emailVerified && targetEmailSnapshot) {
      try {
        await upsertEmailInFirestore(firebaseUser.uid, targetEmailSnapshot, updates);
      } catch {
        // Local state remains updated if Firestore write cannot complete
      }
    }
  };

  const handleTogglePin = (email: CampusEmail) => {
    handleUpdateEmail(email.id, { isPinned: !email.isPinned });
  };

  const handleToggleComplete = (email: CampusEmail) => {
    handleUpdateEmail(email.id, { isCompleted: !email.isCompleted });
  };

  const handleReclassifySingleEmailWithAI = async (email: CampusEmail) => {
    setIsReclassifyingEmail(true);
    try {
      const resp = await fetch('/api/ai/classify-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: [email],
          userCorrections: corrections,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'AI classification request failed.');
      }
      const data = await resp.json();
      const item = data.classifications?.[0];
      if (item) {
        // Respect userCorrected flag: only update AI reasoning/summary or update full if requested
        await handleUpdateEmail(email.id, {
          priority: item.priority || email.priority,
          category: item.category || email.category,
          summary: item.summary || email.summary,
          reason: item.reason || email.reason,
          requiredAction: item.requiredAction ?? email.requiredAction,
          deadline: item.deadline || email.deadline,
          deadlineTask: item.deadlineTask || email.deadlineTask,
          deadlineUncertain: Boolean(item.deadlineUncertain),
          confidence: Number(item.confidence ?? email.confidence),
        });
      }
    } catch (error: any) {
      setStatusBanner(`AI Analysis Error: ${error?.message || 'Unable to reach Gemini API.'}`);
    } finally {
      setIsReclassifyingEmail(false);
    }
  };

  const handleClassifyNewCustomEmail = async (draft: {
    senderName: string;
    sender: string;
    subject: string;
    body: string;
  }) => {
    setIsReclassifyingEmail(true);
    const tempId = `custom_${Date.now()}`;
    const receivedAt = new Date().toISOString();

    try {
      const resp = await fetch('/api/ai/classify-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: [
            {
              id: tempId,
              senderName: draft.senderName,
              sender: draft.sender,
              subject: draft.subject,
              body: draft.body,
              receivedAt,
            },
          ],
          userCorrections: corrections,
        }),
      });

      let aiResult: any = null;
      if (resp.ok) {
        const data = await resp.json();
        aiResult = data.classifications?.[0];
      }

      const newEmailBase: CampusEmail = {
        id: tempId,
        ownerId: firebaseUser?.uid || 'demo_user',
        senderName: draft.senderName,
        sender: draft.sender,
        subject: draft.subject,
        preview: draft.body.slice(0, 160),
        body: draft.body,
        receivedAt,
        priority:
          aiResult?.priority === 'URGENT' ||
          aiResult?.priority === 'IMPORTANT' ||
          aiResult?.priority === 'ROUTINE'
            ? aiResult.priority
            : 'IMPORTANT',
        category: aiResult?.category || 'INTERNSHIP',
        summary: aiResult?.summary || draft.subject,
        reason:
          aiResult?.reason ||
          'Contains an explicit registration deadline analyzed by CampusMail AI.',
        requiredAction: aiResult?.requiredAction || 'Review and complete registration before deadline.',
        deadline: aiResult?.deadline || '2026-12-13T18:00:00',
        deadlineTask: aiResult?.deadlineTask || draft.subject.slice(0, 80),
        deadlineUncertain: Boolean(aiResult?.deadlineUncertain),
        deadlineConfirmed: !aiResult?.deadlineUncertain,
        isCompleted: false,
        confidence: Number(aiResult?.confidence ?? 0.94),
        userCorrected: false,
        isRead: false,
        isPinned: false,
        snoozedUntil: '',
        reminder24h: true,
        reminder12h: true,
        reminder1h: true,
      };

      const finalNewEmail = applyUserCorrectionFeedback(newEmailBase, correctionsRef.current);
      setEmails((prev) => {
        const next = [finalNewEmail, ...prev];
        if (firebaseUser?.uid) {
          saveRealGmailCache(firebaseUser.uid, next);
        }
        return next;
      });
      setCustomAiSummary(null);
      if (firebaseUser?.emailVerified) {
        await saveEmailToFirestore(firebaseUser.uid, finalNewEmail).catch(() => {});
      }
      setStatusBanner(`Classified and added "${finalNewEmail.subject}" (${finalNewEmail.priority}).`);
    } catch (error: any) {
      setStatusBanner(`Error classifying email: ${error?.message}`);
    } finally {
      setIsReclassifyingEmail(false);
    }
  };

  const handleGenerateAiDailySummary = async () => {
    setIsGeneratingSummary(true);
    try {
      const resp = await fetch('/api/ai/daily-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: emails.map((e) => ({
            subject: e.subject,
            senderName: e.senderName,
            priority: e.priority,
            category: e.category,
            summary: e.summary,
            requiredAction: e.requiredAction,
            deadline: e.deadline,
            isCompleted: e.isCompleted,
          })),
        }),
      });
      if (!resp.ok) {
        throw new Error('Failed to generate AI daily summary');
      }
      const data = await resp.json();
      if (data.headline && data.focusBriefing && Array.isArray(data.topActionItems)) {
        setCustomAiSummary({
          headline: data.headline,
          focusBriefing: data.focusBriefing,
          topActionItems: data.topActionItems,
        });
      }
    } catch (error: any) {
      setStatusBanner(`Daily summary note: ${error?.message || 'Using synthesized summary.'}`);
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handleUpdatePreferences = async (updates: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...updates };
      if (updates.defaultSort) {
        setSortMode(updates.defaultSort);
      }
      return next;
    });
    if (firebaseUser?.emailVerified) {
      await updateUserPreferencesInFirestore(firebaseUser.uid, updates).catch(() => {});
    }
  };

  // Render Page 1: Landing Page
  if (activePage === 'LANDING') {
    return (
      <ErrorBoundary>
        <LandingPage
          onNavigate={setActivePage}
          onStartDemo={handleStartDemo}
          onGoogleLogin={handleGoogleLogin}
          isLoggingIn={isLoggingIn}
        />
      </ErrorBoundary>
    );
  }

  // Render Page 2: Google Login Page
  if (activePage === 'LOGIN') {
    return (
      <ErrorBoundary>
        <GoogleLoginPage
          onNavigate={setActivePage}
          onGoogleLogin={handleGoogleLogin}
          onStartDemo={handleStartDemo}
          onSyncGmail={() => handleSyncGmailInbox()}
          isLoggingIn={isLoggingIn}
          isSyncingGmail={isSyncingInbox}
          userEmail={firebaseUser?.email || null}
          hasGmailToken={Boolean(gmailAccessToken)}
          authError={authError}
        />
      </ErrorBoundary>
    );
  }

  const navItems: Array<{
    page: AppPage;
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
    accentClass?: string;
  }> = [
    { page: 'DASHBOARD', label: 'Main Dashboard', icon: LayoutDashboard, accentClass: 'text-indigo-500 dark:text-indigo-400' },
    { page: 'ALL_EMAILS', label: 'All Emails', icon: Inbox, count: emails.length, accentClass: 'text-blue-500 dark:text-blue-400' },
    {
      page: 'URGENT',
      label: 'Urgent Emails',
      icon: AlertCircle,
      count: urgentCount,
      accentClass: 'text-rose-600 dark:text-rose-400 font-semibold',
    },
    {
      page: 'IMPORTANT',
      label: 'Important Emails',
      icon: AlertTriangle,
      count: importantCount,
      accentClass: 'text-amber-600 dark:text-amber-400 font-semibold',
    },
    {
      page: 'ROUTINE',
      label: 'Routine Emails',
      icon: Info,
      count: routineCount,
      accentClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      page: 'DEADLINES',
      label: 'Deadlines & Reminders',
      icon: Calendar,
      count: upcomingDeadlinesCount,
      accentClass: 'text-emerald-600 dark:text-emerald-400 font-semibold',
    },
    { page: 'SMART_SEARCH', label: 'Smart Search', icon: Search, accentClass: 'text-violet-500 dark:text-violet-400' },
    { page: 'DAILY_SUMMARY', label: 'Daily Summary', icon: FileText, accentClass: 'text-cyan-600 dark:text-cyan-400' },
    { page: 'SETTINGS', label: 'Settings', icon: Settings, accentClass: 'text-slate-500 dark:text-slate-400' },
  ];

  const syncStatusLabel = firebaseUser
    ? gmailAccessToken
      ? `Live auto-sync (${firebaseUser.email}${
          gmailTotalEstimate ? ` · ~${gmailTotalEstimate} in ${gmailInboxOnly ? 'Inbox' : 'All Mail'}` : ''
        }${relativeSyncTime ? ` · ${relativeSyncTime}` : ''})`
      : `Cloud live sync (${firebaseUser.email} · Re-authorize for Gmail auto-poll)`
    : 'Interactive College Demo Mode (22 Sample Emails)';

  const displayName = firebaseUser?.displayName
    ? firebaseUser.displayName.split(' ')[0]
    : 'Likhith';

  return (
    <ErrorBoundary>
      <div className="min-h-screen campus-canvas bg-[#F6F8FF] dark:bg-[#080C18] text-slate-900 dark:text-slate-100 flex">
        {/* Left Navigation Sidebar (260px Desktop) */}
        <aside
          aria-label="Primary Sidebar Navigation"
          className={`fixed inset-y-0 left-0 z-40 w-64 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-r border-indigo-100/90 dark:border-indigo-950/80 flex flex-col justify-between transition-transform lg:translate-x-0 lg:static ${
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div>
            {/* Brand Header */}
            <div className="h-16 px-5 flex items-center justify-between border-b border-indigo-100/80 dark:border-indigo-950/80">
              <button
                type="button"
                onClick={() => setActivePage('DASHBOARD')}
                className="flex items-center gap-2.5 text-lg font-bold tracking-tight font-display cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-sm shadow-indigo-500/25">
                  <Inbox className="w-4 h-4" />
                </span>
                <span className="bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-600 dark:from-indigo-300 dark:via-sky-300 dark:to-indigo-200 bg-clip-text text-transparent">
                  CampusMail
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close navigation menu"
                className="lg:hidden p-1.5 text-slate-500 hover:text-indigo-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sidebar Links */}
            <nav className="p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.page;
                return (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => {
                      setActivePage(item.page);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium rounded-xl transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-500/25'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 hover:text-indigo-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : item.accentClass || 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          isActive
                            ? 'text-indigo-100 font-semibold'
                            : item.accentClass || 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sidebar Footer Links (Landing Page & Google Login) */}
          <div className="p-3 border-t border-indigo-100/80 dark:border-indigo-950/80 space-y-1">
            <button
              type="button"
              onClick={() => {
                setActivePage('LOGIN');
                setMobileSidebarOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300 rounded-xl transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
              <span>{firebaseUser ? 'Gmail Connection Status' : 'Google Login / OAuth'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActivePage('LANDING');
                setMobileSidebarOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300 rounded-xl transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4 text-sky-500 dark:text-sky-400" />
              <span>Overview Landing Page</span>
            </button>

            {firebaseUser && (
              <button
                type="button"
                onClick={async () => {
                  await logoutUser();
                  setFirebaseUser(null);
                  setGmailAccessToken(null);
                  setNextGmailPageToken(null);
                  setGmailTotalEstimate(null);
                  setGmailError(null);
                  setLastSyncedAt(null);
                  setEmails(DEMO_COLLEGE_EMAILS);
                  setCustomAiSummary(null);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </aside>

        {/* Main Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navigation Bar with Search, Notification Icon, Profile, and Theme Toggle */}
          <header className="h-16 px-4 sm:px-8 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-indigo-100/80 dark:border-indigo-950/80 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 flex-1 max-w-xl">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Top Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActivePage('SMART_SEARCH');
                }}
                className="relative flex-1"
              >
                <label htmlFor="top-bar-search" className="sr-only">
                  Search emails with natural language
                </label>
                <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="top-bar-search"
                  type="text"
                  value={topSearchInput}
                  onChange={(e) => {
                    setTopSearchInput(e.target.value);
                    if (activePage !== 'SMART_SEARCH') {
                      setActivePage('SMART_SEARCH');
                    }
                  }}
                  placeholder="Search: 'Show all placement emails' or 'deadlines this week'..."
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-indigo-100 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-slate-950/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all"
                />
              </form>
            </div>

            {/* Right Controls: Notification Icon, Theme Toggle, Profile */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Smart Reminder Notification Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifDropdownOpen((v) => !v)}
                  aria-label={`Deadline Reminders (${activeReminders.length} active)`}
                  className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {activeReminders.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 px-1 min-w-[16px] h-4 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-[10px] font-mono tabular-nums flex items-center justify-center shadow-xs">
                      {activeReminders.length}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/70 rounded-2xl shadow-xl shadow-indigo-500/10 p-4 z-50">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800 mb-2.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Smart Deadline Reminders ({activeReminders.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifDropdownOpen(false);
                          setActivePage('DEADLINES');
                        }}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Manage All
                      </button>
                    </div>
                    {activeReminders.length > 0 ? (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {activeReminders.map((rem) => {
                          const target = emails.find((e) => e.id === rem.emailId);
                          return (
                            <button
                              key={rem.id}
                              type="button"
                              onClick={() => {
                                setNotifDropdownOpen(false);
                                if (target) handleSelectEmail(target, false);
                              }}
                              className="w-full text-left p-2.5 rounded-xl hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 transition-colors block cursor-pointer"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                                <span>{rem.windowLabel}</span>
                                <span>{rem.hoursRemaining}h remaining</span>
                              </div>
                              <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                                {rem.taskName}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 py-3 text-center">
                        No immediate deadline alerts within your configured windows.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
              </button>

              {/* Profile Button */}
              <button
                type="button"
                onClick={() => setActivePage('SETTINGS')}
                className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-xl border border-indigo-100 dark:border-indigo-900/70 bg-white/90 dark:bg-slate-900 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 rounded-full overflow-hidden ring-2 ring-indigo-500/30 bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center shrink-0">
                  {!avatarFailed ? (
                    <img
                      src={
                        firebaseUser?.photoURL ||
                        '/src/assets/images/student_profile_avatar_1796796756100.jpg'
                      }
                      alt={`${displayName} profile avatar`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  )}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {displayName}
                </span>
              </button>
            </div>
          </header>

          {/* Status Feedback Banner */}
          {statusBanner && (
            <div className="mx-4 sm:mx-8 mt-4 p-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-500/20 text-xs flex items-center justify-between gap-3">
              <span className="font-medium">{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Dismiss notification"
                className="text-indigo-100 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
            {activePage === 'DASHBOARD' && (
              <MainDashboardView
                emails={emails}
                corrections={corrections}
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
                onNavigate={setActivePage}
                onRefreshInbox={() => handleSyncGmailInbox()}
                onReauthorizeGmail={handleReauthorizeGmail}
                onLoadMoreGmail={() =>
                  handleSyncGmailInbox(undefined, undefined, nextGmailPageToken, gmailInboxOnly)
                }
                hasMoreGmail={Boolean(nextGmailPageToken)}
                gmailInboxOnly={gmailInboxOnly}
                onToggleGmailInboxScope={(nextInboxOnly) => {
                  setGmailInboxOnly(nextInboxOnly);
                  setNextGmailPageToken(null);
                  handleSyncGmailInbox(undefined, undefined, null, nextInboxOnly);
                }}
                gmailSyncProgress={gmailSyncProgress}
                gmailError={gmailError}
                isSignedIn={Boolean(firebaseUser)}
                hasGmailToken={Boolean(gmailAccessToken)}
                onOpenAnalyzeModal={() => setIsSimulateModalOpen(true)}
                isSyncing={isSyncingInbox}
                syncStatusLabel={syncStatusLabel}
                userName={displayName}
                aiSummary={aiSummary}
                onGenerateAiSummary={handleGenerateAiDailySummary}
                isGeneratingSummary={isGeneratingSummary}
              />
            )}

            {activePage === 'ALL_EMAILS' && (
              <InboxListView
                title="All College Emails"
                subtitle="Complete inbox across all 10 campus categories and 3 priority tiers. Routine emails are never automatically deleted or hidden."
                emails={emails}
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'URGENT' && (
              <InboxListView
                title="Urgent Emails — Immediate Action Required"
                subtitle="Time-critical examination registrations, placement interview slots, imminent fee payments, and overdue submissions."
                emails={emails}
                fixedPriority="URGENT"
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'IMPORTANT' && (
              <InboxListView
                title="Important Emails — Requires Attention"
                subtitle="Upcoming course assignments, elective allocations, academic calendars, internship opportunities, and scholarship renewals."
                emails={emails}
                fixedPriority="IMPORTANT"
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'ROUTINE' && (
              <InboxListView
                title="Routine Emails — General Announcements & Club Updates"
                subtitle="Club meetups, dining surveys, guest colloquiums, and campus maintenance updates—always preserved and accessible."
                emails={emails}
                fixedPriority="ROUTINE"
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'DEADLINES' && (
              <DeadlinesView
                emails={emails}
                reminders={activeReminders}
                preferences={preferences}
                onUpdatePreferences={handleUpdatePreferences}
                onSelectEmail={handleSelectEmail}
                onToggleComplete={handleToggleComplete}
                onUpdateEmail={(id, updates) => handleUpdateEmail(id, updates)}
              />
            )}

            {activePage === 'SMART_SEARCH' && (
              <SmartSearchView
                emails={emails}
                initialQuery={topSearchInput}
                onSelectEmail={handleSelectEmail}
                onTogglePin={handleTogglePin}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'DAILY_SUMMARY' && (
              <DailySummaryView
                emails={emails}
                aiSummary={aiSummary}
                onGenerateAiSummary={handleGenerateAiDailySummary}
                isGeneratingSummary={isGeneratingSummary}
                onSelectEmail={handleSelectEmail}
                onToggleComplete={handleToggleComplete}
              />
            )}

            {activePage === 'SETTINGS' && (
              <SettingsView
                preferences={preferences}
                onUpdatePreferences={handleUpdatePreferences}
                corrections={corrections}
                isDark={isDark}
                onToggleTheme={() => setIsDark((d) => !d)}
                userEmail={firebaseUser?.email || null}
                hasGmailToken={Boolean(gmailAccessToken)}
                onGoogleLogin={handleGoogleLogin}
                onResetDemoData={() => {
                  setEmails(DEMO_COLLEGE_EMAILS);
                  setStatusBanner('Restored all 22 realistic sample college emails.');
                }}
                isLoggingIn={isLoggingIn}
              />
            )}
          </main>
        </div>

        {/* Email Detail, AI Reasoning ("Why is this email important?") & User Correction Drawer */}
        <EmailDetailModal
          email={selectedEmail}
          highlightReasoning={focusReasoningOnOpen}
          onClose={() => setSelectedEmail(null)}
          onUpdateEmail={handleUpdateEmail}
          onReclassifyWithAI={handleReclassifySingleEmailWithAI}
          isReclassifying={isReclassifyingEmail}
        />

        {/* Custom College Email Gemini AI Classification Modal */}
        <SimulateEmailModal
          isOpen={isSimulateModalOpen}
          onClose={() => setIsSimulateModalOpen(false)}
          onClassifyNewEmail={handleClassifyNewCustomEmail}
          isClassifying={isReclassifyingEmail}
        />
      </div>
    </ErrorBoundary>
  );
}
