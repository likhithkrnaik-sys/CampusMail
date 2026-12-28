import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRealEmailContent,
  applyUserCorrectionFeedback,
  bucketDeadlines,
  computeSmartReminders,
  executeNaturalLanguageSearch,
  formatDeadlineCountdown,
  isCrossMonthDeadline,
  mergeEmailsDynamically,
  sortEmails,
} from './emailLogic';
import { CampusEmail, UserCorrection } from '../types/email';

const REF_NOW = '2026-12-08T10:00:00Z';

function createSampleEmail(overrides: Partial<CampusEmail>): CampusEmail {
  return {
    id: 'em_default',
    ownerId: 'demo_user',
    senderName: 'Academic Office',
    sender: 'academics@university.edu',
    subject: 'Sample Notice',
    preview: 'Sample preview',
    body: 'Sample body text',
    receivedAt: '2026-12-08T08:00:00Z',
    priority: 'ROUTINE',
    category: 'GENERAL_ANNOUNCEMENTS',
    summary: 'Sample summary',
    reason: 'General announcement',
    requiredAction: '',
    deadline: '',
    deadlineTask: '',
    deadlineUncertain: false,
    deadlineConfirmed: true,
    isCompleted: false,
    confidence: 0.9,
    userCorrected: false,
    isRead: false,
    isPinned: false,
    snoozedUntil: '',
    reminder24h: true,
    reminder12h: true,
    reminder1h: true,
    ...overrides,
  };
}

test('sortEmails orders by Pinned -> Priority -> Deadline -> ReceivedAt in PRIORITY mode', () => {
  const routineNew = createSampleEmail({
    id: 'routine_new',
    priority: 'ROUTINE',
    receivedAt: '2026-12-08T09:30:00Z',
  });
  const urgentLaterDeadline = createSampleEmail({
    id: 'urgent_later',
    priority: 'URGENT',
    deadline: '2026-12-15T23:59:00Z',
    receivedAt: '2026-12-08T07:00:00Z',
  });
  const urgentSoonerDeadline = createSampleEmail({
    id: 'urgent_sooner',
    priority: 'URGENT',
    deadline: '2026-12-10T23:59:00Z',
    receivedAt: '2026-12-08T06:00:00Z',
  });
  const pinnedRoutine = createSampleEmail({
    id: 'pinned_routine',
    priority: 'ROUTINE',
    isPinned: true,
    receivedAt: '2026-12-01T08:00:00Z',
  });

  const sorted = sortEmails(
    [routineNew, urgentLaterDeadline, urgentSoonerDeadline, pinnedRoutine],
    'PRIORITY'
  );

  assert.deepEqual(
    sorted.map((e) => e.id),
    ['pinned_routine', 'urgent_sooner', 'urgent_later', 'routine_new']
  );
});

test('bucketDeadlines separates upcoming, overdue, and completed deadlines chronologically', () => {
  const emails: CampusEmail[] = [
    createSampleEmail({
      id: 'upcoming_2',
      deadline: '2026-12-15T23:59:00Z',
      isCompleted: false,
    }),
    createSampleEmail({
      id: 'upcoming_1',
      deadline: '2026-12-10T18:00:00Z',
      isCompleted: false,
    }),
    createSampleEmail({
      id: 'overdue_1',
      deadline: '2026-12-06T23:59:00Z',
      isCompleted: false,
    }),
    createSampleEmail({
      id: 'completed_1',
      deadline: '2026-12-09T12:00:00Z',
      isCompleted: true,
    }),
  ];

  const buckets = bucketDeadlines(emails, REF_NOW);
  assert.deepEqual(buckets.upcoming.map((e) => e.id), ['upcoming_1', 'upcoming_2']);
  assert.deepEqual(buckets.overdue.map((e) => e.id), ['overdue_1']);
  assert.deepEqual(buckets.completed.map((e) => e.id), ['completed_1']);
});

test('computeSmartReminders respects 24h, 12h, and 1h reminder preferences without duplicates', () => {
  const emails: CampusEmail[] = [
    createSampleEmail({
      id: 'due_in_10h',
      subject: 'Exam Registration Closes Tonight',
      deadlineTask: 'Register for End-Sem Exams',
      deadline: '2026-12-08T20:00:00Z',
      priority: 'URGENT',
    }),
    createSampleEmail({
      id: 'completed_due_soon',
      subject: 'Completed Assignment',
      deadline: '2026-12-08T15:00:00Z',
      isCompleted: true,
      priority: 'URGENT',
    }),
  ];

  const alerts = computeSmartReminders(
    emails,
    { reminder24h: true, reminder12h: true, reminder1h: true },
    REF_NOW
  );

  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].emailId, 'due_in_10h');
  assert.equal(alerts[0].windowLabel, '12 hours before');
});

test('executeNaturalLanguageSearch handles placement, deadline this week, and urgent queries', () => {
  const emails: CampusEmail[] = [
    createSampleEmail({
      id: 'placement_1',
      subject: 'Campus Placement Drive: Software Engineer Role',
      category: 'PLACEMENT',
      priority: 'URGENT',
      deadline: '2026-12-11T17:00:00Z',
      receivedAt: '2026-12-07T10:00:00Z',
    }),
    createSampleEmail({
      id: 'club_1',
      subject: 'Photography Club Weekly Meetup',
      category: 'CLUB_ACTIVITIES',
      priority: 'ROUTINE',
      receivedAt: '2026-12-07T12:00:00Z',
    }),
  ];

  const placementSearch = executeNaturalLanguageSearch(emails, 'Show all placement emails', REF_NOW);
  assert.deepEqual(placementSearch.results.map((e) => e.id), ['placement_1']);

  const deadlineSearch = executeNaturalLanguageSearch(
    emails,
    'Show emails containing deadlines this week',
    REF_NOW
  );
  assert.deepEqual(deadlineSearch.results.map((e) => e.id), ['placement_1']);
});

test('applyUserCorrectionFeedback overrides AI classification with user correction for sender', () => {
  const corrections: UserCorrection[] = [
    {
      id: 'c_1',
      ownerId: 'demo_user',
      emailId: 'em_1',
      sender: 'robotics@campus.edu',
      subject: 'Robotics Core Team Selection',
      previousPriority: 'ROUTINE',
      newPriority: 'IMPORTANT',
      previousCategory: 'CLUB_ACTIVITIES',
      newCategory: 'EVENTS',
      correctedDeadline: '',
      note: 'User marked robotics emails as important',
      createdAt: REF_NOW,
    },
  ];

  const updated = applyUserCorrectionFeedback(
    {
      sender: 'robotics@campus.edu',
      subject: 'Robotics Workshop Tomorrow',
      priority: 'ROUTINE',
      category: 'CLUB_ACTIVITIES',
    },
    corrections
  );

  assert.equal(updated.priority, 'IMPORTANT');
  assert.equal(updated.category, 'EVENTS');
  assert.ok(updated.appliedFeedbackRule);
});

test('formatDeadlineCountdown returns accurate overdue and upcoming labels', () => {
  const upcoming = formatDeadlineCountdown('2026-12-09T10:00:00Z', false, REF_NOW);
  assert.equal(upcoming.isOverdue, false);
  assert.equal(upcoming.label, 'Due in 1d');

  const overdue = formatDeadlineCountdown('2026-12-07T10:00:00Z', false, REF_NOW);
  assert.equal(overdue.isOverdue, true);
  assert.equal(overdue.label, 'Overdue by 1d');
});

test('analyzeRealEmailContent detects cross-month deadlines sent last month that are due tomorrow', () => {
  const analyzed = analyzeRealEmailContent(
    {
      id: 'gmail_old_nov_1',
      senderName: 'Placement Cell',
      sender: 'placements@university.edu',
      subject: 'National Fellowship & Campus Placement Registration Closes on 11 December 2026',
      preview: 'Please register before 11 December 2026 at 5:00 PM.',
      body: 'Dear student, this notice was sent in November. Please complete your registration before 11 December 2026 at 5:00 PM.',
      receivedAt: '2026-11-12T09:00:00Z',
      isRead: true,
    },
    'user_123',
    '2026-12-10T10:00:00Z'
  );

  assert.equal(analyzed.priority, 'URGENT');
  assert.equal(analyzed.category, 'PLACEMENT');
  assert.ok(analyzed.deadline.startsWith('2026-12-11T17:00'));
  assert.equal(isCrossMonthDeadline(analyzed.receivedAt, analyzed.deadline), true);
  assert.ok(analyzed.requiredAction.length > 0);
});

test('mergeEmailsDynamically prepends new emails, skips no-ops, and preserves user edits', () => {
  const existing: CampusEmail[] = [
    createSampleEmail({
      id: 'gmail_1',
      receivedAt: '2026-12-08T08:00:00Z',
      priority: 'URGENT',
      category: 'EXAMINATIONS',
      userCorrected: true,
      isPinned: true,
      isCompleted: true,
      isRead: true,
      deadline: '2026-12-12T17:00:00Z',
      deadlineTask: 'Manually fixed deadline',
    }),
  ];

  // Re-receiving identical un-corrected email returns changed: false and preserves user state
  const sameIncoming: CampusEmail[] = [
    createSampleEmail({
      id: 'gmail_1',
      receivedAt: '2026-12-08T08:00:00Z',
      priority: 'ROUTINE',
      category: 'GENERAL_ANNOUNCEMENTS',
      userCorrected: false,
      isPinned: false,
      isCompleted: false,
      isRead: false,
      deadline: '',
    }),
  ];

  const noopResult = mergeEmailsDynamically(existing, sameIncoming);
  assert.equal(noopResult.changed, false);
  assert.equal(noopResult.addedCount, 0);
  assert.equal(noopResult.merged[0].priority, 'URGENT');
  assert.equal(noopResult.merged[0].isPinned, true);
  assert.equal(noopResult.merged[0].isCompleted, true);
  assert.equal(noopResult.merged[0].deadlineTask, 'Manually fixed deadline');

  // Receiving a brand new email merges it dynamically at the top
  const brandNew = createSampleEmail({
    id: 'gmail_2',
    subject: 'New Internship Opening',
    receivedAt: '2026-12-09T09:00:00Z',
    priority: 'IMPORTANT',
  });
  const addedResult = mergeEmailsDynamically(existing, [brandNew, ...sameIncoming]);
  assert.equal(addedResult.changed, true);
  assert.equal(addedResult.addedCount, 1);
  assert.deepEqual(
    addedResult.merged.map((e) => e.id),
    ['gmail_2', 'gmail_1']
  );
  assert.equal(addedResult.merged[1].priority, 'URGENT');
  assert.equal(addedResult.merged[1].userCorrected, true);
});

