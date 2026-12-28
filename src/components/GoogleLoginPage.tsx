import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  Sparkles,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { AppPage } from '../types/email';

interface GoogleLoginPageProps {
  onNavigate: (page: AppPage) => void;
  onGoogleLogin: () => void;
  onStartDemo: () => void;
  onSyncGmail: () => void;
  isLoggingIn: boolean;
  isSyncingGmail: boolean;
  userEmail: string | null;
  hasGmailToken: boolean;
  authError: string | null;
}

export const GoogleLoginPage: React.FC<GoogleLoginPageProps> = ({
  onNavigate,
  onGoogleLogin,
  onStartDemo,
  onSyncGmail,
  isLoggingIn,
  isSyncingGmail,
  userEmail,
  hasGmailToken,
  authError,
}) => {
  return (
    <div className="min-h-screen campus-canvas text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="flex items-center justify-between gap-8 px-6 lg:px-12 py-4 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-indigo-100/80 dark:border-slate-800/90">
        <button
          type="button"
          onClick={() => onNavigate('LANDING')}
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight font-display whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/30">
            <Mail className="w-4 h-4" />
          </span>
          <span className="bg-gradient-to-r from-indigo-700 via-blue-600 to-violet-600 dark:from-indigo-300 dark:via-sky-300 dark:to-violet-300 bg-clip-text text-transparent">
            CampusMail
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => onNavigate('DASHBOARD')}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ALL_EMAILS')}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inbox
          </button>
          <button
            type="button"
            onClick={() => onNavigate('DEADLINES')}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Deadlines
          </button>
          <button
            type="button"
            onClick={() => onNavigate('SETTINGS')}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('DASHBOARD')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-white/90 dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/80 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspace</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-indigo-100/90 dark:border-indigo-900/60 rounded-2xl p-8 shadow-xl shadow-indigo-950/[0.06]">
          <div className="flex items-center gap-3.5 mb-5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                Connect Your College Gmail Account
              </h1>
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Google OAuth 2.0 Authentication · Least-Privilege Read-Only Access
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            Sign in with Google to authorize CampusMail to fetch your recent emails, classify them
            into Urgent, Important, and Routine priorities with Gemini AI, and extract academic and
            placement deadlines automatically.
          </p>

          {authError && (
            <div className="p-3.5 mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}

          {userEmail ? (
            <div className="p-5 mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50/90 to-white dark:from-emerald-950/35 dark:to-slate-900/90">
              <div className="flex items-center justify-between gap-4 mb-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Connected as {userEmail}</span>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {hasGmailToken ? 'Gmail Token Active' : 'Session Restored'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
                {hasGmailToken
                  ? 'Your OAuth access token is cached strictly in memory. You can fetch and classify your live Gmail inbox now.'
                  : 'Re-authorize with Google below to obtain a fresh in-memory Gmail API access token.'}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {hasGmailToken ? (
                  <button
                    type="button"
                    onClick={onSyncGmail}
                    disabled={isSyncingGmail}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl shadow-sm shadow-emerald-500/20 transition-all disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGmail ? 'animate-spin' : ''}`} />
                    <span>{isSyncingGmail ? 'Fetching & Classifying Gmail...' : 'Fetch & Classify Gmail Inbox'}</span>
                  </button>
                ) : (
                  <GoogleSignInButton
                    onClick={onGoogleLogin}
                    isLoading={isLoggingIn}
                    label="Refresh Gmail OAuth Token"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('DASHBOARD')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors cursor-pointer"
                >
                  <span>Go to Priority Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
              <GoogleSignInButton
                onClick={onGoogleLogin}
                isLoading={isLoggingIn}
                label="Sign in with Google"
              />
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 rounded-xl hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Continue with Interactive Demo Mode</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="border-t border-indigo-100/80 dark:border-slate-800 pt-5 space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <Shield className="w-3.5 h-3.5" />
              </span>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Minimum Permission Scope:
                </span>{' '}
                Requests only <code className="font-mono text-indigo-700 dark:text-indigo-300">gmail.readonly</code>. CampusMail never
                deletes, modifies, or sends emails from your account.
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="w-3.5 h-3.5" />
              </span>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  In-Memory Token Security:
                </span>{' '}
                OAuth access tokens are stored exclusively in runtime memory and cleared on sign-out,
                and Gemini AI analysis runs solely on the secure backend server.
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
