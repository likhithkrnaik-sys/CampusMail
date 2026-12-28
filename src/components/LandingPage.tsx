import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  MailCheck,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { AppPage } from '../types/email';

interface LandingPageProps {
  onNavigate: (page: AppPage) => void;
  onStartDemo: () => void;
  onGoogleLogin: () => void;
  isLoggingIn: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onStartDemo,
  onGoogleLogin,
  isLoggingIn,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen campus-canvas text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-8 px-6 lg:px-12 py-4 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-indigo-100/80 dark:border-slate-800/90">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('LANDING');
          }}
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight font-display whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/30">
            <MailCheck className="w-4 h-4" />
          </span>
          <span className="bg-gradient-to-r from-indigo-700 via-blue-600 to-violet-600 dark:from-indigo-300 dark:via-sky-300 dark:to-violet-300 bg-clip-text text-transparent">
            CampusMail
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a
            href="#triage"
            className="hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Priority Triage
          </a>
          <a
            href="#deadlines"
            className="hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Deadline Extraction
          </a>
          <a
            href="#control"
            className="hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            User Control
          </a>
          <a
            href="#login-section"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('LOGIN');
            }}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Gmail Connect
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartDemo}
            className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-sm shadow-indigo-500/25 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Interactive Workspace
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-12 py-12 lg:py-16">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-3 tracking-wide">
              Smart College Email Management System · Built for Academic & Placement Workflows
            </p>
            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white font-display leading-tight mb-5"
              style={{ textWrap: 'balance' }}
            >
              Never miss an{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 dark:from-indigo-400 dark:via-sky-400 dark:to-violet-400 bg-clip-text text-transparent">
                exam registration, placement slot,
              </span>{' '}
              or assignment deadline again.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mb-8">
              College inboxes flood students with hundreds of club promotions, routine announcements,
              and critical academic notices every week. CampusMail connects to Gmail and uses Gemini AI
              to surface urgent actions, extract verifiable deadlines, and trigger configurable reminders
              while keeping you in full control.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 hover:from-indigo-700 hover:via-blue-700 hover:to-violet-700 rounded-xl shadow-md shadow-indigo-500/25 hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Explore Interactive Demo (22 College Emails)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <GoogleSignInButton
                onClick={onGoogleLogin}
                isLoading={isLoggingIn}
                label="Sign in with Google"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="text-emerald-700 dark:text-emerald-400">Read-only Gmail OAuth 2.0</span>
              <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
              <span className="text-indigo-700 dark:text-indigo-300">Zero auto-deleted emails</span>
              <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
              <span className="text-violet-700 dark:text-violet-300">Human-in-the-loop AI corrections</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div className="relative flex-1 min-h-[300px] rounded-2xl overflow-hidden border border-indigo-200/80 dark:border-indigo-900/60 bg-slate-900 shadow-xl shadow-indigo-950/15">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/campus_hero_workspace_1796796752681.jpg"
                  alt="University student reviewing prioritized academic schedules and deadlines on laptop"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-indigo-950 via-slate-900 to-violet-950 text-slate-200">
                  <MailCheck className="w-10 h-10 text-indigo-400 mb-3" />
                  <p className="text-sm font-semibold">CampusMail Priority Workspace</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-indigo-950/40 to-transparent flex flex-col justify-end p-6 text-white">
                <div className="text-xs font-medium text-sky-200 mb-1">
                  Live Priority Triage Preview · Winter Semester
                </div>
                <p className="text-base font-semibold leading-snug mb-2">
                  “CloudScale Systems Round 2 Interview Slot Confirmation — Due Tomorrow 10:00 AM”
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-200 font-mono tabular-nums">
                  <span className="text-rose-400 font-semibold">URGENT</span>
                  <span aria-hidden="true">·</span>
                  <span>Placement Cell</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">99% AI Confidence</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Quantitative Strip Below Hero Split */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-indigo-100/80 dark:border-slate-800/90">
          <div className="p-5 border border-rose-200/80 dark:border-rose-900/60 rounded-2xl bg-gradient-to-br from-rose-50/90 via-white to-white dark:from-rose-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
            <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
              3 Priority Tiers
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
              Urgent (Rose) · Important (Amber) · Routine (Sky)
            </div>
          </div>
          <div className="p-5 border border-indigo-200/80 dark:border-indigo-900/60 rounded-2xl bg-gradient-to-br from-indigo-50/90 via-white to-white dark:from-indigo-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
            <div className="text-2xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
              10 Campus Categories
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
              Exams · Placements · Internships · Assignments · Fees & more
            </div>
          </div>
          <div className="p-5 border border-amber-200/80 dark:border-amber-900/60 rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-white dark:from-amber-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              24h / 12h / 1h
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
              Configurable deadline reminders with zero duplicate noise
            </div>
          </div>
          <div className="p-5 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-white dark:from-emerald-950/35 dark:via-slate-900/95 dark:to-slate-900/90 shadow-xs">
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              100% User Authority
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
              Override priorities, fix dates, and train future classifications
            </div>
          </div>
        </section>

        {/* Mechanism-to-Outcome Feature Grid */}
        <section id="triage" className="mt-16 pt-12 border-t border-indigo-100/80 dark:border-slate-800/90">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-display mb-2">
              Designed for high-volume college inboxes
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Every module links directly from student need to transparent AI classification and
              verifiable deadline tracking.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 border border-rose-200/75 dark:border-rose-900/50 rounded-2xl bg-gradient-to-br from-rose-50/55 via-white to-white dark:from-rose-950/25 dark:via-slate-900/95 dark:to-slate-900 hover:-translate-y-0.5 hover:shadow-md hover:shadow-rose-950/[0.06] transition-all duration-200">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center mb-4 shadow-sm shadow-rose-500/25">
                <CalendarClock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                01. Calibrated AI Priority & Deadline Extraction
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                Gemini AI reads incoming notices, separates critical exam or placement deadlines from
                routine club announcements, and flags ambiguous dates for manual student confirmation.
              </p>
              <div className="text-xs font-medium text-rose-700 dark:text-rose-400">
                Includes plain-language “Why is this email important?” reasoning
              </div>
            </div>

            <div
              id="deadlines"
              className="p-6 border border-amber-200/75 dark:border-amber-900/50 rounded-2xl bg-gradient-to-br from-amber-50/55 via-white to-white dark:from-amber-950/25 dark:via-slate-900/95 dark:to-slate-900 hover:-translate-y-0.5 hover:shadow-md hover:shadow-amber-950/[0.06] transition-all duration-200"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center mb-4 shadow-sm shadow-amber-500/25">
                <Bell className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                02. Chronological Deadlines & Smart Reminders
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                View all academic, internship, and fee deadlines sorted chronologically across
                Upcoming, Overdue, and Completed views with 24-hour, 12-hour, and 1-hour alerts.
              </p>
              <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Live tabular countdowns · Zero notification spam for routine emails
              </div>
            </div>

            <div
              id="control"
              className="p-6 border border-indigo-200/75 dark:border-indigo-900/50 rounded-2xl bg-gradient-to-br from-indigo-50/55 via-white to-white dark:from-indigo-950/25 dark:via-slate-900/95 dark:to-slate-900 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-950/[0.06] transition-all duration-200"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center mb-4 shadow-sm shadow-indigo-500/25">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                03. Complete User Control & Natural Language Search
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                Change any priority or category, correct extracted dates, pin or snooze threads, and
                search in plain English like “Show emails containing deadlines this week.”
              </p>
              <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                Corrections persist to Firestore and guide future AI classifications
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-indigo-100/80 dark:border-slate-800/90 bg-white/70 dark:bg-slate-950/70 backdrop-blur-sm px-6 lg:px-12 py-6 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-4">
        <div className="font-medium text-slate-700 dark:text-slate-300">
          CampusMail – Smart College Email Manager
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('LOGIN')}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 font-medium cursor-pointer"
          >
            Google OAuth Setup
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onStartDemo}
            className="hover:text-indigo-700 dark:hover:text-indigo-300 font-medium cursor-pointer"
          >
            Launch Demo Mode
          </button>
        </div>
      </footer>
    </div>
  );
};
