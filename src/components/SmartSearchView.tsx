import React, { useEffect, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import { CampusEmail } from '../types/email';
import { executeNaturalLanguageSearch } from '../utils/emailLogic';
import { EmailCard } from './EmailCard';

interface SmartSearchViewProps {
  emails: CampusEmail[];
  initialQuery?: string;
  onSelectEmail: (email: CampusEmail, focusReasoning?: boolean) => void;
  onTogglePin: (email: CampusEmail) => void;
  onToggleComplete: (email: CampusEmail) => void;
}

const EXAMPLE_QUERIES = [
  'Show all placement emails',
  'Find examination notifications',
  'Show emails containing deadlines this week',
  'Find internship registration emails',
  'Show urgent emails from the last seven days',
  'Show assignment deadlines',
  'Find tuition fee payment notices',
];

export const SmartSearchView: React.FC<SmartSearchViewProps> = ({
  emails,
  initialQuery = '',
  onSelectEmail,
  onTogglePin,
  onToggleComplete,
}) => {
  const [queryText, setQueryText] = useState(initialQuery);

  useEffect(() => {
    setQueryText(initialQuery);
  }, [initialQuery]);

  const { results, interpretedFilters } = executeNaturalLanguageSearch(emails, queryText);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-br from-violet-50/85 via-white to-indigo-50/75 dark:from-violet-950/40 dark:via-slate-900/95 dark:to-indigo-950/35 shadow-xs">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
            Smart Natural Language Search
          </h1>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Search across your college inbox using natural English queries for categories, priority
          levels, time windows, or upcoming deadlines.
        </p>
      </div>

      {/* Search Input Bar */}
      <div className="relative">
        <label htmlFor="smart-search-input" className="sr-only">
          Natural Language Email Search
        </label>
        <Search className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          id="smart-search-input"
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Try: 'Show emails containing deadlines this week' or 'Show all placement emails'..."
          className="w-full pl-11 pr-10 py-3.5 text-sm rounded-2xl border border-indigo-200/90 dark:border-indigo-800/80 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-sm shadow-indigo-950/[0.04] focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-400 transition-all"
        />
        {queryText && (
          <button
            type="button"
            onClick={() => setQueryText('')}
            aria-label="Clear search query"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:text-indigo-300 dark:hover:bg-indigo-950/60 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Clickable Natural Language Example Prompts */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          Natural Language Example Queries:
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setQueryText(example)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                queryText.toLowerCase() === example.toLowerCase()
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white/95 dark:bg-slate-900/90 border-indigo-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300'
              }`}
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {/* Interpreted Query Semantics */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 px-4 rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50/85 via-white to-violet-50/75 dark:from-indigo-950/45 dark:via-slate-900/90 dark:to-violet-950/35 text-xs text-slate-700 dark:text-slate-300">
        <div>
          <span className="font-bold text-indigo-800 dark:text-indigo-300">
            Active Query Interpretation:
          </span>{' '}
          {interpretedFilters.join(' · ')}
        </div>
        <div className="font-mono tabular-nums font-bold text-indigo-700 dark:text-indigo-300">
          {results.length} matching {results.length === 1 ? 'email' : 'emails'}
        </div>
      </div>

      {/* Results List */}
      <div className="space-y-3">
        {results.map((email) => (
          <EmailCard
            key={email.id}
            email={email}
            onSelect={onSelectEmail}
            onTogglePin={onTogglePin}
            onToggleComplete={onToggleComplete}
          />
        ))}
      </div>
    </div>
  );
};
