import {
  ActiveReminderAlert,
  CampusEmail,
  CATEGORY_LABELS,
  EmailCategory,
  PriorityLevel,
  SortMode,
  UserCorrection,
  UserPreferences,
} from '../types/email';

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  URGENT: 3,
  IMPORTANT: 2,
  ROUTINE: 1,
};

/**
 * Sorts emails either by Priority (Pinned first -> Priority weight -> Soonest deadline -> Newest)
 * or Chronologically (Pinned first -> Newest receivedAt first).
 * Never hides or deletes routine emails.
 */
export function sortEmails(emails: CampusEmail[], mode: SortMode): CampusEmail[] {
  return [...emails].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }

    if (mode === 'PRIORITY') {
      const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (weightDiff !== 0) return weightDiff;

      // Within the same priority, emails with upcoming uncompleted deadlines come first
      const aHasDeadline = Boolean(a.deadline) && !a.isCompleted;
      const bHasDeadline = Boolean(b.deadline) && !b.isCompleted;
      if (aHasDeadline !== bHasDeadline) {
        return aHasDeadline ? -1 : 1;
      }
      if (aHasDeadline && bHasDeadline) {
        const aTime = new Date(a.deadline).getTime();
        const bTime = new Date(b.deadline).getTime();
        if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
          return aTime - bTime;
        }
      }
    }

    const aRec = new Date(a.receivedAt).getTime();
    const bRec = new Date(b.receivedAt).getTime();
    return (Number.isNaN(bRec) ? 0 : bRec) - (Number.isNaN(aRec) ? 0 : aRec);
  });
}

export interface DeadlineBucketResult {
  upcoming: CampusEmail[];
  overdue: CampusEmail[];
  completed: CampusEmail[];
}

/**
 * Buckets emails that contain extracted deadlines into Upcoming, Overdue, and Completed,
 * sorted chronologically by deadline date.
 */
export function bucketDeadlines(
  emails: CampusEmail[],
  nowIso: string = new Date().toISOString()
): DeadlineBucketResult {
  const nowMs = new Date(nowIso).getTime();
  const withDeadlines = emails.filter((e) => Boolean(e.deadline && e.deadline.trim() !== ''));

  const sortByDeadlineAsc = (a: CampusEmail, b: CampusEmail) => {
    const aMs = new Date(a.deadline).getTime();
    const bMs = new Date(b.deadline).getTime();
    return aMs - bMs;
  };

  const upcoming: CampusEmail[] = [];
  const overdue: CampusEmail[] = [];
  const completed: CampusEmail[] = [];

  for (const email of withDeadlines) {
    if (email.isCompleted) {
      completed.push(email);
      continue;
    }
    const dMs = new Date(email.deadline).getTime();
    if (Number.isNaN(dMs)) continue;
    if (dMs < nowMs) {
      overdue.push(email);
    } else {
      upcoming.push(email);
    }
  }

  upcoming.sort(sortByDeadlineAsc);
  overdue.sort(sortByDeadlineAsc);
  completed.sort((a, b) => new Date(b.deadline).getTime() - new Date(a.deadline).getTime());

  return { upcoming, overdue, completed };
}

/**
 * Formats a human-readable countdown indicator for a deadline relative to `nowIso`.
 */
export function formatDeadlineCountdown(
  deadlineIso: string,
  isCompleted: boolean,
  nowIso: string = new Date().toISOString()
): { label: string; isOverdue: boolean; hoursRemaining: number } {
  if (!deadlineIso) {
    return { label: 'No deadline', isOverdue: false, hoursRemaining: Infinity };
  }
  const targetMs = new Date(deadlineIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { label: 'Invalid date', isOverdue: false, hoursRemaining: Infinity };
  }

  const diffMs = targetMs - nowMs;
  const hoursRemaining = diffMs / (1000 * 60 * 60);

  if (isCompleted) {
    return { label: 'Completed', isOverdue: false, hoursRemaining };
  }

  if (diffMs < 0) {
    const overdueHours = Math.abs(Math.round(hoursRemaining));
    if (overdueHours < 24) {
      return { label: `Overdue by ${Math.max(1, overdueHours)}h`, isOverdue: true, hoursRemaining };
    }
    const overdueDays = Math.round(overdueHours / 24);
    return { label: `Overdue by ${overdueDays}d`, isOverdue: true, hoursRemaining };
  }

  if (hoursRemaining < 1) {
    const mins = Math.max(1, Math.round(diffMs / (1000 * 60)));
    return { label: `Due in ${mins}m`, isOverdue: false, hoursRemaining };
  }
  if (hoursRemaining < 24) {
    return { label: `Due in ${Math.round(hoursRemaining)}h`, isOverdue: false, hoursRemaining };
  }
  const days = Math.floor(hoursRemaining / 24);
  const remHours = Math.round(hoursRemaining % 24);
  return {
    label: remHours > 0 ? `Due in ${days}d ${remHours}h` : `Due in ${days}d`,
    isOverdue: false,
    hoursRemaining,
  };
}

/**
 * Generates deduplicated smart reminders for meaningful upcoming deadlines
 * based on user preferences and per-email reminder settings (24h, 12h, 1h).
 */
export function computeSmartReminders(
  emails: CampusEmail[],
  preferences: Pick<UserPreferences, 'reminder24h' | 'reminder12h' | 'reminder1h'>,
  nowIso: string = new Date().toISOString()
): ActiveReminderAlert[] {
  const alerts: ActiveReminderAlert[] = [];
  const seenEmailIds = new Set<string>();
  const nowMs = new Date(nowIso).getTime();

  for (const email of emails) {
    if (!email.deadline || email.isCompleted || seenEmailIds.has(email.id)) continue;
    const dMs = new Date(email.deadline).getTime();
    if (Number.isNaN(dMs)) continue;

    const hoursRemaining = (dMs - nowMs) / (1000 * 60 * 60);
    if (hoursRemaining <= 0 || hoursRemaining > 72) continue;

    const allow1h = preferences.reminder1h && email.reminder1h;
    const allow12h = preferences.reminder12h && email.reminder12h;
    const allow24h = preferences.reminder24h && email.reminder24h;

    let windowLabel: ActiveReminderAlert['windowLabel'] | null = null;
    if (hoursRemaining <= 1.5 && allow1h) {
      windowLabel = '1 hour before';
    } else if (hoursRemaining <= 12 && allow12h) {
      windowLabel = '12 hours before';
    } else if (hoursRemaining <= 24 && allow24h) {
      windowLabel = '24 hours before';
    } else if (hoursRemaining <= 48 && (allow24h || email.priority === 'URGENT')) {
      windowLabel = 'Due soon';
    }

    if (windowLabel) {
      seenEmailIds.add(email.id);
      alerts.push({
        id: `rem_${email.id}`,
        emailId: email.id,
        taskName: email.deadlineTask || email.subject,
        subject: email.subject,
        deadline: email.deadline,
        windowLabel,
        hoursRemaining: Math.round(hoursRemaining * 10) / 10,
        priority: email.priority,
      });
    }
  }

  return alerts.sort((a, b) => a.hoursRemaining - b.hoursRemaining);
}

/**
 * Evaluates natural language queries against college emails.
 * Supports queries like:
 * - "Show all placement emails"
 * - "Find examination notifications"
 * - "Show emails containing deadlines this week"
 * - "Find internship registration emails"
 * - "Show urgent emails from the last seven days"
 */
export function executeNaturalLanguageSearch(
  emails: CampusEmail[],
  rawQuery: string,
  nowIso: string = new Date().toISOString()
): { results: CampusEmail[]; interpretedFilters: string[] } {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return { results: sortEmails(emails, 'PRIORITY'), interpretedFilters: ['All emails'] };
  }

  const interpretedFilters: string[] = [];
  const nowMs = new Date(nowIso).getTime();

  // 1. Detect Priority intent
  let priorityFilter: PriorityLevel | null = null;
  if (/\burgent\b|\bimmediate\b|\bcritical\b/.test(q)) {
    priorityFilter = 'URGENT';
    interpretedFilters.push('Priority: URGENT');
  } else if (/\bimportant\b|\bhigh priority\b/.test(q)) {
    priorityFilter = 'IMPORTANT';
    interpretedFilters.push('Priority: IMPORTANT');
  } else if (/\broutine\b|\bgeneral\b|\blow priority\b/.test(q)) {
    priorityFilter = 'ROUTINE';
    interpretedFilters.push('Priority: ROUTINE');
  }

  // 2. Detect Category intent
  const categoryMatches = new Set<EmailCategory>();
  if (/\bplacement\b|\bjob\b|\brecruit|\bcampus drive\b|\bctc\b/.test(q)) {
    categoryMatches.add('PLACEMENT');
  }
  if (/\binternship\b|\bintern\b|\bsummerfellow\b/.test(q)) {
    categoryMatches.add('INTERNSHIP');
  }
  if (/\bexam\b|\bexamination\b|\bmid-sem\b|\bend-sem\b|\bhall ticket\b/.test(q)) {
    categoryMatches.add('EXAMINATIONS');
  }
  if (/\bassignment\b|\blab submission\b|\bhomework\b|\bproject submission\b/.test(q)) {
    categoryMatches.add('ASSIGNMENTS');
  }
  if (/\bacademic\b|\bnotice\b|\bregistrar\b|\bsyllabus\b|\btimetable\b/.test(q)) {
    categoryMatches.add('ACADEMIC_NOTICES');
  }
  if (/\bclub\b|\bsociety\b|\brobotics\b|\bcoding club\b|\bdebate\b/.test(q)) {
    categoryMatches.add('CLUB_ACTIVITIES');
  }
  if (/\bevent\b|\bhackathon\b|\bfest\b|\bsymposium\b|\bworkshop\b|\bseminar\b/.test(q)) {
    categoryMatches.add('EVENTS');
  }
  if (/\bfee\b|\bfees\b|\btuition\b|\bhostel\b|\badmin\b|\bscholarship\b/.test(q)) {
    categoryMatches.add('FEES_AND_ADMIN');
  }
  if (/\bsurvey\b|\bfeedback\b|\bquestionnaire\b/.test(q)) {
    categoryMatches.add('SURVEYS');
  }

  if (categoryMatches.size > 0) {
    interpretedFilters.push(
      `Category: ${Array.from(categoryMatches)
        .map((c) => CATEGORY_LABELS[c])
        .join(', ')}`
    );
  }

  // 3. Detect Deadline intent
  const requireDeadline = /\bdeadline|\bdue\b|\bclosing\b|\bcloses\b/.test(q);
  const deadlineThisWeek = /\bthis week\b|\bnext 7 days\b|\bupcoming\b/.test(q) && requireDeadline;
  if (deadlineThisWeek) {
    interpretedFilters.push('Deadlines within 7 days');
  } else if (requireDeadline) {
    interpretedFilters.push('Has extracted deadline');
  }

  // 4. Detect Recent received window ("last seven days", "last 7 days", "recent", "today")
  const lastSevenDays = /\blast seven days\b|\blast 7 days\b|\bpast week\b/.test(q);
  if (lastSevenDays) {
    interpretedFilters.push('Received in last 7 days');
  }

  // 5. Extract remaining specific keywords (ignoring conversational stop words)
  const stopWords = new Set([
    'show', 'all', 'find', 'me', 'emails', 'email', 'messages', 'containing', 'with',
    'from', 'the', 'last', 'seven', '7', 'days', 'this', 'week', 'urgent', 'important',
    'routine', 'deadlines', 'deadline', 'notifications', 'notification', 'about', 'for',
    'in', 'on', 'to', 'and', 'or', 'of', 'my', 'please', 'list', 'get', 'placement',
    'examination', 'examinations', 'exam', 'internship', 'internships', 'assignment',
    'assignments', 'club', 'events', 'event', 'fee', 'fees', 'survey', 'surveys',
    'academic', 'notices',
  ]);

  const keywords = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));

  if (keywords.length > 0) {
    interpretedFilters.push(`Keywords: ${keywords.join(', ')}`);
  }

  const hasStructuredFilter =
    priorityFilter !== null ||
    categoryMatches.size > 0 ||
    requireDeadline ||
    lastSevenDays;

  const filtered = emails.filter((email) => {
    if (priorityFilter && email.priority !== priorityFilter) {
      return false;
    }

    if (categoryMatches.size > 0 && !categoryMatches.has(email.category)) {
      return false;
    }

    if (requireDeadline) {
      if (!email.deadline) return false;
      if (deadlineThisWeek) {
        const dMs = new Date(email.deadline).getTime();
        const diffDays = (dMs - nowMs) / (1000 * 60 * 60 * 24);
        if (diffDays < -1 || diffDays > 8) return false;
      }
    }

    if (lastSevenDays) {
      const rMs = new Date(email.receivedAt).getTime();
      const ageDays = (nowMs - rMs) / (1000 * 60 * 60 * 24);
      if (ageDays > 7.5) return false;
    }

    if (keywords.length > 0) {
      const searchable = [
        email.subject,
        email.senderName,
        email.sender,
        email.summary,
        email.body,
        email.requiredAction,
        email.deadlineTask,
        CATEGORY_LABELS[email.category],
      ]
        .join(' ')
        .toLowerCase();

      const matchesKeyword = hasStructuredFilter
        ? keywords.some((kw) => searchable.includes(kw))
        : keywords.every((kw) => searchable.includes(kw));

      if (!matchesKeyword) return false;
    }

    return true;
  });

  return {
    results: sortEmails(filtered, 'PRIORITY'),
    interpretedFilters:
      interpretedFilters.length > 0 ? interpretedFilters : [`Text match: "${rawQuery.trim()}"`],
  };
}

/**
 * Applies saved user corrections as feedback rules when classifying new emails from the same sender
 * or matching subject patterns, ensuring AI never overrides explicit user decisions.
 */
export function applyUserCorrectionFeedback<
  T extends {
    sender: string;
    subject: string;
    priority: PriorityLevel;
    category: EmailCategory;
  }
>(classifiedEmail: T, corrections: UserCorrection[]): T & { appliedFeedbackRule?: string } {
  const senderLower = classifiedEmail.sender.toLowerCase();
  const matchingCorrection = [...corrections]
    .reverse()
    .find((c) => c.sender.toLowerCase() === senderLower);

  if (!matchingCorrection) {
    return classifiedEmail;
  }

  return {
    ...classifiedEmail,
    priority: matchingCorrection.newPriority,
    category: matchingCorrection.newCategory,
    appliedFeedbackRule: `Applied learned user preference for ${matchingCorrection.sender}`,
  };
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * Checks whether an email with a deadline was sent in a previous month or >= 10 days before the deadline,
 * helping surface "last month's email whose deadline is tomorrow".
 */
export function isCrossMonthDeadline(receivedAt: string, deadline: string): boolean {
  if (!receivedAt || !deadline) return false;
  const recDate = new Date(receivedAt);
  const deadDate = new Date(deadline);
  if (Number.isNaN(recDate.getTime()) || Number.isNaN(deadDate.getTime())) return false;
  const diffDays = (deadDate.getTime() - recDate.getTime()) / (1000 * 60 * 60 * 24);
  const differentMonth =
    recDate.getUTCMonth() !== deadDate.getUTCMonth() ||
    recDate.getUTCFullYear() !== deadDate.getUTCFullYear();
  return differentMonth || diffDays >= 10;
}

/**
 * Extracts explicit deadline dates from an email's subject and body, supporting cross-month deadlines
 * (e.g. an email sent in October/November with a deadline in December).
 */
export function extractDeadlineFromText(
  subject: string,
  body: string,
  receivedAtIso: string,
  nowIso: string = new Date().toISOString()
): { deadline: string; deadlineTask: string; uncertain: boolean } {
  const combined = `${subject}\n${body.slice(0, 6000)}`;
  const recDate = new Date(receivedAtIso);
  const nowDate = new Date(nowIso);
  const baseYear = !Number.isNaN(recDate.getTime()) ? recDate.getFullYear() : nowDate.getFullYear();

  const hasDeadlineCue =
    /\b(deadline|due|closes|closing|last date|register by|submit by|apply by|before|on or before|valid until|expires|expire|payment due|confirm by|slot by|scheduled for|final notice|overdue)\b/i.test(
      combined
    );

  // Extract optional time cue like "5:00 PM", "11:59 PM", "10:00 AM", "17:00"
  let hour = 23;
  let minute = 59;
  const timeMatch = combined.match(/\b(1[0-2]|0?[1-9])(?::([0-5][0-9]))?\s*(am|pm)\b/i);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const mer = timeMatch[3].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    hour = h;
    minute = m;
  }

  const candidateDates: Date[] = [];

  // 1. ISO date pattern: YYYY-MM-DD
  const isoRegex = /\b(202[4-9])-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g;
  let match: RegExpExecArray | null;
  while ((match = isoRegex.exec(combined)) !== null) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10) - 1;
    const d = parseInt(match[3], 10);
    candidateDates.push(new Date(y, m, d, hour, minute, 0));
  }

  // 2. DD Month [YYYY] (e.g., "11 December 2026", "15th Dec", "12 December")
  const dmyRegex =
    /\b(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[\s,]+(202[4-9]))?\b/gi;
  while ((match = dmyRegex.exec(combined)) !== null) {
    const d = parseInt(match[1], 10);
    const m = MONTH_NAME_MAP[match[2].toLowerCase()];
    let y = match[3] ? parseInt(match[3], 10) : baseYear;
    if (!match[3] && !Number.isNaN(recDate.getTime())) {
      // If email was received in Nov/Dec and mentions Jan/Feb without year, roll over to next year
      if (recDate.getMonth() >= 9 && m <= 2) {
        y = recDate.getFullYear() + 1;
      }
    }
    if (m !== undefined) {
      candidateDates.push(new Date(y, m, d, hour, minute, 0));
    }
  }

  // 3. Month DD[, YYYY] (e.g., "December 11, 2026", "Dec 15th", "Nov 30")
  const mdyRegex =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?(?:[\s,]+(202[4-9]))?\b/gi;
  while ((match = mdyRegex.exec(combined)) !== null) {
    const m = MONTH_NAME_MAP[match[1].toLowerCase()];
    const d = parseInt(match[2], 10);
    let y = match[3] ? parseInt(match[3], 10) : baseYear;
    if (!match[3] && !Number.isNaN(recDate.getTime())) {
      if (recDate.getMonth() >= 9 && m <= 2) {
        y = recDate.getFullYear() + 1;
      }
    }
    if (m !== undefined) {
      candidateDates.push(new Date(y, m, d, hour, minute, 0));
    }
  }

  // 4. Relative cues ("by tomorrow", "due tomorrow", "due tonight") relative to receivedAt
  if (candidateDates.length === 0 && hasDeadlineCue && !Number.isNaN(recDate.getTime())) {
    if (/\b(by tomorrow|due tomorrow|closes tomorrow|tomorrow by)\b/i.test(combined)) {
      const tom = new Date(recDate.getTime() + 24 * 60 * 60 * 1000);
      tom.setHours(hour, minute, 0, 0);
      candidateDates.push(tom);
    } else if (/\b(due tonight|due today|closes tonight|by tonight)\b/i.test(combined)) {
      const tonight = new Date(recDate.getTime());
      tonight.setHours(hour, minute, 0, 0);
      candidateDates.push(tonight);
    }
  }

  if (!hasDeadlineCue || candidateDates.length === 0) {
    return { deadline: '', deadlineTask: '', uncertain: false };
  }

  // Prefer the date that is closest to or after receivedAt (so the email's sent date header isn't mistaken for the deadline)
  const recMs = Number.isNaN(recDate.getTime()) ? 0 : recDate.getTime() - 12 * 60 * 60 * 1000;
  const forwardDates = candidateDates.filter((d) => d.getTime() >= recMs);
  const chosen =
    forwardDates.length > 0
      ? forwardDates.sort((a, b) => a.getTime() - b.getTime())[0]
      : candidateDates[candidateDates.length - 1];

  const pad = (n: number) => String(n).padStart(2, '0');
  const isoDeadline = `${chosen.getFullYear()}-${pad(chosen.getMonth() + 1)}-${pad(chosen.getDate())}T${pad(chosen.getHours())}:${pad(chosen.getMinutes())}:00`;
  const uncertain = /\b(tentative|tentatively|approx|around|expected)\b/i.test(combined);
  const cleanTask = subject
    .replace(/^(re|fwd|fw|urgent|mandatory|reminder|final notice)\s*:\s*/gi, '')
    .trim()
    .slice(0, 120);

  return {
    deadline: isoDeadline,
    deadlineTask: cleanTask || 'Action Deadline',
    uncertain,
  };
}

/**
 * Deterministically classifies and extracts deadlines from any incoming email (across 100+ emails),
 * ensuring emails from last month whose deadlines are tomorrow or this week are immediately surfaced as URGENT.
 */
export function analyzeRealEmailContent(
  raw: {
    id: string;
    senderName: string;
    sender: string;
    subject: string;
    preview: string;
    body: string;
    receivedAt: string;
    isRead: boolean;
  },
  ownerId: string,
  nowIso: string = new Date().toISOString()
): CampusEmail {
  const text = `${raw.senderName} ${raw.sender} ${raw.subject} ${raw.preview} ${raw.body.slice(0, 4000)}`.toLowerCase();

  // 1. Category detection
  let category: EmailCategory = 'GENERAL_ANNOUNCEMENTS';
  if (/\b(placements?|recruitments?|recruiters?|campus drive|interview slots?|shortlisted|offer letters?|career cell|ctc|job openings?|hiring)\b/.test(text)) {
    category = 'PLACEMENT';
  } else if (/\b(internships?|summer interns?|winter interns?|research fellows?|stipends?|interns?)\b/.test(text)) {
    category = 'INTERNSHIP';
  } else if (/\b(examinations?|end-sem|mid-sem|exam registrations?|hall tickets?|admit cards?|seating arrangement|grade cards?|controller of examinations)\b/.test(text)) {
    category = 'EXAMINATIONS';
  } else if (/\b(assignments?|problem sets?|lab submissions?|homework|project reports?|moodle|quiz submissions?|gradescope|canvas)\b/.test(text)) {
    category = 'ASSIGNMENTS';
  } else if (/\b(tuition|hostel fees?|fee payments?|scholarships?|no-dues|library return|finance portal|receipts?|invoices?|bill due|account alert)\b/.test(text)) {
    category = 'FEES_AND_ADMIN';
  } else if (/\b(academic calendar|electives?|course registrations?|add\/drop|registrar|dean of academic|syllabus|timetable|convocation)\b/.test(text)) {
    category = 'ACADEMIC_NOTICES';
  } else if (/\b(hackathons?|symposiums?|workshops?|colloquiums?|seminars?|techfest|conferences?|webinars?|keynotes?|creator challenge|treasure hunt|competition|unstop)\b/.test(text)) {
    category = 'EVENTS';
  } else if (/\b(clubs?|societ(?:y|ies)|robotics|debate|open mic|poetry|meetups?|chapter|student council)\b/.test(text)) {
    category = 'CLUB_ACTIVITIES';
  } else if (/\b(surveys?|feedback forms?|questionnaires?|polls?|rate your experience)\b/.test(text)) {
    category = 'SURVEYS';
  }

  // 2. Extract deadline across subject & body (handles cross-month deadlines!)
  const { deadline, deadlineTask, uncertain } = extractDeadlineFromText(
    raw.subject,
    raw.body || raw.preview,
    raw.receivedAt,
    nowIso
  );

  const nowMs = new Date(nowIso).getTime();
  const deadMs = deadline ? new Date(deadline).getTime() : NaN;
  const hoursUntilDeadline = !Number.isNaN(deadMs) ? (deadMs - nowMs) / (1000 * 60 * 60) : Infinity;
  const crossMonth = isCrossMonthDeadline(raw.receivedAt, deadline);

  // 3. Priority & Action determination
  let priority: PriorityLevel = 'ROUTINE';
  let reason = 'General informational update or announcement.';
  let requiredAction = '';

  const hasUrgentKeywords =
    /\b(urgent|immediate action|final notice|mandatory|action required|overdue|confirm interview|closing today|due tonight|due tomorrow|last chance|security alert)\b/.test(
      text
    );
  const hasActionKeywords =
    /\b(register|submit|upload|confirm|complete|apply|pay|verify|rsvp|fill out|select your|book your)\b/.test(
      text
    );

  if (!Number.isNaN(deadMs) && hoursUntilDeadline >= -168 && hoursUntilDeadline <= 72) {
    priority = 'URGENT';
    const recLabel = new Date(raw.receivedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    reason = crossMonth
      ? `Email was sent earlier (${recLabel}), but its extracted deadline is imminent (${hoursUntilDeadline < 0 ? 'overdue' : `due in ${Math.max(1, Math.round(hoursUntilDeadline))}h`}).`
      : 'Contains an imminent deadline within 72 hours requiring immediate action.';
    requiredAction = `Complete "${deadlineTask}" before the deadline.`;
  } else if (hasUrgentKeywords) {
    priority = 'URGENT';
    reason = 'Contains explicit urgency and mandatory action indicators.';
    requiredAction = deadlineTask
      ? `Complete "${deadlineTask}" immediately.`
      : `Review and respond to "${raw.subject.slice(0, 80)}".`;
  } else if (
    !Number.isNaN(deadMs) ||
    category === 'PLACEMENT' ||
    category === 'INTERNSHIP' ||
    category === 'EXAMINATIONS' ||
    category === 'ASSIGNMENTS' ||
    category === 'FEES_AND_ADMIN' ||
    category === 'ACADEMIC_NOTICES' ||
    hasActionKeywords
  ) {
    priority = 'IMPORTANT';
    reason = deadline
      ? crossMonth
        ? 'Received in an earlier period with an upcoming scheduled deadline.'
        : 'Contains an upcoming scheduled deadline that requires student planning.'
      : `Important ${CATEGORY_LABELS[category]} communication requiring review.`;
    if (deadlineTask) {
      requiredAction = `Review and complete "${deadlineTask}" before the deadline.`;
    } else if (hasActionKeywords) {
      requiredAction = `Review details and complete the requested action in "${raw.subject.slice(0, 75)}".`;
    }
  }

  const cleanSummary =
    (raw.preview || raw.body || raw.subject)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180) || raw.subject;

  return {
    id: raw.id,
    ownerId,
    senderName: raw.senderName || 'Campus Sender',
    sender: raw.sender || 'no-reply@campus.edu',
    subject: raw.subject || '(No Subject)',
    preview: raw.preview || cleanSummary,
    body: raw.body || raw.preview || raw.subject,
    receivedAt: raw.receivedAt,
    priority,
    category,
    summary: cleanSummary,
    reason,
    requiredAction,
    deadline,
    deadlineTask,
    deadlineUncertain: uncertain,
    deadlineConfirmed: Boolean(deadline) && !uncertain,
    isCompleted: false,
    confidence: deadline || hasUrgentKeywords ? 0.92 : 0.85,
    userCorrected: false,
    isRead: raw.isRead,
    isPinned: false,
    snoozedUntil: '',
    reminder24h: true,
    reminder12h: true,
    reminder1h: priority === 'URGENT',
  };
}

export interface MergeEmailsResult {
  merged: CampusEmail[];
  addedCount: number;
  updatedCount: number;
  changed: boolean;
}

/**
 * Dynamically merges incoming emails into existing emails without wiping the list.
 * - Preserves explicit user edits (`userCorrected`, priority/category/deadline overrides)
 * - Preserves local flags (`isCompleted`, `isPinned`, `snoozedUntil`, `isRead` once read)
 * - Deduplicates by `id` and sorts newest receivedAt first
 * - Returns `changed: false` when incoming emails introduce no new messages or updates
 */
export function mergeEmailsDynamically(
  existing: CampusEmail[],
  incoming: CampusEmail[]
): MergeEmailsResult {
  if (incoming.length === 0) {
    return { merged: existing, addedCount: 0, updatedCount: 0, changed: false };
  }

  const byId = new Map<string, CampusEmail>();
  for (const item of existing) {
    byId.set(item.id, item);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const nextItem of incoming) {
    const prev = byId.get(nextItem.id);
    if (!prev) {
      byId.set(nextItem.id, nextItem);
      addedCount++;
      continue;
    }

    const keepUserDecision = Boolean(prev.userCorrected && !nextItem.userCorrected);
    const mergedItem: CampusEmail = keepUserDecision
      ? {
          ...nextItem,
          priority: prev.priority,
          category: prev.category,
          deadline: prev.deadline,
          deadlineTask: prev.deadlineTask,
          deadlineUncertain: prev.deadlineUncertain,
          deadlineConfirmed: prev.deadlineConfirmed,
          userCorrected: true,
          isCompleted: prev.isCompleted || nextItem.isCompleted,
          isPinned: prev.isPinned || nextItem.isPinned,
          isRead: prev.isRead || nextItem.isRead,
          snoozedUntil: prev.snoozedUntil || nextItem.snoozedUntil,
          reminder24h: prev.reminder24h,
          reminder12h: prev.reminder12h,
          reminder1h: prev.reminder1h,
        }
      : {
          ...nextItem,
          isCompleted: nextItem.isCompleted || prev.isCompleted,
          isPinned: nextItem.isPinned || prev.isPinned,
          isRead: nextItem.isRead || prev.isRead,
          snoozedUntil: nextItem.snoozedUntil || prev.snoozedUntil,
        };

    const isDifferent =
      mergedItem.priority !== prev.priority ||
      mergedItem.category !== prev.category ||
      mergedItem.subject !== prev.subject ||
      mergedItem.summary !== prev.summary ||
      mergedItem.reason !== prev.reason ||
      mergedItem.deadline !== prev.deadline ||
      mergedItem.deadlineTask !== prev.deadlineTask ||
      mergedItem.isCompleted !== prev.isCompleted ||
      mergedItem.isPinned !== prev.isPinned ||
      mergedItem.isRead !== prev.isRead ||
      mergedItem.snoozedUntil !== prev.snoozedUntil ||
      mergedItem.userCorrected !== prev.userCorrected;

    if (isDifferent) {
      byId.set(nextItem.id, mergedItem);
      updatedCount++;
    }
  }

  if (addedCount === 0 && updatedCount === 0) {
    return { merged: existing, addedCount: 0, updatedCount: 0, changed: false };
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    const aMs = new Date(a.receivedAt).getTime();
    const bMs = new Date(b.receivedAt).getTime();
    return (Number.isNaN(bMs) ? 0 : bMs) - (Number.isNaN(aMs) ? 0 : aMs);
  });

  return { merged, addedCount, updatedCount, changed: true };
}
