import { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import type { AppView, ResearchSession } from '../types/intelligence';
import { formatReportMarkdown, sortProspects } from '../utils/scoring';

interface ReportViewProps {
  session: ResearchSession | null;
  onNavigate: (view: AppView) => void;
}

export function ReportView({ session, onNavigate }: ReportViewProps) {
  const [copiedMd, setCopiedMd] = useState(false);

  if (!session) {
    return (
      <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#F4F0E8]">
          No Report Selected
        </h1>
        <p className="text-sm text-[#9A958B] max-w-md mx-auto">
          Complete a research analysis or select a saved session from History to generate an exportable executive report.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('research')}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors"
        >
          New Research Brief
        </button>
      </div>
    );
  }

  const { result, input } = session;
  const ranked = sortProspects(result.prospects, 'totalScore', 'desc');
  const markdown = formatReportMarkdown(session);
  const slug = session.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);

  const handleCopyMarkdown = async () => {
    await navigator.clipboard.writeText(markdown);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'regal-intelligence'}-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(session, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'regal-intelligence'}-brief.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Export Toolbar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F0E8]">
            Executive Intelligence Report
          </h1>
          <p className="text-xs text-[#9A958B] mt-1">
            Structured brief ready for stakeholder review, Markdown export, JSON archive, or PDF print.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
          >
            {copiedMd ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#3FA67A]" />
                <span>Copied Markdown</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .md</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .json</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] text-xs font-semibold whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Report Document Body */}
      <article className="print-only-clean rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.09)] p-6 sm:p-8 space-y-8">
        {/* Document Header */}
        <header className="border-b border-[rgba(244,240,232,0.1)] pb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A958B]">
            <span className="font-semibold tracking-[0.1em] text-[#C6A86B]">
              REGAL INTELLIGENCE
            </span>
            <span aria-hidden="true">·</span>
            <span>{new Date(result.analyzedAt).toLocaleString()}</span>
            {session.isDemoData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C6A86B]">Demonstration Data</span>
              </>
            )}
          </div>
          <h2 className="font-display text-3xl font-semibold text-[#F4F0E8]">
            {session.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#9A958B]">
            Target Industry: {input.targetIndustry} · Market: {input.geographicalMarket}
          </p>
        </header>

        {/* 1. Executive Summary */}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
            01. Executive Summary
          </h3>
          <p className="text-sm sm:text-base text-[#F4F0E8] leading-relaxed">
            {result.executiveReport.executiveSummary}
          </p>
        </section>

        {/* 2. Key Findings */}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
            02. Research Findings
          </h3>
          <ul className="space-y-1.5 list-disc pl-5 text-sm text-[#F4F0E8] leading-relaxed">
            {result.executiveReport.findings.map((finding, idx) => (
              <li key={idx}>{finding}</li>
            ))}
          </ul>
        </section>

        {/* 3. Prospect Rankings */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
            03. Prospect Rankings
          </h3>
          <p className="text-sm text-[#9A958B] leading-relaxed">
            {result.executiveReport.prospectRankingsSummary}
          </p>

          <div className="overflow-x-auto border border-[rgba(244,240,232,0.08)] rounded-lg">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[rgba(244,240,232,0.09)] text-[#9A958B]">
                  <th className="py-2.5 px-3">Rank</th>
                  <th className="py-2.5 px-3">Prospect</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 px-3">Tier</th>
                  <th className="py-2.5 px-3">Key Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(244,240,232,0.07)]">
                {ranked.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-mono-data text-[#C6A86B]">#{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-[#F4F0E8]">
                      {p.businessName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-data font-semibold text-[#F4F0E8]">
                      {p.totalScore}/100
                    </td>
                    <td className="py-2.5 px-3 text-[#9A958B] whitespace-nowrap">
                      {p.priorityTier}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#9A958B]">
                      {p.scoreRationale}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Opportunities & 5. Risks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
              04. Commercial Opportunities
            </h3>
            <p className="text-sm text-[#9A958B] leading-relaxed">
              {result.executiveReport.opportunitiesSummary}
            </p>
            <ul className="space-y-2 pt-1 text-xs sm:text-sm text-[#F4F0E8]">
              {result.opportunities.map((opp) => (
                <li key={opp.id} className="border-t border-[rgba(244,240,232,0.07)] pt-2">
                  <span className="font-medium">{opp.title}</span> ({opp.prospectName} ·{' '}
                  {opp.commercialImpact}): {opp.description}
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
              05. Risks &amp; Mitigations
            </h3>
            <p className="text-sm text-[#9A958B] leading-relaxed">
              {result.executiveReport.risksSummary}
            </p>
            <ul className="space-y-2 pt-1 text-xs sm:text-sm text-[#F4F0E8]">
              {result.risks.map((risk) => (
                <li key={risk.id} className="border-t border-[rgba(244,240,232,0.07)] pt-2">
                  <span className="font-medium">{risk.title}</span> ({risk.severity}):{' '}
                  {risk.mitigation}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* 6. Recommendations & 7. Next Steps */}
        <section className="space-y-4 border-t border-[rgba(244,240,232,0.09)] pt-6">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
              06. Strategic Recommendations
            </h3>
            <ul className="space-y-1.5 list-disc pl-5 text-sm text-[#F4F0E8]">
              {result.executiveReport.recommendations.map((rec, idx) => (
                <li key={idx}>{rec}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-[#C6A86B]">
              07. Recommended Next Steps
            </h3>
            <ol className="space-y-2 text-sm text-[#F4F0E8]">
              {result.executiveReport.nextSteps.map((step) => (
                <li key={step.step} className="flex items-start gap-2.5">
                  <span className="font-mono-data text-xs text-[#C6A86B] mt-1 shrink-0">
                    {String(step.step).padStart(2, '0')}.
                  </span>
                  <div>
                    <p className="font-medium">
                      {step.action}{' '}
                      <span className="text-xs font-normal text-[#9A958B]">
                        · Owner: {step.owner}
                      </span>
                    </p>
                    <p className="text-xs text-[#9A958B]">{step.evidenceReason}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <footer className="border-t border-[rgba(244,240,232,0.08)] pt-4 text-xs text-[#9A958B]">
          {result.limitationsNotice}
        </footer>
      </article>
    </div>
  );
}
