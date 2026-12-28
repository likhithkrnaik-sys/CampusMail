import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
} from 'lucide-react';
import {
  ActiveReminderAlert,
  CampusEmail,
  CATEGORY_LABELS,
  UserPreferences,
} from '../types/email';
import { bucketDeadlines, formatDeadlineCountdown } from '../utils/emailLogic';

interface DeadlinesViewProps {
  emails: CampusEmail[];
  reminders: ActiveReminderAlert[];
  preferences: UserPreferences;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  onSelectEmail: (email: CampusEmail, focusReasoning?: boolean) => void;
  onToggleComplete: (email: CampusEmail) => void;
  onUpdateEmail: (emailId: string, updates: Partial<CampusEmail>) => void;
}

export const DeadlinesView: React.FC<DeadlinesViewProps> = ({
  emails,
  reminders,
  preferences,
  onUpdatePreferences,
  onSelectEmail,
  onToggleComplete,
  onUpdateEmail,
}) => {
  const [activeTab, setActiveTab] = useState<'UPCOMING' | 'OVERDUE' | 'COMPLETED'>('UPCOMING');
  const { upcoming, overdue, completed } = bucketDeadlines(emails);

  const displayedList =
    activeTab === 'UPCOMING'
      ? upcoming
      : activeTab === 'OVERDUE'
      ? overdue
      : completed;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl border border-emerald-200/75 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/85 via-white to-sky-50/70 dark:from-emerald-950/35 dark:via-slate-900/95 dark:to-sky-950/30 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-xs">
              <Calendar className="w-4 h-4" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
              Deadlines & Smart Reminders
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Chronologically ordered tasks extracted from academic, placement, internship, and fee
            emails. Uncertain dates are highlighted for manual confirmation.
          </p>
        </div>

        {/* Global Reminder Preferences Bar */}
        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-white/95 dark:bg-slate-900/95 text-xs shadow-xs">
          <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
            <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Reminder Windows:</span>
          </div>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={preferences.reminder24h}
              onChange={(e) => onUpdatePreferences({ reminder24h: e.target.checked })}
              className="rounded border-indigo-300 accent-indigo-600"
            />
            <span>24h before</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={preferences.reminder12h}
              onChange={(e) => onUpdatePreferences({ reminder12h: e.target.checked })}
              className="rounded border-indigo-300 accent-indigo-600"
            />
            <span>12h before</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={preferences.reminder1h}
              onChange={(e) => onUpdatePreferences({ reminder1h: e.target.checked })}
              className="rounded border-indigo-300 accent-indigo-600"
            />
            <span>1h before</span>
          </label>
        </div>
      </div>

      {/* Active Smart Reminders Queue */}
      {reminders.length > 0 && (
        <section className="p-5 rounded-2xl border border-amber-200/90 dark:border-amber-900/70 bg-gradient-to-br from-amber-50/90 via-orange-50/40 to-white dark:from-amber-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
              <span className="w-6 h-6 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Bell className="w-3.5 h-3.5" />
              </span>
              <span>Active Smart Reminders ({reminders.length} Due Within Configured Windows)</span>
            </div>
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Deduplicated · Meaningful deadlines only
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {reminders.map((rem) => {
              const targetEmail = emails.find((e) => e.id === rem.emailId);
              return (
                <div
                  key={rem.id}
                  className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-white/95 dark:bg-slate-900/95 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                      <span>{rem.windowLabel}</span>
                      <span>{rem.hoursRemaining}h left</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mb-2.5 leading-snug">
                      {rem.taskName}
                    </div>
                  </div>
                  {targetEmail && (
                    <button
                      type="button"
                      onClick={() => onSelectEmail(targetEmail, false)}
                      className="text-left text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-4 cursor-pointer"
                    >
                      Open related email →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Segmented Tabs: Upcoming, Overdue, Completed */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/75 dark:bg-slate-800/90 border border-indigo-100/80 dark:border-slate-700/80 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('UPCOMING')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'UPCOMING'
              ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-white'
          }`}
        >
          Upcoming Deadlines ({upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('OVERDUE')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'OVERDUE'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 dark:hover:bg-rose-950/50'
          }`}
        >
          Overdue Tasks ({overdue.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('COMPLETED')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'COMPLETED'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50'
          }`}
        >
          Completed Tasks ({completed.length})
        </button>
      </div>

      {/* Chronological Deadlines Table / List */}
      <div className="space-y-3.5">
        {displayedList.map((email) => {
          const cd = formatDeadlineCountdown(email.deadline, email.isCompleted);
          const dateObj = new Date(email.deadline);
          const formattedDate = dateObj.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
          const formattedTime = dateObj.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <div
              key={email.id}
              className="p-5 rounded-2xl border border-indigo-100/85 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/90 hover:border-indigo-300 dark:hover:border-indigo-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-950/[0.05] transition-all duration-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-bold ${
                      email.isCompleted
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : email.priority === 'URGENT'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {email.isCompleted ? 'COMPLETED' : email.priority}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                    {CATEGORY_LABELS[email.category]}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{email.senderName}</span>
                </div>

                <h3
                  className={`text-base font-bold text-slate-900 dark:text-white font-display ${
                    email.isCompleted ? 'line-through opacity-70' : ''
                  }`}
                >
                  {email.deadlineTask || email.subject}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">Required Action:</span>{' '}
                  {email.requiredAction || email.summary}
                </p>

                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Related Email:{' '}
                  <button
                    type="button"
                    onClick={() => onSelectEmail(email, false)}
                    className="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline underline-offset-4 cursor-pointer"
                  >
                    {email.subject}
                  </button>
                </div>

                {email.deadlineUncertain && !email.deadlineConfirmed && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold">
                      Uncertain date detected in email text — requires manual confirmation:
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateEmail(email.id, {
                          deadlineUncertain: false,
                          deadlineConfirmed: true,
                          userCorrected: true,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Confirm {formattedDate}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectEmail(email, false)}
                      className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 underline cursor-pointer"
                    >
                      Edit Date
                    </button>
                  </div>
                )}
              </div>

              {/* Right Column: Date, Time, Countdown, Per-Item Reminder & Completion Action */}
              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-indigo-50 dark:border-slate-800 shrink-0">
                <div className="text-left lg:text-right font-mono tabular-nums">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {formattedDate} · {formattedTime}
                  </div>
                  <div
                    className={`text-xs font-semibold mt-0.5 ${
                      email.isCompleted
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : cd.isOverdue
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {cd.label}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!email.isCompleted && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 mr-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEmail(email.id, { reminder24h: !email.reminder24h })
                        }
                        className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                          email.reminder24h
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-amber-200'
                        }`}
                      >
                        24h
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEmail(email.id, { reminder12h: !email.reminder12h })
                        }
                        className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                          email.reminder12h
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-amber-200'
                        }`}
                      >
                        12h
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEmail(email.id, { reminder1h: !email.reminder1h })
                        }
                        className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                          email.reminder1h
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-amber-200'
                        }`}
                      >
                        1h
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleComplete(email)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      email.isCompleted
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white border-indigo-600 shadow-xs'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{email.isCompleted ? 'Completed' : 'Mark Completed'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
