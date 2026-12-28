import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  AppPage,
  CampusEmail,
  CATEGORY_LABELS,
  SortMode,
  UserCorrection,
} from '../types/email';
import {
  bucketDeadlines,
  formatDeadlineCountdown,
  isCrossMonthDeadline,
  sortEmails,
} from '../utils/emailLogic';
import { EmailCard } from './EmailCard';

import { GmailSyncError } from '../lib/gmailApi';

interface MainDashboardViewProps {
  emails: CampusEmail[];
  corrections: UserCorrection[];
  sortMode: SortMode;
  onSortModeChange: (mode: SortMode) => void;
  onSelectEmail: (email: CampusEmail, focusReasoning?: boolean) => void;
  onTogglePin: (email: CampusEmail) => void;
  onToggleComplete: (email: CampusEmail) => void;
  onNavigate: (page: AppPage) => void;
  onRefreshInbox: () => void;
  onReauthorizeGmail: () => void;
  onLoadMoreGmail?: () => void;
  hasMoreGmail?: boolean;
  gmailInboxOnly?: boolean;
  onToggleGmailInboxScope?: (inboxOnly: boolean) => void;
  gmailSyncProgress?: string | null;
  gmailError?: GmailSyncError | null;
  isSignedIn?: boolean;
  hasGmailToken?: boolean;
  onOpenAnalyzeModal: () => void;
  isSyncing: boolean;
  syncStatusLabel: string;
  userName: string;
  aiSummary: {
    headline: string;
    focusBriefing: string;
    topActionItems: string[];
  };
  onGenerateAiSummary: () => void;
  isGeneratingSummary: boolean;
}

export const MainDashboardView: React.FC<MainDashboardViewProps> = ({
  emails,
  corrections,
  sortMode,
  onSortModeChange,
  onSelectEmail,
  onTogglePin,
  onToggleComplete,
  onNavigate,
  onRefreshInbox,
  onReauthorizeGmail,
  onLoadMoreGmail,
  hasMoreGmail,
  gmailInboxOnly = true,
  onToggleGmailInboxScope,
  gmailSyncProgress,
  gmailError,
  isSignedIn = false,
  hasGmailToken = false,
  onOpenAnalyzeModal,
  isSyncing,
  syncStatusLabel,
  userName,
  aiSummary,
  onGenerateAiSummary,
  isGeneratingSummary,
}) => {
  const [activePrioritySection, setActivePrioritySection] = useState<
    'ALL_SECTIONS' | 'URGENT' | 'IMPORTANT' | 'ROUTINE'
  >('ALL_SECTIONS');

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const sortedAll = sortEmails(emails, sortMode);
  const urgentEmails = sortedAll.filter((e) => e.priority === 'URGENT');
  const importantEmails = sortedAll.filter((e) => e.priority === 'IMPORTANT');
  const routineEmails = sortedAll.filter((e) => e.priority === 'ROUTINE');
  const unreadCount = emails.filter((e) => !e.isRead).length;
  const actionRequiredCount = emails.filter(
    (e) => (Boolean(e.requiredAction) || Boolean(e.deadline)) && !e.isCompleted
  ).length;
  const crossMonthDeadlineCount = emails.filter(
    (e) => !e.isCompleted && isCrossMonthDeadline(e.receivedAt, e.deadline)
  ).length;

  const { upcoming, overdue } = bucketDeadlines(emails);

  return (
    <div className="space-y-8">
      {/* TOP SECTION: Greeting, Today's Date, and Email Synchronization Status */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-5 p-6 rounded-2xl border border-indigo-100/90 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/90 via-white/95 to-sky-50/80 dark:from-indigo-950/50 dark:via-slate-900/95 dark:to-sky-950/35 shadow-sm shadow-indigo-950/[0.04]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mb-1.5">
            <span className="font-medium text-indigo-700 dark:text-indigo-300">{todayFormatted}</span>
            <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
            <span>{syncStatusLabel}</span>
            <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {unreadCount} unread · {actionRequiredCount} requiring action
            </span>
            {crossMonthDeadlineCount > 0 && (
              <>
                <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold font-mono tabular-nums">
                  {crossMonthDeadlineCount} older-month mail(s) with upcoming deadline
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-display tracking-tight">
            {greeting},{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 dark:from-indigo-400 dark:via-sky-400 dark:to-violet-400 bg-clip-text text-transparent">
              {userName}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isSignedIn && onToggleGmailInboxScope && (
            <div className="inline-flex items-center p-0.5 bg-white/80 dark:bg-slate-800/90 border border-indigo-200/80 dark:border-slate-700 rounded-xl shadow-xs">
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => onToggleGmailInboxScope(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  gmailInboxOnly
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300'
                }`}
              >
                Gmail Inbox
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => onToggleGmailInboxScope(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  !gmailInboxOnly
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300'
                }`}
              >
                All Mail
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-white/95 dark:bg-slate-900/90 border border-indigo-200 dark:border-indigo-800/80 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:border-indigo-300 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Classify Custom Email with AI</span>
          </button>

          {hasMoreGmail && onLoadMoreGmail && (
            <button
              type="button"
              onClick={onLoadMoreGmail}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isSyncing ? 'Loading...' : 'Load Next 100 Emails'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshInbox}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-sm shadow-indigo-500/25 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? 'Syncing Gmail...'
                : isSignedIn && !hasGmailToken
                ? 'Authorize & Sync Gmail (100+)'
                : 'Sync Full Inbox (100+)'}
            </span>
          </button>
        </div>
      </section>

      {/* LIVE STREAMING PROGRESS BAR */}
      {isSyncing && gmailSyncProgress && (
        <div className="p-4 rounded-2xl border border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-r from-sky-50 via-indigo-50/60 to-white dark:from-sky-950/50 dark:via-indigo-950/40 dark:to-slate-900 flex items-center justify-between gap-3 text-xs text-sky-900 dark:text-sky-200 shadow-xs">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 dark:text-sky-400 shrink-0" />
            <span className="font-semibold">{gmailSyncProgress}</span>
          </div>
          <span className="font-mono tabular-nums text-[11px] font-semibold text-indigo-700 dark:text-sky-300 shrink-0">
            Streaming Live
          </span>
        </div>
      )}

      {/* ACTIONABLE GMAIL ERROR DIAGNOSTIC CARD */}
      {gmailError && (
        <div className="p-5 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-gradient-to-br from-rose-50/90 to-white dark:from-rose-950/40 dark:to-slate-900/90 space-y-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="space-y-1 flex-1 min-w-0">
              <h2 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                {gmailError.code === 'MISSING_GMAIL_SCOPE'
                  ? 'Gmail Read Permission Checkbox Needed'
                  : gmailError.code === 'API_DISABLED'
                  ? 'Gmail API Not Enabled on Google Cloud Project'
                  : gmailError.code === 'TOKEN_EXPIRED'
                  ? 'Gmail Session Needs Re-Authorization'
                  : 'Gmail Sync Could Not Complete'}
              </h2>
              <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                {gmailError.message}
              </p>
              {gmailError.details && (
                <p className="text-[11px] font-mono text-rose-700/85 dark:text-rose-400/85 break-all">
                  Google response ({gmailError.status}): {gmailError.details}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pl-11">
            <button
              type="button"
              onClick={onReauthorizeGmail}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {gmailError.code === 'MISSING_GMAIL_SCOPE'
                  ? 'Grant Gmail Read Permission'
                  : 'Reconnect & Load My Gmail'}
              </span>
            </button>
            {gmailError.activationUrl && (
              <a
                href={gmailError.activationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
              >
                <span>Enable Gmail API in Google Cloud Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* STATISTICS CARDS */}
      <section
        aria-label="Inbox Statistics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <button
          type="button"
          onClick={() => onNavigate('ALL_EMAILS')}
          className="group text-left p-5 rounded-2xl border border-indigo-200/75 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/85 via-white to-white dark:from-indigo-950/40 dark:via-slate-900/95 dark:to-slate-900/90 hover:border-indigo-300 dark:hover:border-indigo-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-950/[0.06] transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-3">
            <span>Total Emails</span>
            <span className="w-8 h-8 rounded-xl bg-indigo-100/90 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Mail className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {emails.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            {unreadCount} unread in inbox
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('URGENT')}
          className="group text-left p-5 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/90 via-white to-white dark:from-rose-950/40 dark:via-slate-900/95 dark:to-slate-900/90 hover:border-rose-300 dark:hover:border-rose-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-rose-950/[0.06] transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-300 mb-3">
            <span>Urgent Emails</span>
            <span className="w-8 h-8 rounded-xl bg-rose-100/90 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {urgentEmails.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
            Immediate student action required
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('IMPORTANT')}
          className="group text-left p-5 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-gradient-to-br from-amber-50/90 via-white to-white dark:from-amber-950/35 dark:via-slate-900/95 dark:to-slate-900/90 hover:border-amber-300 dark:hover:border-amber-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-amber-950/[0.06] transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-300 mb-3">
            <span>Important Emails</span>
            <span className="w-8 h-8 rounded-xl bg-amber-100/90 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {importantEmails.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
            Academic, exam & placement notices
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('DEADLINES')}
          className="group text-left p-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/90 via-white to-white dark:from-emerald-950/35 dark:via-slate-900/95 dark:to-slate-900/90 hover:border-emerald-300 dark:hover:border-emerald-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-emerald-950/[0.06] transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-3">
            <span>Upcoming Deadlines</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {upcoming.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            {overdue.length > 0 ? `${overdue.length} overdue task` : 'All prior tasks on track'}
          </div>
        </button>
      </section>

      {/* MAIN CONTENT: 2-Column Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (8 cols): Priority-Ranked Inbox Sections */}
        <div className="lg:col-span-8 space-y-6">
          {/* Section Switcher & Sort Mode Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-indigo-100/80 dark:border-slate-800/90">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/75 dark:bg-slate-800/90 border border-indigo-100/80 dark:border-slate-700/80 rounded-xl">
              <button
                type="button"
                onClick={() => setActivePrioritySection('ALL_SECTIONS')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activePrioritySection === 'ALL_SECTIONS'
                    ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-white'
                }`}
              >
                All Sections ({emails.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePrioritySection('URGENT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activePrioritySection === 'URGENT'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 dark:hover:bg-rose-950/50'
                }`}
              >
                Urgent ({urgentEmails.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePrioritySection('IMPORTANT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activePrioritySection === 'IMPORTANT'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-700 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-950/50'
                }`}
              >
                Important ({importantEmails.length})
              </button>
              <button
                type="button"
                onClick={() => setActivePrioritySection('ROUTINE')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activePrioritySection === 'ROUTINE'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-sky-700 dark:text-sky-300 hover:bg-sky-100/60 dark:hover:bg-sky-950/50'
                }`}
              >
                Routine ({routineEmails.length})
              </button>
            </div>

            {/* Sort Toggle: Priority vs Chronological */}
            <div className="flex items-center gap-1 p-1 bg-indigo-50/75 dark:bg-slate-800/90 border border-indigo-100/80 dark:border-slate-700/80 rounded-xl">
              <button
                type="button"
                onClick={() => onSortModeChange('PRIORITY')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  sortMode === 'PRIORITY'
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-white'
                }`}
              >
                Priority Sort
              </button>
              <button
                type="button"
                onClick={() => onSortModeChange('CHRONOLOGICAL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  sortMode === 'CHRONOLOGICAL'
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-white'
                }`}
              >
                Chronological Sort
              </button>
            </div>
          </div>

          {emails.length === 0 ? (
            <div className="p-10 rounded-2xl border border-indigo-100/90 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/60 via-white to-sky-50/60 dark:from-indigo-950/35 dark:via-slate-900 dark:to-sky-950/25 text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-indigo-500/25">
                <Mail className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
                  Ready to Load Your Original Gmail Inbox (100+ Emails)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Sample demo emails have been hidden so only your real Gmail messages appear here. Click below to authorize Gmail access and fetch 100+ original emails, including older-month emails with upcoming deadlines.
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshInbox}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-sm shadow-indigo-500/25 transition-all disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Loading Original Gmail Inbox...' : 'Authorize & Load My Original Gmail (100+ Mails)'}</span>
              </button>
            </div>
          ) : sortMode === 'CHRONOLOGICAL' && activePrioritySection === 'ALL_SECTIONS' ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-indigo-800 dark:text-indigo-300">
                  Chronological Stream (Pinned First, Newest Received)
                </span>
                <span className="font-mono tabular-nums">{sortedAll.length} emails</span>
              </div>
              {sortedAll.map((email) => (
                <EmailCard
                  key={email.id}
                  email={email}
                  onSelect={onSelectEmail}
                  onTogglePin={onTogglePin}
                  onToggleComplete={onToggleComplete}
                />
              ))}
            </section>
          ) : (
            <div className="space-y-8">
              {/* 1. URGENT INBOX SECTION */}
              {(activePrioritySection === 'ALL_SECTIONS' ||
                activePrioritySection === 'URGENT') && (
                <section aria-label="Urgent Emails Section" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                      <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400 tracking-wide">
                        URGENT — Immediate Action Required ({urgentEmails.length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('URGENT')}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline underline-offset-4 cursor-pointer"
                    >
                      View all urgent →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {urgentEmails.map((email) => (
                      <EmailCard
                        key={email.id}
                        email={email}
                        onSelect={onSelectEmail}
                        onTogglePin={onTogglePin}
                        onToggleComplete={onToggleComplete}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* 2. IMPORTANT INBOX SECTION */}
              {(activePrioritySection === 'ALL_SECTIONS' ||
                activePrioritySection === 'IMPORTANT') && (
                <section aria-label="Important Emails Section" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <AlertTriangle className="w-4 h-4" />
                      </span>
                      <h2 className="text-sm font-bold text-amber-700 dark:text-amber-400 tracking-wide">
                        IMPORTANT — Requires Attention ({importantEmails.length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('IMPORTANT')}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline underline-offset-4 cursor-pointer"
                    >
                      View all important →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {importantEmails.map((email) => (
                      <EmailCard
                        key={email.id}
                        email={email}
                        onSelect={onSelectEmail}
                        onTogglePin={onTogglePin}
                        onToggleComplete={onToggleComplete}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* 3. ROUTINE INBOX SECTION (Never hidden or deleted automatically) */}
              {(activePrioritySection === 'ALL_SECTIONS' ||
                activePrioritySection === 'ROUTINE') && (
                <section aria-label="Routine Emails Section" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                        <Info className="w-4 h-4" />
                      </span>
                      <h2 className="text-sm font-bold text-sky-700 dark:text-sky-400 tracking-wide">
                        ROUTINE — General Announcements & Club Updates ({routineEmails.length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('ROUTINE')}
                      className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline underline-offset-4 cursor-pointer"
                    >
                      View all routine →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {routineEmails.map((email) => (
                      <EmailCard
                        key={email.id}
                        email={email}
                        onSelect={onSelectEmail}
                        onTogglePin={onTogglePin}
                        onToggleComplete={onToggleComplete}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Right Column (4 cols): AI Daily Summary, Upcoming Deadlines Panel, Recent Activity */}
        <aside className="lg:col-span-4 space-y-6">
          {/* AI-Generated Daily Summary Panel */}
          <section className="p-5 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/75 dark:from-indigo-950/45 dark:via-slate-900/95 dark:to-violet-950/35 shadow-sm shadow-indigo-950/[0.04]">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-bold text-indigo-950 dark:text-white font-display">
                  AI Daily Summary
                </h2>
              </div>
              <button
                type="button"
                onClick={onGenerateAiSummary}
                disabled={isGeneratingSummary}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGeneratingSummary ? 'animate-spin' : ''}`}
                />
                <span>{isGeneratingSummary ? 'Updating...' : 'Refresh with Gemini'}</span>
              </button>
            </div>

            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">
              {aiSummary.headline}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3.5">
              {aiSummary.focusBriefing}
            </p>

            <div className="space-y-2 pt-3 border-t border-indigo-100 dark:border-indigo-900/60">
              <div className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 mb-1">
                Priority Action Checklist:
              </div>
              {aiSummary.topActionItems.map((item, idx) => (
                <div
                  key={idx}
                  className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2"
                >
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('DAILY_SUMMARY')}
              className="mt-4 w-full py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-xs shadow-indigo-500/20 transition-all cursor-pointer"
            >
              Open Full Daily Summary Report
            </button>
          </section>

          {/* Upcoming Deadlines Panel */}
          <section className="p-5 rounded-2xl border border-emerald-200/75 dark:border-emerald-900/50 bg-white/95 dark:bg-slate-900/90 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white font-display">
                  Upcoming Deadlines
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('DEADLINES')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer"
              >
                All Deadlines →
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/90">
              {[...overdue, ...upcoming].slice(0, 6).map((item) => {
                const cd = formatDeadlineCountdown(item.deadline, item.isCompleted);
                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectEmail(item, false)}
                        className="text-left text-xs font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                      >
                        {item.deadlineTask || item.subject}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleComplete(item)}
                        aria-label={`Complete ${item.deadlineTask || item.subject}`}
                        className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0 cursor-pointer transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-xs mt-1 font-mono tabular-nums">
                      <span
                        className={
                          cd.isOverdue
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400 font-medium'
                        }
                      >
                        {cd.label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {new Date(item.deadline).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Activity & AI Feedback Panel */}
          <section className="p-5 rounded-2xl border border-indigo-100/80 dark:border-slate-800/90 bg-white/95 dark:bg-slate-900/90 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white font-display mb-3">
              Recent Activity & User Corrections
            </h2>
            {corrections.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {corrections.slice(-4).reverse().map((c) => (
                  <div
                    key={c.id}
                    className="pb-2.5 border-b border-indigo-50 dark:border-slate-800 last:border-0 last:pb-0"
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {c.subject}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Priority: {c.previousPriority} →{' '}
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {c.newPriority}
                      </span>{' '}
                      · {CATEGORY_LABELS[c.newCategory]}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <div>
                  · Classified {emails.length} college emails across 10 campus categories.
                </div>
                <div>
                  · Extracted {upcoming.length + overdue.length} active deadlines with countdown
                  trackers.
                </div>
                <div>
                  · Click any email or “Why is this email important?” to override priority or fix
                  an extracted deadline.
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
