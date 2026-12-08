import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  FileText,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import type {
  AppView,
  ProspectAnalysis,
  ResearchSession,
} from '../types/intelligence';
import { sortProspects, type ProspectSortField } from '../utils/scoring';

interface AnalysisResultsViewProps {
  session: ResearchSession | null;
  onNavigate: (view: AppView) => void;
  onSelectProspectForOutreach: (prospect: ProspectAnalysis) => void;
}

const CRITERIA_LABELS: {
  key: keyof ProspectAnalysis['scoreBreakdown'];
  label: string;
  max: number;
}[] = [
  { key: 'industryRelevance', label: 'Industry Relevance', max: 30 },
  { key: 'potentialNeed', label: 'Potential Need', max: 25 },
  { key: 'partnershipSuitability', label: 'Partnership Suitability', max: 20 },
  { key: 'evidenceQuality', label: 'Evidence Quality', max: 15 },
  { key: 'contactAccessibility', label: 'Contact Accessibility', max: 10 },
];

export function AnalysisResultsView({
  session,
  onNavigate,
  onSelectProspectForOutreach,
}: AnalysisResultsViewProps) {
  const [sortField, setSortField] = useState<ProspectSortField>('totalScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(
    session?.result.prospects[0]?.id ?? null
  );

  if (!session) {
    return (
      <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#F4F0E8]">
          No Analysis Loaded
        </h1>
        <p className="text-sm text-[#9A958B] max-w-md mx-auto">
          Run a research brief or open a saved session from History to inspect prospect scores, verified evidence, and opportunities.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('research')}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors"
        >
          Go to Research Workspace
        </button>
      </div>
    );
  }

  const { result } = session;
  const sortedProspects = sortProspects(result.prospects, sortField, sortDir);

  const toggleSort = (field: ProspectSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir(field === 'businessName' ? 'asc' : 'desc');
    }
  };

  const getTierStyle = (tier: ProspectAnalysis['priorityTier']) => {
    if (tier === 'High Priority') return 'text-[#3FA67A]';
    if (tier === 'Qualified') return 'text-[#C6A86B]';
    return 'text-[#9A958B]';
  };

  return (
    <div className="space-y-8">
      {/* Results Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A958B]">
            <span>{session.input.targetIndustry}</span>
            <span aria-hidden="true">·</span>
            <span>{session.input.geographicalMarket}</span>
            {session.isDemoData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C6A86B] font-medium">Demonstration Data</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F0E8]">
            Analysis &amp; Prospect Scoring
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Full Executive Report</span>
          </button>
        </div>
      </div>

      {/* Agent Objective Interpretation & Subtasks */}
      <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-[#C6A86B]">
            Interpreted Objective &amp; Analytical Plan
          </h2>
          <p className="text-sm text-[#F4F0E8] leading-relaxed">
            {result.objectiveInterpretation}
          </p>
        </div>

        {result.subtasks.length > 0 && (
          <div className="pt-2 border-t border-[rgba(244,240,232,0.08)]">
            <p className="text-xs font-medium text-[#9A958B] mb-2">Subtasks Executed</p>
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#F4F0E8]">
              {result.subtasks.map((task, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="font-mono-data text-[#C6A86B] shrink-0">
                    {String(index + 1).padStart(2, '0')}.
                  </span>
                  <span>{task}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {result.missingEssentialContext.length > 0 && (
          <div className="rounded-lg bg-[#181510] border border-[#D49B3B]/35 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D49B3B]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Missing Context Across Brief</span>
            </div>
            <ul className="text-xs text-[#F4F0E8] space-y-1 pl-6 list-disc">
              {result.missingEssentialContext.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Prospect Scoring Table (Desktop Table + Mobile Cards) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F0E8]">
              Prospect Scoring Matrix (0–100)
            </h2>
            <p className="text-xs text-[#9A958B]">
              Missing information is flagged separately and never treated as negative operational evidence.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSort('totalScore')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                sortField === 'totalScore'
                  ? 'border-[#C6A86B]/50 text-[#C6A86B] bg-[#18181F]'
                  : 'border-[rgba(244,240,232,0.12)] text-[#9A958B]'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Sort: Score</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSort('businessName')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                sortField === 'businessName'
                  ? 'border-[#C6A86B]/50 text-[#C6A86B] bg-[#18181F]'
                  : 'border-[rgba(244,240,232,0.12)] text-[#9A958B]'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Sort: Name</span>
            </button>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[rgba(244,240,232,0.09)] text-[11px] font-medium text-[#9A958B]">
                <th className="py-3.5 px-4">Prospect</th>
                <th className="py-3.5 px-3 text-right">Industry (30)</th>
                <th className="py-3.5 px-3 text-right">Need (25)</th>
                <th className="py-3.5 px-3 text-right">Partner (20)</th>
                <th className="py-3.5 px-3 text-right">Evidence (15)</th>
                <th className="py-3.5 px-3 text-right">Contact (10)</th>
                <th className="py-3.5 px-3 text-right">Total</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(244,240,232,0.07)] text-sm">
              {sortedProspects.map((prospect) => {
                const sb = prospect.scoreBreakdown;
                const isExpanded = expandedId === prospect.id;
                return (
                  <tr
                    key={prospect.id}
                    className={`transition-colors ${
                      isExpanded ? 'bg-[#18181F]' : 'hover:bg-[#15151C]'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#F4F0E8]">{prospect.businessName}</p>
                      <p className="text-xs text-[#9A958B]">
                        {prospect.industry} · {prospect.location} ·{' '}
                        <span className={getTierStyle(prospect.priorityTier)}>
                          {prospect.priorityTier}
                        </span>
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-xs text-[#F4F0E8]">
                      {sb.industryRelevance.score}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-xs text-[#F4F0E8]">
                      {sb.potentialNeed.score}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-xs text-[#F4F0E8]">
                      {sb.partnershipSuitability.score}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-xs text-[#F4F0E8]">
                      {sb.evidenceQuality.score}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-xs text-[#F4F0E8]">
                      {sb.contactAccessibility.score}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-sm font-semibold text-[#C6A86B]">
                      {prospect.totalScore}/100
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : prospect.id)
                          }
                          className="min-h-[36px] px-3 py-1 rounded-md border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs text-[#F4F0E8] whitespace-nowrap"
                        >
                          {isExpanded ? 'Hide Detail' : 'Inspect'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectProspectForOutreach(prospect)}
                          className="min-h-[36px] px-3 py-1 rounded-md bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] text-xs font-semibold whitespace-nowrap"
                        >
                          Outreach
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards for Scoring Table */}
        <div className="md:hidden space-y-3">
          {sortedProspects.map((prospect) => {
            const sb = prospect.scoreBreakdown;
            const isExpanded = expandedId === prospect.id;
            return (
              <div
                key={prospect.id}
                className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F4F0E8]">
                      {prospect.businessName}
                    </h3>
                    <p className="text-xs text-[#9A958B] mt-0.5">
                      {prospect.industry} · {prospect.location}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-data text-lg font-semibold text-[#C6A86B]">
                      {prospect.totalScore}/100
                    </p>
                    <p className={`text-[11px] font-medium ${getTierStyle(prospect.priorityTier)}`}>
                      {prospect.priorityTier}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5 text-center py-2 border-y border-[rgba(244,240,232,0.07)]">
                  <div>
                    <p className="text-[10px] text-[#9A958B]">Ind</p>
                    <p className="font-mono-data text-xs text-[#F4F0E8]">
                      {sb.industryRelevance.score}/30
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9A958B]">Need</p>
                    <p className="font-mono-data text-xs text-[#F4F0E8]">
                      {sb.potentialNeed.score}/25
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9A958B]">Part</p>
                    <p className="font-mono-data text-xs text-[#F4F0E8]">
                      {sb.partnershipSuitability.score}/20
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9A958B]">Evid</p>
                    <p className="font-mono-data text-xs text-[#F4F0E8]">
                      {sb.evidenceQuality.score}/15
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9A958B]">Cont</p>
                    <p className="font-mono-data text-xs text-[#F4F0E8]">
                      {sb.contactAccessibility.score}/10
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : prospect.id)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] text-xs font-medium text-[#F4F0E8]"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Hide Analysis</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>Inspect Breakdown</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectProspectForOutreach(prospect)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A86B] text-[#0A0A0D] text-xs font-semibold"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Draft Outreach</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Expanded Prospect Deep-Dive */}
      {sortedProspects
        .filter((p) => p.id === expandedId)
        .map((prospect) => (
          <section
            key={`detail-${prospect.id}`}
            aria-label={`Detailed analysis for ${prospect.businessName}`}
            className="rounded-xl bg-[#121217] border border-[#C6A86B]/30 p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(244,240,232,0.08)] pb-4">
              <div>
                <p className="text-xs text-[#C6A86B] font-medium">
                  Prospect Evidence Dossier
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F4F0E8]">
                  {prospect.businessName}
                </h3>
                <p className="text-xs text-[#9A958B] mt-0.5">
                  Contact Supplied: {prospect.contactInfoSupplied}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectProspectForOutreach(prospect)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="w-4 h-4" />
                <span>Draft Outreach for {prospect.businessName.split(' ')[0]}</span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#9A958B]">Relevance &amp; Score Rationale</p>
              <p className="text-sm text-[#F4F0E8] leading-relaxed">{prospect.potentialRelevance}</p>
              <p className="text-xs text-[#9A958B] leading-relaxed">{prospect.scoreRationale}</p>
            </div>

            {/* 5-Criterion Score Explanations */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#F4F0E8]">
                Score Breakdown &amp; Explanations
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CRITERIA_LABELS.map(({ key, label, max }) => {
                  const criterion = prospect.scoreBreakdown[key];
                  return (
                    <div
                      key={key}
                      className="rounded-lg bg-[#0D0D12] border border-[rgba(244,240,232,0.08)] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#F4F0E8]">{label}</span>
                        <span className="font-mono-data text-xs font-semibold text-[#C6A86B]">
                          {criterion.score} / {max}
                        </span>
                      </div>
                      <p className="text-xs text-[#9A958B] leading-relaxed">
                        {criterion.explanation}
                      </p>
                      {criterion.missingDataNote && (
                        <p className="text-[11px] text-[#D49B3B]">
                          Missing data note: {criterion.missingDataNote}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Facts vs Assumptions vs Missing Information */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#3FA67A]">
                  Verified Facts (User-Supplied)
                </h4>
                {prospect.verifiedFacts.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[#F4F0E8] list-disc pl-4">
                    {prospect.verifiedFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#9A958B]">No verified facts isolated.</p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#C6A86B]">
                  Working Assumptions (Unverified)
                </h4>
                {prospect.assumptions.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[#F4F0E8] list-disc pl-4">
                    {prospect.assumptions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#9A958B]">No extra assumptions needed.</p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#D49B3B]">
                  Missing Information (Flagged)
                </h4>
                {prospect.missingInformation.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-[#F4F0E8] list-disc pl-4">
                    {prospect.missingInformation.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#9A958B]">No critical gaps flagged.</p>
                )}
              </div>
            </div>

            {/* Needs & Partnerships */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[rgba(244,240,232,0.08)]">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#F4F0E8]">
                  Identified Business Needs
                </h4>
                <ul className="space-y-1 text-xs text-[#9A958B] list-disc pl-4">
                  {prospect.potentialNeeds.map((need, idx) => (
                    <li key={idx}>{need}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#F4F0E8]">
                  Partnership Possibilities
                </h4>
                <ul className="space-y-1 text-xs text-[#9A958B] list-disc pl-4">
                  {prospect.partnershipOpportunities.map((opp, idx) => (
                    <li key={idx}>{opp}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        ))}

      {/* Opportunities & Risks */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F4F0E8]">
            Commercial Opportunities
          </h2>
          {result.opportunities.length > 0 ? (
            <div className="divide-y divide-[rgba(244,240,232,0.08)]">
              {result.opportunities.map((opp) => (
                <div key={opp.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="text-sm font-medium text-[#F4F0E8]">{opp.title}</p>
                    <span className="text-xs font-medium text-[#C6A86B] shrink-0">
                      {opp.commercialImpact.length <= 10
                        ? `${opp.commercialImpact} Impact`
                        : opp.commercialImpact}
                    </span>
                  </div>
                  <p className="text-xs text-[#9A958B]">{opp.prospectName}</p>
                  <p className="text-xs text-[#F4F0E8]/90 leading-relaxed">{opp.description}</p>
                  <p className="text-xs text-[#9A958B]">
                    <span className="text-[#F4F0E8] font-medium">Next action:</span>{' '}
                    {opp.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#9A958B]">No commercial opportunities identified yet.</p>
          )}
        </div>

        <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D49B3B]" />
            <h2 className="text-base font-semibold text-[#F4F0E8]">
              Identified Risks &amp; Mitigations
            </h2>
          </div>
          {result.risks.length > 0 ? (
            <div className="divide-y divide-[rgba(244,240,232,0.08)]">
              {result.risks.map((risk) => (
                <div key={risk.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[#F4F0E8]">{risk.title}</p>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        risk.severity === 'High'
                          ? 'text-[#D95B5B]'
                          : risk.severity === 'Medium'
                            ? 'text-[#D49B3B]'
                            : 'text-[#9A958B]'
                      }`}
                    >
                      {risk.severity} Risk
                    </span>
                  </div>
                  <p className="text-xs text-[#F4F0E8]/90 leading-relaxed">{risk.description}</p>
                  <p className="text-xs text-[#9A958B]">
                    <span className="text-[#F4F0E8] font-medium">Mitigation:</span>{' '}
                    {risk.mitigation}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#9A958B]">No material risks flagged.</p>
          )}
        </div>
      </section>
    </div>
  );
}
