import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  RotateCcw,
} from 'lucide-react';
import type {
  AppView,
  OutreachChannel,
  OutreachDraft,
  OutreachTone,
  ProspectAnalysis,
  ResearchSession,
} from '../types/intelligence';
import { parseApiResponse } from '../utils/apiClient';

interface OutreachWorkspaceProps {
  session: ResearchSession | null;
  selectedProspectId: string | null;
  onSelectProspectId: (id: string) => void;
  onSaveDraft: (draft: OutreachDraft) => void;
  onNavigate: (view: AppView) => void;
}

const CHANNELS: OutreachChannel[] = [
  'Executive Email',
  'Briefing Memo',
  'Direct Intro Message',
];

const TONES: OutreachTone[] = [
  'Consultative',
  'Formal Executive',
  'Partnership Pitch',
];

export function OutreachWorkspace({
  session,
  selectedProspectId,
  onSelectProspectId,
  onSaveDraft,
  onNavigate,
}: OutreachWorkspaceProps) {
  const prospects = session?.result.prospects ?? [];
  const activeProspect: ProspectAnalysis | undefined =
    prospects.find((p) => p.id === selectedProspectId) ?? prospects[0];

  const existingDraft = session?.outreachDrafts.find(
    (d) => d.prospectId === activeProspect?.id
  );

  const [channel, setChannel] = useState<OutreachChannel>(
    existingDraft?.channel ?? 'Executive Email'
  );
  const [tone, setTone] = useState<OutreachTone>(
    existingDraft?.tone ?? 'Consultative'
  );
  const [customFocus, setCustomFocus] = useState('');
  const [draft, setDraft] = useState<OutreachDraft | null>(existingDraft ?? null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!activeProspect) {
      setDraft(null);
      return;
    }
    const found = session?.outreachDrafts.find(
      (d) => d.prospectId === activeProspect.id
    );
    setDraft(found ?? null);
    setErrorMessage(null);
    setCopied(false);
  }, [activeProspect?.id, session?.id]);

  if (!session || prospects.length === 0) {
    return (
      <div className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#F4F0E8]">
          Outreach Studio Unavailable
        </h1>
        <p className="text-sm text-[#9A958B] max-w-md mx-auto">
          Analyze a research brief first so REGAL INTELLIGENCE can ground personalized drafts in verified prospect facts.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('research')}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors"
        >
          Start Research Brief
        </button>
      </div>
    );
  }

  const handleGenerate = async () => {
    if (!activeProspect) return;
    setIsGenerating(true);
    setErrorMessage(null);
    setCopied(false);

    try {
      const res = await fetch('/api/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessObjective: session.input.businessObjective,
          prospect: activeProspect,
          channel,
          tone,
          customFocus,
        }),
      });

      const parsed = await parseApiResponse<OutreachDraft>(res);
      if (!parsed.ok) {
        setErrorMessage(parsed.error);
        return;
      }

      const generated = parsed.data;
      setDraft(generated);
      onSaveDraft(generated);
    } catch {
      setErrorMessage('Network error while generating outreach draft. Please retry.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateDraftField = (field: 'subject' | 'body', value: string) => {
    if (!draft) return;
    const updated: OutreachDraft = { ...draft, [field]: value };
    setDraft(updated);
    onSaveDraft(updated);
  };

  const handleToggleApproval = () => {
    if (!draft) return;
    const updated: OutreachDraft = {
      ...draft,
      approvedForManualSend: !draft.approvedForManualSend,
    };
    setDraft(updated);
    onSaveDraft(updated);
  };

  const handleCopy = async () => {
    if (!draft) return;
    const fullText = `Subject: ${draft.subject}\n\n${draft.body}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!draft) return;
    const content = [
      `REGAL INTELLIGENCE — Outreach Draft`,
      `Prospect: ${draft.prospectName}`,
      `Channel: ${draft.channel} | Tone: ${draft.tone}`,
      `Approval Status: ${draft.approvedForManualSend ? 'Approved for Manual Send' : 'Pending User Review'}`,
      ``,
      `Subject: ${draft.subject}`,
      ``,
      draft.body,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${draft.prospectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-outreach.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F0E8]">
            Outreach Drafting Workspace
          </h1>
          <p className="text-sm text-[#9A958B] mt-1">
            Drafts cite only verified facts supplied in your brief and require explicit human review before any manual outreach.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Configuration Panel */}
        <section className="lg:col-span-5 rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="outreach-prospect-select"
              className="block text-xs font-medium text-[#F4F0E8]"
            >
              Target Prospect
            </label>
            <select
              id="outreach-prospect-select"
              value={activeProspect?.id ?? ''}
              onChange={(e) => onSelectProspectId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8]"
            >
              {prospects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.businessName} ({p.totalScore}/100)
                </option>
              ))}
            </select>
          </div>

          {activeProspect && (
            <div className="rounded-lg bg-[#0D0D12] border border-[rgba(244,240,232,0.08)] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#F4F0E8]">
                  Supplied Contact Info
                </span>
                <span className="font-mono-data text-[#C6A86B]">
                  {activeProspect.scoreBreakdown.contactAccessibility.score}/10
                </span>
              </div>
              <p className="text-[#9A958B]">{activeProspect.contactInfoSupplied}</p>
              {activeProspect.missingInformation.length > 0 && (
                <p className="text-[#D49B3B]">
                  Missing: {activeProspect.missingInformation.slice(0, 2).join('; ')}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#F4F0E8]">
              Communication Format
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              {CHANNELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setChannel(item)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
                    channel === item
                      ? 'bg-[#18181F] border-[#C6A86B]/60 text-[#C6A86B]'
                      : 'bg-[#0A0A0D] border-[rgba(244,240,232,0.1)] text-[#9A958B] hover:text-[#F4F0E8]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#F4F0E8]">Tone</span>
            <div className="flex flex-wrap gap-2">
              {TONES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTone(item)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    tone === item
                      ? 'bg-[#18181F] border-[#C6A86B]/60 text-[#C6A86B]'
                      : 'bg-[#0A0A0D] border-[rgba(244,240,232,0.1)] text-[#9A958B] hover:text-[#F4F0E8]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="outreach-custom-focus"
              className="block text-xs font-medium text-[#F4F0E8]"
            >
              Optional Angle / Specific Value Proposition
            </label>
            <textarea
              id="outreach-custom-focus"
              rows={2}
              value={customFocus}
              onChange={(e) => setCustomFocus(e.target.value)}
              placeholder="e.g., Propose a 90-day metered pilot or reference Q1 energy targets..."
              className="w-full rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Drafting Grounded Message...</span>
              </>
            ) : (
              <>
                <Mail className="w-4 h-4" />
                <span>{draft ? 'Regenerate Outreach Draft' : 'Generate Outreach Draft'}</span>
              </>
            )}
          </button>
        </section>

        {/* Draft Preview & Approval Panel */}
        <section className="lg:col-span-7 rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg bg-[#1A1012] border border-[#D95B5B]/45 p-3.5 flex items-start gap-2.5 text-xs text-[#F4F0E8]"
            >
              <AlertCircle className="w-4 h-4 text-[#D95B5B] mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {draft ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(244,240,232,0.08)] pb-4">
                <div>
                  <p className="text-xs text-[#9A958B]">
                    {draft.channel} · {draft.tone}
                  </p>
                  <h2 className="text-base font-semibold text-[#F4F0E8]">
                    Draft for {draft.prospectName}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3FA67A]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(null)}
                    aria-label="Clear draft view"
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[rgba(244,240,232,0.14)] text-[#9A958B] hover:text-[#F4F0E8]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {draft.missingContactFlags.length > 0 && (
                <div className="rounded-lg bg-[#181510] border border-[#D49B3B]/40 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D49B3B]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Missing Contact Information Flagged</span>
                  </div>
                  <ul className="text-xs text-[#F4F0E8] list-disc pl-5 space-y-0.5">
                    {draft.missingContactFlags.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="draft-subject"
                  className="block text-xs font-medium text-[#9A958B]"
                >
                  Subject / Headline
                </label>
                <input
                  id="draft-subject"
                  type="text"
                  value={draft.subject}
                  onChange={(e) => handleUpdateDraftField('subject', e.target.value)}
                  className="w-full min-h-[44px] rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2 text-sm text-[#F4F0E8]"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="draft-body"
                  className="block text-xs font-medium text-[#9A958B]"
                >
                  Message Body (Editable)
                </label>
                <textarea
                  id="draft-body"
                  rows={10}
                  value={draft.body}
                  onChange={(e) => handleUpdateDraftField('body', e.target.value)}
                  className="w-full rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-3 text-sm text-[#F4F0E8] leading-relaxed"
                />
              </div>

              {draft.verifiedFactsUsed.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[rgba(244,240,232,0.08)]">
                  <p className="text-xs font-medium text-[#3FA67A]">
                    Verified Facts Grounding This Draft
                  </p>
                  <ul className="text-xs text-[#9A958B] list-disc pl-5 space-y-1">
                    {draft.verifiedFactsUsed.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-lg bg-[#0D0D12] border border-[rgba(244,240,232,0.09)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.approvedForManualSend}
                    onChange={handleToggleApproval}
                    className="mt-1 h-4 w-4 accent-[#C6A86B]"
                  />
                  <span className="text-xs text-[#F4F0E8] leading-relaxed">
                    <span className="font-semibold">Human Approval Gate:</span>{' '}
                    {draft.approvalNote}
                  </span>
                </label>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    draft.approvedForManualSend ? 'text-[#3FA67A]' : 'text-[#9A958B]'
                  }`}
                >
                  {draft.approvedForManualSend ? 'Approved for Copy/Send' : 'Awaiting Review'}
                </span>
              </div>
            </>
          ) : (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center space-y-3 p-4">
              <Mail className="w-8 h-8 text-[#C6A86B]/70" />
              <h2 className="font-display text-xl font-semibold text-[#F4F0E8]">
                Ready to Draft Personalized Outreach
              </h2>
              <p className="text-xs sm:text-sm text-[#9A958B] max-w-md">
                Select a prospect, format, and tone on the left, then generate a draft anchored strictly in verified brief evidence.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
