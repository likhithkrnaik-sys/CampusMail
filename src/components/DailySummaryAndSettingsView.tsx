import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import {
  CampusEmail,
  CATEGORY_LABELS,
  SortMode,
  UserCorrection,
  UserPreferences,
} from '../types/email';
import { bucketDeadlines, formatDeadlineCountdown } from '../utils/emailLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DailySummaryViewProps {
  emails: CampusEmail[];
  aiSummary: {
    headline: string;
    focusBriefing: string;
    topActionItems: string[];
  };
  onGenerateAiSummary: () => void;
  isGeneratingSummary: boolean;
  onSelectEmail: (email: CampusEmail, focusReasoning?: boolean) => void;
  onToggleComplete: (email: CampusEmail) => void;
}

export const DailySummaryView: React.FC<DailySummaryViewProps> = ({
  emails,
  aiSummary,
  onGenerateAiSummary,
  isGeneratingSummary,
  onSelectEmail,
  onToggleComplete,
}) => {
  const urgentEmails = emails.filter((e) => e.priority === 'URGENT');
  const importantEmails = emails.filter((e) => e.priority === 'IMPORTANT');
  const actionEmails = emails.filter((e) => Boolean(e.requiredAction) && !e.isCompleted);
  const { upcoming, overdue } = bucketDeadlines(emails);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/75 dark:from-indigo-950/45 dark:via-slate-900/95 dark:to-violet-950/35 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
            Daily Executive Summary
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Short, actionable digest of today’s academic notices, urgent deadlines, and required
            student tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerateAiSummary}
          disabled={isGeneratingSummary}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm shadow-indigo-500/25 transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingSummary ? 'animate-spin' : ''}`} />
          <span>
            {isGeneratingSummary ? 'Synthesizing with Gemini AI...' : 'Regenerate Summary with Gemini AI'}
          </span>
        </button>
      </div>

      {/* 5 Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="p-4 rounded-2xl border border-indigo-200/75 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/85 via-white to-white dark:from-indigo-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Total Received</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {emails.length}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/90 via-white to-white dark:from-rose-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="text-xs text-rose-700 dark:text-rose-400 font-semibold">Urgent Emails</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1.5">
            {urgentEmails.length}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-gradient-to-br from-amber-50/90 via-white to-white dark:from-amber-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="text-xs text-amber-700 dark:text-amber-400 font-semibold">
            Important Emails
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1.5">
            {importantEmails.length}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/90 via-white to-white dark:from-emerald-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Upcoming Deadlines
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {upcoming.length + overdue.length}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-violet-200/80 dark:border-violet-900/60 bg-gradient-to-br from-violet-50/90 via-white to-white dark:from-violet-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="text-xs font-semibold text-violet-700 dark:text-violet-400">
            Requiring Action
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-violet-700 dark:text-violet-400 mt-1.5">
            {actionEmails.length}
          </div>
        </div>
      </div>

      {/* Gemini Briefing Card */}
      <section className="p-6 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/70 dark:from-indigo-950/45 dark:via-slate-900/95 dark:to-violet-950/35 shadow-sm space-y-4">
        <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
          AI Daily Focus Briefing
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display">
          {aiSummary.headline}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {aiSummary.focusBriefing}
        </p>

        <div className="pt-4 border-t border-indigo-100 dark:border-indigo-900/60">
          <h3 className="text-xs font-bold text-indigo-900 dark:text-indigo-300 mb-2.5">
            Recommended Priority Actions Today
          </h3>
          <div className="space-y-2">
            {aiSummary.topActionItems.map((action, index) => (
              <div
                key={index}
                className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
              >
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                  {index + 1}.
                </span>
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Emails Requiring Action Checklist */}
      <section className="p-6 rounded-2xl border border-indigo-100/85 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/90 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 dark:text-white font-display mb-4">
          Emails Requiring Student Action ({actionEmails.length})
        </h2>
        <div className="divide-y divide-indigo-50 dark:divide-slate-800">
          {actionEmails.map((email) => {
            const cd = email.deadline
              ? formatDeadlineCountdown(email.deadline, email.isCompleted)
              : null;
            return (
              <div
                key={email.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs mb-1">
                    <span
                      className={
                        email.priority === 'URGENT'
                          ? 'text-rose-600 dark:text-rose-400 font-bold'
                          : 'text-amber-600 dark:text-amber-400 font-bold'
                      }
                    >
                      {email.priority}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-indigo-700 dark:text-indigo-300 font-medium">
                      {CATEGORY_LABELS[email.category]}
                    </span>
                    {cd && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-medium">
                          {cd.label}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectEmail(email, false)}
                    className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {email.requiredAction}
                  </button>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    From: {email.senderName} — “{email.subject}”
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleComplete(email)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Done</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

interface SettingsViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  corrections: UserCorrection[];
  isDark: boolean;
  onToggleTheme: () => void;
  userEmail: string | null;
  hasGmailToken: boolean;
  onGoogleLogin: () => void;
  onResetDemoData: () => void;
  isLoggingIn: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  onUpdatePreferences,
  corrections,
  isDark,
  onToggleTheme,
  userEmail,
  hasGmailToken,
  onGoogleLogin,
  onResetDemoData,
  isLoggingIn,
}) => {
  return (
    <div className="space-y-8 max-w-4xl">
      <div className="p-5 rounded-2xl border border-indigo-100/90 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/70 dark:from-indigo-950/45 dark:via-slate-900/95 dark:to-sky-950/30 shadow-xs">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-xs">
            <Sliders className="w-4 h-4" />
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
            Settings & Preferences
          </h1>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Configure deadline reminder intervals, default inbox sorting, theme appearance, Gmail OAuth
          connection, and review learned AI correction rules.
        </p>
      </div>

      {/* 1. Smart Reminder Preferences */}
      <section className="p-6 rounded-2xl border border-amber-200/75 dark:border-amber-900/50 bg-white/95 dark:bg-slate-900/90 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 text-base font-bold text-slate-900 dark:text-white font-display">
          <span className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </span>
          <h2>Smart Reminder Preferences</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Reminders are generated strictly for meaningful extracted deadlines—never for routine
          informational emails.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <label className="flex items-center justify-between p-4 rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/40 dark:bg-slate-950/50 hover:border-amber-300 transition-colors cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                24 Hours Before
              </div>
              <div className="text-[11px] text-slate-500">Day-before alert</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.reminder24h}
              onChange={(e) => onUpdatePreferences({ reminder24h: e.target.checked })}
              className="rounded border-amber-300 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between p-4 rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/40 dark:bg-slate-950/50 hover:border-amber-300 transition-colors cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                12 Hours Before
              </div>
              <div className="text-[11px] text-slate-500">Same-day reminder</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.reminder12h}
              onChange={(e) => onUpdatePreferences({ reminder12h: e.target.checked })}
              className="rounded border-amber-300 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between p-4 rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/40 dark:bg-slate-950/50 hover:border-amber-300 transition-colors cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                1 Hour Before
              </div>
              <div className="text-[11px] text-slate-500">Final submission alert</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.reminder1h}
              onChange={(e) => onUpdatePreferences({ reminder1h: e.target.checked })}
              className="rounded border-amber-300 accent-indigo-600"
            />
          </label>
        </div>
      </section>

      {/* 2. Inbox & Appearance Settings */}
      <section className="p-6 rounded-2xl border border-indigo-100/85 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/90 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
          Workspace & Appearance
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-indigo-50 dark:border-slate-800">
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Default Inbox Sorting
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Choose whether emails sort by AI Priority or Chronological arrival by default.
            </div>
          </div>
          <select
            aria-label="Default Inbox Sorting"
            value={preferences.defaultSort}
            onChange={(e) =>
              onUpdatePreferences({ defaultSort: e.target.value as SortMode })
            }
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          >
            <option value="PRIORITY">Priority Ranked (Urgent First)</option>
            <option value="CHRONOLOGICAL">Chronological (Newest First)</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-indigo-50 dark:border-slate-800">
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Color Theme
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp light mode and low-glare dark slate mode.
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer w-fit"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </section>

      {/* 3. Gmail Account & Demo Dataset Management */}
      <section className="p-6 rounded-2xl border border-emerald-200/75 dark:border-emerald-900/50 bg-white/95 dark:bg-slate-900/90 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
            Gmail Integration & Demo Dataset
          </h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {userEmail ? (
              <span>
                Signed in as <strong className="text-slate-900 dark:text-white">{userEmail}</strong>{' '}
                (<span className="text-emerald-700 dark:text-emerald-400 font-semibold">{hasGmailToken ? 'Gmail OAuth Active' : 'Firestore Sync Active'}</span>)
              </span>
            ) : (
              <span>Currently running in Interactive College Demo Mode (22 sample emails).</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <GoogleSignInButton
              onClick={onGoogleLogin}
              isLoading={isLoggingIn}
              label={userEmail ? 'Reconnect Gmail OAuth' : 'Sign in with Google'}
            />
            <button
              type="button"
              onClick={onResetDemoData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 rounded-xl hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Default 22 College Demo Emails</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. Learned User Corrections & AI Feedback Log */}
      <section className="p-6 rounded-2xl border border-violet-200/75 dark:border-violet-900/50 bg-white/95 dark:bg-slate-900/90 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
          AI Correction & Feedback Memory ({corrections.length})
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Whenever you change an email’s priority, category, or deadline, CampusMail stores the
          rule here and passes it to Gemini AI so future emails from that sender respect your
          preference.
        </p>

        {corrections.length > 0 ? (
          <div className="divide-y divide-indigo-50 dark:divide-slate-800 text-xs">
            {corrections.map((c) => (
              <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {c.sender} — “{c.subject}”
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {c.note}
                  </div>
                </div>
                <div className="font-mono font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                  {c.previousPriority} → {c.newPriority} · {CATEGORY_LABELS[c.newCategory]}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
            No manual overrides recorded yet. Open any email and update its Priority or Category to
            create a feedback rule.
          </div>
        )}
      </section>
    </div>
  );
};

interface SimulateEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClassifyNewEmail: (draft: {
    senderName: string;
    sender: string;
    subject: string;
    body: string;
  }) => Promise<void>;
  isClassifying: boolean;
}

export const SimulateEmailModal: React.FC<SimulateEmailModalProps> = ({
  isOpen,
  onClose,
  onClassifyNewEmail,
  isClassifying,
}) => {
  const [senderName, setSenderName] = useState('Placement & Training Office');
  const [sender, setSender] = useState('placements@university.edu');
  const [subject, setSubject] = useState(
    'URGENT: Semiconductor R&D Internship Assessment – Register Before 13 December 6:00 PM'
  );
  const [body, setBody] = useState(
    'Dear B.Tech Students,\n\nRegistration for the Winter Semiconductor R&D Internship Online Assessment closes on 13 December 2026 at 6:00 PM. Please upload your updated resume and confirm your test slot on the placement portal immediately.'
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sender.trim() || !subject.trim() || !body.trim()) {
      setValidationError('Sender, Subject, and Email Content are required.');
      return;
    }
    setValidationError(null);
    await onClassifyNewEmail({
      senderName: senderName.trim() || sender.trim(),
      sender: sender.trim(),
      subject: subject.trim(),
      body: body.trim(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulate-email-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-100/90 dark:border-indigo-900/60 rounded-2xl p-6 shadow-2xl shadow-indigo-950/20">
        <div className="flex items-center justify-between pb-3.5 border-b border-indigo-100/80 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-xs">
              <Plus className="w-4 h-4" />
            </span>
            <h2
              id="simulate-email-title"
              className="text-base font-bold text-slate-900 dark:text-white font-display"
            >
              Classify Custom College Email with Gemini AI
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
          Paste or edit any college email below. Gemini AI will classify its Priority, Category,
          Summary, Reason, Required Action, and extract any Deadline into your inbox.
        </p>

        {validationError && (
          <div className="p-3 mb-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-700 dark:text-rose-300">
            {validationError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sim-sender-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Sender Display Name
              </label>
              <input
                id="sim-sender-name"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>
            <div>
              <label
                htmlFor="sim-sender-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Sender Email Address
              </label>
              <input
                id="sim-sender-email"
                type="email"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sim-subject"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Email Subject
            </label>
            <input
              id="sim-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div>
            <label
              htmlFor="sim-body"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Email Content
            </label>
            <textarea
              id="sim-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isClassifying}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm shadow-indigo-500/25 disabled:opacity-50 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isClassifying ? 'animate-spin' : ''}`} />
              <span>{isClassifying ? 'Classifying with Gemini...' : 'Analyze & Add to Inbox'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
