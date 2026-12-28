import React, { useState } from 'react';
import { Filter, Inbox } from 'lucide-react';
import {
  ALL_CATEGORIES,
  CampusEmail,
  CATEGORY_LABELS,
  EmailCategory,
  PriorityLevel,
  SortMode,
} from '../types/email';
import { sortEmails } from '../utils/emailLogic';
import { EmailCard } from './EmailCard';

interface InboxListViewProps {
  title: string;
  subtitle: string;
  emails: CampusEmail[];
  fixedPriority?: PriorityLevel;
  sortMode: SortMode;
  onSortModeChange: (mode: SortMode) => void;
  onSelectEmail: (email: CampusEmail, focusReasoning?: boolean) => void;
  onTogglePin: (email: CampusEmail) => void;
  onToggleComplete: (email: CampusEmail) => void;
}

export const InboxListView: React.FC<InboxListViewProps> = ({
  title,
  subtitle,
  emails,
  fixedPriority,
  sortMode,
  onSortModeChange,
  onSelectEmail,
  onTogglePin,
  onToggleComplete,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<EmailCategory | 'ALL'>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const filtered = emails.filter((email) => {
    if (fixedPriority && email.priority !== fixedPriority) return false;
    if (selectedCategory !== 'ALL' && email.category !== selectedCategory) return false;
    if (unreadOnly && email.isRead) return false;
    return true;
  });

  const sorted = sortEmails(filtered, sortMode);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-indigo-100/90 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/70 dark:from-indigo-950/45 dark:via-slate-900/95 dark:to-sky-950/30 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
            {title}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              unreadOnly
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white/90 dark:bg-slate-900 border-indigo-200 dark:border-slate-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800'
            }`}
          >
            Unread Only
          </button>

          <div className="flex items-center gap-1 p-1 bg-indigo-50/80 dark:bg-slate-800/90 border border-indigo-100/80 dark:border-slate-700 rounded-xl">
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
              Chronological
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            selectedCategory === 'ALL'
              ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white/90 dark:bg-slate-900/90 border-indigo-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-700 dark:hover:text-indigo-300'
          }`}
        >
          All Categories
        </button>
        {ALL_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white/90 dark:bg-slate-900/90 border-indigo-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-700 dark:hover:text-indigo-300'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Email List */}
      {sorted.length > 0 ? (
        <div className="space-y-3">
          {sorted.map((email) => (
            <EmailCard
              key={email.id}
              email={email}
              onSelect={onSelectEmail}
              onTogglePin={onTogglePin}
              onToggleComplete={onToggleComplete}
            />
          ))}
        </div>
      ) : (
        <div className="p-12 text-center border border-indigo-100/90 dark:border-slate-800 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            No matching emails in this view
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Try clearing your category or unread filter to display all college notices.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setUnreadOnly(false);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-xs cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};
