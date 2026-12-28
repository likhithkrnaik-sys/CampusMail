import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  Pin,
  RefreshCw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  CampusEmail,
  CATEGORY_LABELS,
  EmailCategory,
  PriorityLevel,
} from '../types/email';
import { PRIORITY_STYLES } from './EmailCard';

interface EmailDetailModalProps {
  email: CampusEmail | null;
  highlightReasoning?: boolean;
  onClose: () => void;
  onUpdateEmail: (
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
  ) => void;
  onReclassifyWithAI: (email: CampusEmail) => Promise<void>;
  isReclassifying: boolean;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({
  email,
  highlightReasoning = false,
  onClose,
  onUpdateEmail,
  onReclassifyWithAI,
  isReclassifying,
}) => {
  const [editPriority, setEditPriority] = useState<PriorityLevel>('ROUTINE');
  const [editCategory, setEditCategory] = useState<EmailCategory>('GENERAL_ANNOUNCEMENTS');
  const [editDeadline, setEditDeadline] = useState<string>('');
  const [editDeadlineTask, setEditDeadlineTask] = useState<string>('');
  const [correctionNote, setCorrectionNote] = useState<string>('');
  const [saveFeedbackBanner, setSaveFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (email) {
      setEditPriority(email.priority);
      setEditCategory(email.category);
      setEditDeadline(email.deadline ? email.deadline.slice(0, 16) : '');
      setEditDeadlineTask(email.deadlineTask || '');
      setCorrectionNote('');
      setSaveFeedbackBanner(null);
    }
  }, [email]);

  if (!email) return null;

  const pStyle = PRIORITY_STYLES[email.priority];
  const PriorityIcon = pStyle.icon;

  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedDeadline = editDeadline ? `${editDeadline.slice(0, 16)}:00` : '';
    const hasChanged =
      editPriority !== email.priority ||
      editCategory !== email.category ||
      formattedDeadline !== email.deadline ||
      editDeadlineTask !== email.deadlineTask;

    onUpdateEmail(
      email.id,
      {
        priority: editPriority,
        category: editCategory,
        deadline: formattedDeadline,
        deadlineTask: editDeadlineTask.trim() || (formattedDeadline ? email.subject : ''),
        deadlineUncertain: false,
        deadlineConfirmed: true,
        userCorrected: true,
      },
      hasChanged
        ? {
            previousPriority: email.priority,
            newPriority: editPriority,
            previousCategory: email.category,
            newCategory: editCategory,
            correctedDeadline: formattedDeadline,
            note:
              correctionNote.trim() ||
              `User updated priority to ${editPriority} and category to ${CATEGORY_LABELS[editCategory]}`,
          }
        : undefined
    );
    setSaveFeedbackBanner(
      'Your classification and deadline override has been saved and added to AI feedback memory.'
    );
  };

  const handleConfirmUncertainDeadline = () => {
    onUpdateEmail(email.id, {
      deadlineUncertain: false,
      deadlineConfirmed: true,
      userCorrected: true,
    });
    setSaveFeedbackBanner('Tentative deadline date confirmed.');
  };

  const handleSnooze = (hoursFromNow: number | null) => {
    if (hoursFromNow === null) {
      onUpdateEmail(email.id, { snoozedUntil: '' });
      setSaveFeedbackBanner('Snooze cleared.');
      return;
    }
    const target = new Date(Date.now() + hoursFromNow * 3600 * 1000).toISOString();
    onUpdateEmail(email.id, { snoozedUntil: target });
    setSaveFeedbackBanner(`Email snoozed for ${hoursFromNow} hours.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-2xl h-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-l border-indigo-100/90 dark:border-indigo-900/60 shadow-2xl overflow-y-auto p-6 sm:p-8 flex flex-col justify-between">
        <div>
          {/* Top Modal Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-indigo-100/80 dark:border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5">
                <span className={`inline-flex items-center gap-1 ${pStyle.textClass}`}>
                  <PriorityIcon className="w-3.5 h-3.5" />
                  <span>{pStyle.label}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                  {CATEGORY_LABELS[email.category]}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  AI Confidence: {Math.round(email.confidence * 100)}%
                </span>
              </div>
              <h2
                id="email-detail-modal-title"
                className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display leading-snug"
              >
                {email.subject}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close email details"
              className="p-2 rounded-xl text-slate-500 hover:text-indigo-700 dark:hover:text-white hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sender & Timestamp Metadata */}
          <div className="py-3 border-b border-indigo-100/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div>
              <span className="font-bold text-slate-900 dark:text-white">
                {email.senderName}
              </span>{' '}
              &lt;{email.sender}&gt;
            </div>
            <div className="font-mono tabular-nums text-indigo-700/80 dark:text-indigo-300/80">
              Received: {new Date(email.receivedAt).toLocaleString()}
            </div>
          </div>

          {/* Quick Actions Toolbar */}
          <div className="py-3.5 border-b border-indigo-100/80 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateEmail(email.id, { isCompleted: !email.isCompleted })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                email.isCompleted
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'border-emerald-200/80 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{email.isCompleted ? 'Task Completed' : 'Mark Task Completed'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateEmail(email.id, { isPinned: !email.isPinned })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                email.isPinned
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                  : 'border-amber-200/80 dark:border-slate-700 text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/40'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{email.isPinned ? 'Pinned' : 'Pin Email'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSnooze(email.snoozedUntil ? null : 4)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-sky-200/80 dark:border-slate-700 text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-all cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{email.snoozedUntil ? 'Clear Snooze' : 'Snooze 4h'}</span>
            </button>

            <button
              type="button"
              onClick={() => onReclassifyWithAI(email)}
              disabled={isReclassifying}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-indigo-200/90 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isReclassifying ? 'animate-spin' : ''}`} />
              <span>{isReclassifying ? 'Analyzing with Gemini...' : 'Re-analyze with Gemini AI'}</span>
            </button>
          </div>

          {/* "Why is this email important?" AI Explanation Section */}
          <section
            className={`mt-5 p-4.5 rounded-2xl border ${
              highlightReasoning
                ? 'border-indigo-300 dark:border-indigo-700 bg-gradient-to-br from-indigo-50/95 via-white to-violet-50/85 dark:from-indigo-950/55 dark:via-slate-900 dark:to-violet-950/45 shadow-sm'
                : 'border-indigo-200/75 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/65 via-white to-violet-50/50 dark:from-indigo-950/35 dark:via-slate-900/90 dark:to-violet-950/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-950 dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span>Why is this email important? (AI Classification Reasoning)</span>
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700 dark:text-indigo-300">
                Confidence: {(email.confidence * 100).toFixed(0)}%
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed mb-3">
              {email.reason}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-indigo-100 dark:border-indigo-900/60 text-xs">
              <div>
                <span className="text-indigo-700/80 dark:text-indigo-300/80 font-semibold block mb-0.5">
                  Extracted Summary
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {email.summary}
                </span>
              </div>
              <div>
                <span className="text-indigo-700/80 dark:text-indigo-300/80 font-semibold block mb-0.5">
                  Required Student Action
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {email.requiredAction || 'No mandatory action required.'}
                </span>
              </div>
            </div>

            {email.deadlineUncertain && !email.deadlineConfirmed && (
              <div className="mt-3 pt-3 border-t border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-3">
                <div className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                  Note: The date mentioned in this email appears tentative. Please confirm or adjust
                  the deadline date below.
                </div>
                <button
                  type="button"
                  onClick={handleConfirmUncertainDeadline}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Date
                </button>
              </div>
            )}
          </section>

          {/* Full Email Body */}
          <section className="mt-6">
            <h3 className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
              Full Email Content
            </h3>
            <div className="p-4.5 rounded-2xl border border-indigo-100/85 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/70 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {email.body}
            </div>
          </section>

          {/* Smart Reminder Toggles for this Email */}
          {email.deadline && (
            <section className="mt-6 p-4.5 rounded-2xl border border-amber-200/75 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300 mb-3">
                <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Deadline Reminder Intervals for this Task</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-200">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={email.reminder24h}
                    onChange={(e) =>
                      onUpdateEmail(email.id, { reminder24h: e.target.checked })
                    }
                    className="rounded border-amber-300 accent-indigo-600"
                  />
                  <span>24 hours before</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={email.reminder12h}
                    onChange={(e) =>
                      onUpdateEmail(email.id, { reminder12h: e.target.checked })
                    }
                    className="rounded border-amber-300 accent-indigo-600"
                  />
                  <span>12 hours before</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={email.reminder1h}
                    onChange={(e) =>
                      onUpdateEmail(email.id, { reminder1h: e.target.checked })
                    }
                    className="rounded border-amber-300 accent-indigo-600"
                  />
                  <span>1 hour before</span>
                </label>
              </div>
            </section>
          )}

          {/* User Control & AI Correction Form */}
          <section className="mt-6 p-5 rounded-2xl border border-indigo-100/90 dark:border-slate-800 bg-indigo-50/35 dark:bg-slate-800/35">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-1">
              <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>User Control & AI Correction</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Override the AI priority, category, or extracted deadline. Your corrections are never
              overwritten by AI and train future classifications.
            </p>

            {saveFeedbackBanner && (
              <div className="p-3 mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{saveFeedbackBanner}</span>
              </div>
            )}

            <form onSubmit={handleSaveCorrection} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="override-priority"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Priority Level
                  </label>
                  <select
                    id="override-priority"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  >
                    <option value="URGENT">URGENT – Immediate Action</option>
                    <option value="IMPORTANT">IMPORTANT – Needs Attention</option>
                    <option value="ROUTINE">ROUTINE – Informational</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="override-category"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="override-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as EmailCategory)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  >
                    {ALL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="override-deadline"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Extracted Deadline Date & Time
                  </label>
                  <input
                    id="override-deadline"
                    type="datetime-local"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="override-task-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Task / Event Name
                  </label>
                  <input
                    id="override-task-name"
                    type="text"
                    value={editDeadlineTask}
                    onChange={(e) => setEditDeadlineTask(e.target.value)}
                    placeholder="e.g., Internship Registration"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="override-note"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Feedback Note for Future AI Classifications (Optional)
                </label>
                <input
                  id="override-note"
                  type="text"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="e.g., Always treat emails from this professor as Urgent"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-sm shadow-indigo-500/25 transition-all cursor-pointer"
                >
                  Save Correction & Train AI
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
