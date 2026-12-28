import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  HelpCircle,
  Info,
  Pin,
} from 'lucide-react';
import { CampusEmail, CATEGORY_LABELS, EmailCategory, PriorityLevel } from '../types/email';
import { formatDeadlineCountdown, isCrossMonthDeadline } from '../utils/emailLogic';

interface EmailCardProps {
  email: CampusEmail;
  onSelect: (email: CampusEmail, focusReasoning?: boolean) => void;
  onTogglePin: (email: CampusEmail) => void;
  onToggleComplete: (email: CampusEmail) => void;
}

export const PRIORITY_STYLES: Record<
  PriorityLevel,
  {
    textClass: string;
    dotClass: string;
    cardHoverClass: string;
    label: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  URGENT: {
    textClass: 'text-rose-600 dark:text-rose-400 font-semibold',
    dotClass: 'text-rose-600 dark:text-rose-400',
    cardHoverClass: 'hover:border-rose-300/90 dark:hover:border-rose-700/70',
    label: 'URGENT',
    icon: AlertCircle,
  },
  IMPORTANT: {
    textClass: 'text-amber-600 dark:text-amber-400 font-semibold',
    dotClass: 'text-amber-600 dark:text-amber-400',
    cardHoverClass: 'hover:border-amber-300/90 dark:hover:border-amber-700/70',
    label: 'IMPORTANT',
    icon: AlertTriangle,
  },
  ROUTINE: {
    textClass: 'text-sky-600 dark:text-sky-400 font-medium',
    dotClass: 'text-sky-600 dark:text-sky-400',
    cardHoverClass: 'hover:border-sky-300/90 dark:hover:border-sky-700/70',
    label: 'ROUTINE',
    icon: Info,
  },
};

export const CATEGORY_ACCENTS: Record<
  EmailCategory,
  { text: string; monogramBg: string }
> = {
  EXAMINATIONS: {
    text: 'text-rose-700 dark:text-rose-300',
    monogramBg: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white',
  },
  PLACEMENT: {
    text: 'text-indigo-700 dark:text-indigo-300',
    monogramBg: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white',
  },
  INTERNSHIP: {
    text: 'text-violet-700 dark:text-violet-300',
    monogramBg: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white',
  },
  ASSIGNMENTS: {
    text: 'text-amber-700 dark:text-amber-300',
    monogramBg: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white',
  },
  FEES_AND_ADMIN: {
    text: 'text-orange-700 dark:text-orange-300',
    monogramBg: 'bg-gradient-to-br from-orange-500 to-red-500 text-white',
  },
  ACADEMIC_NOTICES: {
    text: 'text-blue-700 dark:text-blue-300',
    monogramBg: 'bg-gradient-to-br from-blue-500 to-cyan-600 text-white',
  },
  EVENTS: {
    text: 'text-fuchsia-700 dark:text-fuchsia-300',
    monogramBg: 'bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white',
  },
  CLUB_ACTIVITIES: {
    text: 'text-teal-700 dark:text-teal-300',
    monogramBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white',
  },
  SURVEYS: {
    text: 'text-cyan-700 dark:text-cyan-300',
    monogramBg: 'bg-gradient-to-br from-cyan-500 to-sky-600 text-white',
  },
  GENERAL_ANNOUNCEMENTS: {
    text: 'text-sky-700 dark:text-sky-300',
    monogramBg: 'bg-gradient-to-br from-sky-500 to-indigo-500 text-white',
  },
};

function getSenderInitials(name: string): string {
  const cleaned = (name || 'CM').replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || 'CM';
}

export const EmailCard: React.FC<EmailCardProps> = ({
  email,
  onSelect,
  onTogglePin,
  onToggleComplete,
}) => {
  const pStyle = PRIORITY_STYLES[email.priority];
  const catAccent = CATEGORY_ACCENTS[email.category] || CATEGORY_ACCENTS.GENERAL_ANNOUNCEMENTS;
  const PriorityIcon = pStyle.icon;
  const countdown = email.deadline
    ? formatDeadlineCountdown(email.deadline, email.isCompleted)
    : null;
  const isCrossMonth = isCrossMonthDeadline(email.receivedAt, email.deadline);

  const formattedReceived = new Date(email.receivedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const formattedDeadlineDate = email.deadline
    ? new Date(email.deadline).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <article
      className={`group rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-500/5 ${
        pStyle.cardHoverClass
      } ${
        email.isRead
          ? 'bg-white/95 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-800/90'
          : 'bg-gradient-to-r from-indigo-50/45 via-white to-white dark:from-indigo-950/35 dark:via-slate-900/95 dark:to-slate-900/95 border-indigo-200/70 dark:border-indigo-800/60 shadow-xs shadow-indigo-500/5'
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Category-Tinted Sender Monogram */}
        <div
          aria-hidden="true"
          className={`hidden sm:flex w-10 h-10 rounded-xl shrink-0 items-center justify-center text-xs font-bold font-display shadow-xs ${catAccent.monogramBg}`}
        >
          {getSenderInitials(email.senderName)}
        </div>

        {/* Main Clickable Content */}
        <div className="flex-1 min-w-0">
          {/* Clean Unboxed Metadata Line (Zero-Pill Discipline) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mb-1.5">
            <span className={`inline-flex items-center gap-1 ${pStyle.textClass}`}>
              <PriorityIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{pStyle.label}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className={`font-semibold ${catAccent.text}`}>
              {CATEGORY_LABELS[email.category]}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[240px]">
              {email.senderName}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {formattedReceived}
            </span>
            {isCrossMonth && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  Earlier Month Mail → Upcoming Deadline
                </span>
              </>
            )}
            {!email.isRead && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">Unread</span>
              </>
            )}
            {email.userCorrected && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  User Corrected
                </span>
              </>
            )}
            {email.snoozedUntil && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                  Snoozed
                </span>
              </>
            )}
          </div>

          {/* Primary Title Button */}
          <button
            type="button"
            onClick={() => onSelect(email, false)}
            className="text-left block w-full group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <h3
              className={`text-sm sm:text-base leading-snug mb-1.5 ${
                email.isRead
                  ? 'font-semibold text-slate-800 dark:text-slate-100'
                  : 'font-bold text-slate-950 dark:text-white'
              } ${email.isCompleted ? 'line-through opacity-65' : ''}`}
            >
              {email.subject}
            </h3>
          </button>

          {/* AI Summary & Short Preview */}
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 mb-3 leading-relaxed">
            <span className="font-semibold text-indigo-700 dark:text-indigo-300">AI Summary: </span>
            {email.summary} —{' '}
            <span className="text-slate-500 dark:text-slate-400">{email.preview}</span>
          </p>

          {/* Bottom Metadata & Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {email.deadline && countdown && (
                <span
                  className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
                    email.isCompleted
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : countdown.isOverdue
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-amber-600 dark:text-amber-400 font-semibold'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Deadline: {formattedDeadlineDate} ({countdown.label})
                  </span>
                  {email.deadlineUncertain && !email.deadlineConfirmed && (
                    <span className="text-amber-600 dark:text-amber-400 underline">
                      · Needs Confirmation
                    </span>
                  )}
                </span>
              )}

              {email.requiredAction && (
                <span className="text-slate-600 dark:text-slate-400 truncate max-w-md">
                  Action: {email.requiredAction}
                </span>
              )}
            </div>

            {/* Interactive Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelect(email, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50/90 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>Why is this email important?</span>
              </button>

              {(email.deadline || email.requiredAction) && (
                <button
                  type="button"
                  onClick={() => onToggleComplete(email)}
                  aria-label={
                    email.isCompleted
                      ? `Mark "${email.subject}" as incomplete`
                      : `Mark "${email.subject}" as completed`
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    email.isCompleted
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-200 dark:hover:border-emerald-800 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{email.isCompleted ? 'Completed' : 'Complete'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onTogglePin(email)}
                aria-label={email.isPinned ? `Unpin "${email.subject}"` : `Pin "${email.subject}"`}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  email.isPinned
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                    : 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 border-transparent hover:border-amber-200 dark:hover:border-amber-800/70 hover:bg-amber-50/60 dark:hover:bg-amber-950/30'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
