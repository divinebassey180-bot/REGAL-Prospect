import { useState } from 'react';
import { FileText, Search, Trash2 } from 'lucide-react';
import type { AppView, ResearchSession } from '../types/intelligence';

interface HistoryViewProps {
  sessions: ResearchSession[];
  activeSessionId: string | null;
  isCloudSynced: boolean;
  isSyncing: boolean;
  onSelectSession: (session: ResearchSession, targetView?: AppView) => void;
  onDeleteSession: (id: string) => void;
  onClearHistory: () => void;
  onNavigate: (view: AppView) => void;
}

export function HistoryView({
  sessions,
  activeSessionId,
  isCloudSynced,
  isSyncing,
  onSelectSession,
  onDeleteSession,
  onClearHistory,
  onNavigate,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filtered = sessions.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.input.targetIndustry.toLowerCase().includes(q) ||
      s.input.geographicalMarket.toLowerCase().includes(q) ||
      s.input.businessObjective.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F0E8]">
            Research History
          </h1>
          <p className="text-sm text-[#9A958B] mt-1">
            {isCloudSynced
              ? isSyncing
                ? 'Syncing research briefs with Cloud Firestore...'
                : 'Synced to your Google account via Cloud Firestore. Delete individual briefs or clear all records at any time.'
              : 'Stored locally in your browser. Sign in with Google to sync briefs across devices via Cloud Firestore.'}
          </p>
        </div>

        {sessions.length > 0 && (
          <div className="shrink-0">
            {confirmClearAll ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClearAll(false);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#D95B5B] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.14)] text-xs text-[#9A958B] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D95B5B]/40 hover:border-[#D95B5B] text-xs font-medium text-[#D95B5B] transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search Bar */}
      {sessions.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-[#9A958B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Filter saved research briefs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, industry, or geographical market..."
            className="w-full min-h-[44px] rounded-lg bg-[#121217] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none pl-10 pr-4 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
          />
        </div>
      )}

      {/* History List or Empty State */}
      {sessions.length === 0 ? (
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-8 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#F4F0E8]">
            Research History Is Empty
          </h2>
          <p className="text-sm text-[#9A958B] max-w-md mx-auto">
            Completed analyses are saved automatically in your browser so you can compare prospects, export reports, and revisit outreach drafts.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('research')}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors"
          >
            Start New Research
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-6 text-center text-sm text-[#9A958B]">
          No saved briefs match "{query}".
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((session) => {
            const isActive = session.id === activeSessionId;
            const topScore = session.result.prospects.reduce(
              (max, p) => Math.max(max, p.totalScore),
              0
            );
            const isConfirmingDelete = pendingDeleteId === session.id;

            return (
              <div
                key={session.id}
                className={`rounded-xl bg-[#121217] border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isActive
                    ? 'border-[#C6A86B]/50'
                    : 'border-[rgba(244,240,232,0.08)]'
                }`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A958B]">
                    <span>{new Date(session.createdAt).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.input.targetIndustry}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-data">
                      {session.result.prospects.length} prospects · Peak {topScore}/100
                    </span>
                    {session.isDemoData && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C6A86B]">Demonstration Data</span>
                      </>
                    )}
                    {isActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#3FA67A]">Active</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-base font-semibold text-[#F4F0E8] truncate">
                    {session.title}
                  </h2>
                  <p className="text-xs text-[#9A958B] line-clamp-2">
                    {session.input.businessObjective}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectSession(session, 'analysis')}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#18181F] hover:bg-[#22222B] border border-[rgba(244,240,232,0.12)] text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
                  >
                    Open Analysis
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectSession(session, 'reports')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.12)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#C6A86B]" />
                    <span>Report</span>
                  </button>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSession(session.id);
                          setPendingDeleteId(null);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#D95B5B] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[rgba(244,240,232,0.12)] text-xs text-[#9A958B]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete brief ${session.title}`}
                      onClick={() => setPendingDeleteId(session.id)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[rgba(244,240,232,0.12)] text-[#9A958B] hover:text-[#D95B5B] hover:border-[#D95B5B]/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
