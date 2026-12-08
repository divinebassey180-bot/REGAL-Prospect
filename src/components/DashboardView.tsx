import { ArrowRight, FileText, Plus, Sparkles } from 'lucide-react';
import type { AppView, ResearchSession } from '../types/intelligence';

interface DashboardViewProps {
  sessions: ResearchSession[];
  activeSession: ResearchSession | null;
  onNavigate: (view: AppView) => void;
  onSelectSession: (session: ResearchSession, targetView?: AppView) => void;
  onStartDemo: () => void;
}

export function DashboardView({
  sessions,
  activeSession,
  onNavigate,
  onSelectSession,
  onStartDemo,
}: DashboardViewProps) {
  const allProspects = sessions.flatMap((s) => s.result.prospects);
  const highPriorityCount = allProspects.filter((p) => p.totalScore >= 75).length;
  const averageScore =
    allProspects.length > 0
      ? Math.round(
          allProspects.reduce((acc, p) => acc + p.totalScore, 0) / allProspects.length
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Hero Briefing Header */}
      <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.09)] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#C6A86B]">
              Executive Business Intelligence
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F0E8] tracking-tight leading-tight text-balance">
              Evidence-Based Prospect Analysis &amp; Scoring
            </h1>
            <p className="text-sm sm:text-base text-[#9A958B] leading-relaxed">
              Evaluate supplied business objectives, market targets, and prospect notes on a transparent 100-point rubric. Verified facts are separated from assumptions, missing information is explicitly flagged, and drafts never invent contact details.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('research')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Start New Research</span>
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[rgba(244,240,232,0.16)] hover:border-[#C6A86B]/50 text-[#F4F0E8] font-medium text-sm transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A86B] shrink-0" />
              <span>Load Demonstration Brief</span>
            </button>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section aria-label="Portfolio summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-4 sm:p-5">
          <p className="text-xs text-[#9A958B]">Saved Research Briefs</p>
          <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-[#F4F0E8] mt-1.5">
            {sessions.length}
          </p>
        </div>
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-4 sm:p-5">
          <p className="text-xs text-[#9A958B]">Prospects Scored</p>
          <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-[#F4F0E8] mt-1.5">
            {allProspects.length}
          </p>
        </div>
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-4 sm:p-5">
          <p className="text-xs text-[#9A958B]">High-Priority Targets (75+)</p>
          <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-[#C6A86B] mt-1.5">
            {highPriorityCount}
          </p>
        </div>
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-4 sm:p-5">
          <p className="text-xs text-[#9A958B]">Mean Prospect Score</p>
          <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-[#F4F0E8] mt-1.5">
            {allProspects.length > 0 ? `${averageScore}/100` : '—'}
          </p>
        </div>
      </section>

      {/* Active Session Spotlight or Empty State */}
      {activeSession ? (
        <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(244,240,232,0.08)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A958B]">
                <span>Active Workspace Brief</span>
                <span aria-hidden="true">·</span>
                <span>{activeSession.input.targetIndustry}</span>
                {activeSession.isDemoData && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C6A86B]">Demonstration Data</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#F4F0E8] mt-1">
                {activeSession.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('analysis')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#18181F] hover:bg-[#202029] border border-[rgba(244,240,232,0.12)] text-sm font-medium text-[#F4F0E8] transition-colors whitespace-nowrap"
              >
                <span>Open Scoring Table</span>
                <ArrowRight className="w-4 h-4 text-[#C6A86B]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[rgba(244,240,232,0.12)] hover:border-[#C6A86B]/50 text-sm font-medium text-[#F4F0E8] transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-[#C6A86B]" />
                <span>View Report</span>
              </button>
            </div>
          </div>

          <p className="text-sm text-[#9A958B] leading-relaxed">
            {activeSession.result.executiveReport.executiveSummary}
          </p>
        </section>
      ) : (
        <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-6 sm:p-8 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#F4F0E8]">
            No Research Briefs Stored Yet
          </h2>
          <p className="text-sm text-[#9A958B] max-w-lg mx-auto leading-relaxed">
            Start a new research brief with your own prospect notes, or load the clearly labeled Demonstration Brief to inspect the 100-point scoring matrix, risk audit, and outreach drafting workflow.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('research')}
              className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Create First Brief
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-[#F4F0E8] font-medium text-sm transition-colors whitespace-nowrap"
            >
              Try Demonstration Data
            </button>
          </div>
        </section>
      )}

      {/* Recent Saved Briefs */}
      {sessions.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F4F0E8]">Recent Research History</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[40px] px-2 text-xs font-medium text-[#C6A86B] hover:text-[#D4B97E] transition-colors whitespace-nowrap"
            >
              Manage All ({sessions.length})
            </button>
          </div>

          <div className="divide-y divide-[rgba(244,240,232,0.08)] rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)]">
            {sessions.slice(0, 4).map((session) => {
              const topScore = session.result.prospects.reduce(
                (max, p) => Math.max(max, p.totalScore),
                0
              );
              return (
                <div
                  key={session.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A958B]">
                      <span>{new Date(session.createdAt).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.input.geographicalMarket}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data">
                        {session.result.prospects.length} prospects
                      </span>
                      {session.isDemoData && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C6A86B]">Demonstration Data</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#F4F0E8] truncate">{session.title}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-data text-xs text-[#C6A86B]">
                      Peak {topScore}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectSession(session, 'analysis')}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#18181F] hover:bg-[#22222B] border border-[rgba(244,240,232,0.12)] text-xs font-medium text-[#F4F0E8] transition-colors whitespace-nowrap"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Version 1 Analytical Scope Disclosure */}
      <section className="rounded-xl bg-[#0E0E13] border border-[rgba(244,240,232,0.07)] p-4 sm:p-5">
        <p className="text-xs font-medium text-[#F4F0E8]">
          Version 1 Analytical Scope &amp; Evidence Integrity
        </p>
        <p className="text-xs text-[#9A958B] mt-1 leading-relaxed">
          REGAL INTELLIGENCE analyzes strictly the business objectives and prospect information you provide. It does not perform live web scraping, external email lookup, or database crawling, and never fabricates missing contacts or unverified metrics.
        </p>
      </section>
    </div>
  );
}
