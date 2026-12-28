export type PriorityLevel = 'URGENT' | 'IMPORTANT' | 'ROUTINE';

export type EmailCategory =
  | 'ACADEMIC_NOTICES'
  | 'EXAMINATIONS'
  | 'ASSIGNMENTS'
  | 'PLACEMENT'
  | 'INTERNSHIP'
  | 'CLUB_ACTIVITIES'
  | 'EVENTS'
  | 'FEES_AND_ADMIN'
  | 'SURVEYS'
  | 'GENERAL_ANNOUNCEMENTS';

export type SortMode = 'PRIORITY' | 'CHRONOLOGICAL';

export type AppPage =
  | 'LANDING'
  | 'LOGIN'
  | 'DASHBOARD'
  | 'ALL_EMAILS'
  | 'URGENT'
  | 'IMPORTANT'
  | 'ROUTINE'
  | 'DEADLINES'
  | 'SMART_SEARCH'
  | 'DAILY_SUMMARY'
  | 'SETTINGS';

export interface CampusEmail {
  id: string;
  ownerId: string;
  senderName: string;
  sender: string;
  subject: string;
  preview: string;
  body: string;
  receivedAt: string; // ISO 8601 timestamp
  priority: PriorityLevel;
  category: EmailCategory;
  summary: string;
  reason: string;
  requiredAction: string;
  deadline: string; // ISO 8601 timestamp or '' if none
  deadlineTask: string;
  deadlineUncertain: boolean;
  deadlineConfirmed: boolean;
  isCompleted: boolean;
  confidence: number;
  userCorrected: boolean;
  isRead: boolean;
  isPinned: boolean;
  snoozedUntil: string; // ISO 8601 timestamp or ''
  reminder24h: boolean;
  reminder12h: boolean;
  reminder1h: boolean;
}

export interface UserCorrection {
  id: string;
  ownerId: string;
  emailId: string;
  sender: string;
  subject: string;
  previousPriority: PriorityLevel;
  newPriority: PriorityLevel;
  previousCategory: EmailCategory;
  newCategory: EmailCategory;
  correctedDeadline: string;
  note: string;
  createdAt: string;
}

export interface UserPreferences {
  id: string;
  ownerId: string;
  reminder24h: boolean;
  reminder12h: boolean;
  reminder1h: boolean;
  dailySummaryEnabled: boolean;
  dailySummaryTime: string;
  defaultSort: SortMode;
  seededDemo: boolean;
}

export interface ActiveReminderAlert {
  id: string;
  emailId: string;
  taskName: string;
  subject: string;
  deadline: string;
  windowLabel: '24 hours before' | '12 hours before' | '1 hour before' | 'Due soon';
  hoursRemaining: number;
  priority: PriorityLevel;
}

export const CATEGORY_LABELS: Record<EmailCategory, string> = {
  ACADEMIC_NOTICES: 'Academic Notices',
  EXAMINATIONS: 'Examinations',
  ASSIGNMENTS: 'Assignments',
  PLACEMENT: 'Placement',
  INTERNSHIP: 'Internship',
  CLUB_ACTIVITIES: 'Club Activities',
  EVENTS: 'Events',
  FEES_AND_ADMIN: 'Fees & Admin',
  SURVEYS: 'Surveys',
  GENERAL_ANNOUNCEMENTS: 'General Announcements',
};

export const ALL_CATEGORIES: EmailCategory[] = [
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
