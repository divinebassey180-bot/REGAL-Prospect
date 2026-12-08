import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AnalysisResponse,
  ResearchInput,
  StructuredProspectInput,
} from '../types/intelligence';
import { validateResearchInput } from '../utils/scoring';

interface ResearchWorkspaceProps {
  input: ResearchInput;
  isDemoData: boolean;
  isAnalyzing: boolean;
  errorMessage: string | null;
  retryAfterSeconds: number | null;
  clarificationState: AnalysisResponse | null;
  onChangeInput: (next: ResearchInput, isDemo: boolean) => void;
  onLoadDemo: () => void;
  onReset: () => void;
  onAnalyze: (overrideInput?: ResearchInput) => Promise<void>;
}

function createEmptyProspect(): StructuredProspectInput {
  return {
    id: `prospect-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    industry: '',
    location: '',
    contactInfo: '',
    notes: '',
  };
}

export function ResearchWorkspace({
  input,
  isDemoData,
  isAnalyzing,
  errorMessage,
  retryAfterSeconds,
  clarificationState,
  onChangeInput,
  onLoadDemo,
  onReset,
  onAnalyze,
}: ResearchWorkspaceProps) {
  const [validationErrors, setValidationErrors] = useState<
    ReturnType<typeof validateResearchInput>['errors']
  >({});
  const [countdown, setCountdown] = useState<number | null>(retryAfterSeconds);

  useEffect(() => {
    setCountdown(retryAfterSeconds);
  }, [retryAfterSeconds]);

  useEffect(() => {
    if (countdown === null || countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const updateField = <K extends keyof ResearchInput>(key: K, value: ResearchInput[K]) => {
    setValidationErrors((prev) => ({ ...prev, [key]: undefined, prospects: undefined }));
    onChangeInput({ ...input, [key]: value }, false);
  };

  const updateProspectRow = (
    id: string,
    field: keyof StructuredProspectInput,
    value: string
  ) => {
    setValidationErrors((prev) => ({ ...prev, prospects: undefined }));
    const nextRows = input.structuredProspects.map((row) =>
      row.id === id ? { ...row, [field]: value } : row
    );
    onChangeInput({ ...input, structuredProspects: nextRows }, false);
  };

  const addProspectRow = () => {
    onChangeInput(
      {
        ...input,
        structuredProspects: [...input.structuredProspects, createEmptyProspect()],
      },
      false
    );
  };

  const removeProspectRow = (id: string) => {
    const remaining = input.structuredProspects.filter((row) => row.id !== id);
    onChangeInput(
      {
        ...input,
        structuredProspects: remaining.length > 0 ? remaining : [createEmptyProspect()],
      },
      false
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateResearchInput(input);
    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }
    setValidationErrors({});
    await onAnalyze();
  };

  const handleClarificationSubmit = async () => {
    const check = validateResearchInput(input);
    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }
    setValidationErrors({});
    await onAnalyze(input);
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F0E8]">
            New Research Workspace
          </h1>
          <p className="text-sm text-[#9A958B] mt-1">
            Supply your commercial objective and prospect details. All scoring and insights are grounded strictly in the evidence you provide.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setValidationErrors({});
              onLoadDemo();
            }}
            disabled={isAnalyzing}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#C6A86B]/40 hover:border-[#C6A86B] text-xs sm:text-sm font-medium text-[#C6A86B] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Load Demonstration Data</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setValidationErrors({});
              onReset();
            }}
            disabled={isAnalyzing}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[rgba(244,240,232,0.3)] text-xs sm:text-sm font-medium text-[#9A958B] hover:text-[#F4F0E8] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Explicit Demonstration Data Banner */}
      {isDemoData && (
        <div
          role="status"
          className="rounded-xl bg-[#181510] border border-[#C6A86B]/35 px-4 py-3 flex items-start gap-3"
        >
          <Sparkles className="w-4 h-4 text-[#C6A86B] mt-0.5 shrink-0" />
          <div className="text-xs sm:text-sm text-[#F4F0E8]">
            <span className="font-semibold text-[#C6A86B]">Demonstration Data Loaded:</span>{' '}
            These sample hospitality and logistics prospects are illustrative records for testing the analysis, 100-point rubric, and outreach engine. Replace or edit any field for your real brief.
          </div>
        </div>
      )}

      {/* Clarification Prompt Banner if Agent Needs Essential Info */}
      {clarificationState && clarificationState.status === 'clarification_needed' && (
        <div
          role="region"
          aria-label="Clarification requested"
          className="rounded-xl bg-[#191610] border border-[#D49B3B]/45 p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#D49B3B] mt-0.5 shrink-0" />
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#F4F0E8]">
                Clarification Needed Before Finalizing Analysis
              </h2>
              <p className="text-xs sm:text-sm text-[#9A958B]">
                {clarificationState.objectiveInterpretation}
              </p>
            </div>
          </div>

          {clarificationState.clarificationQuestions.length > 0 && (
            <ul className="space-y-1.5 pl-8 list-disc text-sm text-[#F4F0E8]">
              {clarificationState.clarificationQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            <label
              htmlFor="clarifying-answers"
              className="block text-xs font-medium text-[#F4F0E8]"
            >
              Provide Clarifying Details
            </label>
            <textarea
              id="clarifying-answers"
              rows={3}
              value={input.clarifyingAnswers ?? ''}
              onChange={(e) => updateField('clarifyingAnswers', e.target.value)}
              placeholder="Answer the questions above or supply missing context (target product, decision-maker criteria, deal size, etc.)..."
              className="w-full rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.16)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2.5 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClarificationSubmit}
              disabled={isAnalyzing}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap disabled:opacity-50"
            >
              Re-run with Clarifications
            </button>
          </div>
        </div>
      )}

      {/* Error / Rate Limit Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-[#1A1012] border border-[#D95B5B]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#D95B5B] mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F4F0E8]">{errorMessage}</p>
              {countdown !== null && countdown > 0 && (
                <p className="text-xs text-[#9A958B] font-mono-data">
                  Suggested wait before retry: {countdown}s
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAnalyze()}
            disabled={isAnalyzing}
            className="min-h-[40px] px-4 py-1.5 rounded-lg border border-[#D95B5B]/50 hover:bg-[#D95B5B]/15 text-xs font-medium text-[#F4F0E8] transition-colors whitespace-nowrap shrink-0"
          >
            Retry Analysis
          </button>
        </div>
      )}

      {/* Research Brief Form */}
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Business Context Section */}
        <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#F4F0E8]">
            1. Business Objective &amp; Market Scope
          </h2>

          <div className="space-y-2">
            <label
              htmlFor="business-objective"
              className="block text-xs font-medium text-[#F4F0E8]"
            >
              Business Objective <span className="text-[#C6A86B]">*</span>
            </label>
            <textarea
              id="business-objective"
              rows={3}
              value={input.businessObjective}
              onChange={(e) => updateField('businessObjective', e.target.value)}
              placeholder="Describe what you want to achieve (e.g., identify mid-market enterprise partners for a B2B fleet telemetry pilot, evaluate acquisition targets, or prioritize commercial distributors)..."
              className="w-full rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2.5 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
            />
            {validationErrors.businessObjective && (
              <p className="text-xs text-[#D95B5B]" role="alert">
                {validationErrors.businessObjective}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label
                htmlFor="target-industry"
                className="block text-xs font-medium text-[#F4F0E8]"
              >
                Target Industry <span className="text-[#C6A86B]">*</span>
              </label>
              <input
                id="target-industry"
                type="text"
                value={input.targetIndustry}
                onChange={(e) => updateField('targetIndustry', e.target.value)}
                placeholder="e.g., Cold-chain Logistics, Hospitality, FinTech"
                className="w-full min-h-[44px] rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
              />
              {validationErrors.targetIndustry && (
                <p className="text-xs text-[#D95B5B]" role="alert">
                  {validationErrors.targetIndustry}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="geographical-market"
                className="block text-xs font-medium text-[#F4F0E8]"
              >
                Geographical Market <span className="text-[#C6A86B]">*</span>
              </label>
              <input
                id="geographical-market"
                type="text"
                value={input.geographicalMarket}
                onChange={(e) => updateField('geographicalMarket', e.target.value)}
                placeholder="e.g., Lagos & Abuja, UK & Ireland, DACH Region"
                className="w-full min-h-[44px] rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
              />
              {validationErrors.geographicalMarket && (
                <p className="text-xs text-[#D95B5B]" role="alert">
                  {validationErrors.geographicalMarket}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Structured Prospect Input Section */}
        <section className="rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F4F0E8]">
                2. Supplied Prospect Information
              </h2>
              <p className="text-xs text-[#9A958B] mt-0.5">
                Add one or more businesses below, or paste raw prospect dossiers in the notes field.
              </p>
            </div>
            <button
              type="button"
              onClick={addProspectRow}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18181F] hover:bg-[#22222B] border border-[rgba(244,240,232,0.14)] text-xs font-medium text-[#F4F0E8] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#C6A86B]" />
              <span>Add Prospect Row</span>
            </button>
          </div>

          <div className="space-y-4">
            {input.structuredProspects.map((prospect, idx) => (
              <div
                key={prospect.id}
                className="rounded-lg bg-[#0D0D12] border border-[rgba(244,240,232,0.08)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#C6A86B] font-mono-data">
                    Prospect {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeProspectRow(prospect.id)}
                    aria-label={`Remove Prospect ${idx + 1}`}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#9A958B] hover:text-[#D95B5B] hover:bg-[#18181F] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`p-name-${prospect.id}`}
                      className="block text-[11px] text-[#9A958B]"
                    >
                      Business Name
                    </label>
                    <input
                      id={`p-name-${prospect.id}`}
                      type="text"
                      value={prospect.name}
                      onChange={(e) => updateProspectRow(prospect.id, 'name', e.target.value)}
                      placeholder="Company name"
                      className="w-full min-h-[44px] rounded-md bg-[#0A0A0D] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`p-ind-${prospect.id}`}
                      className="block text-[11px] text-[#9A958B]"
                    >
                      Industry / Segment
                    </label>
                    <input
                      id={`p-ind-${prospect.id}`}
                      type="text"
                      value={prospect.industry}
                      onChange={(e) =>
                        updateProspectRow(prospect.id, 'industry', e.target.value)
                      }
                      placeholder="Sub-industry"
                      className="w-full min-h-[44px] rounded-md bg-[#0A0A0D] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`p-loc-${prospect.id}`}
                      className="block text-[11px] text-[#9A958B]"
                    >
                      Location
                    </label>
                    <input
                      id={`p-loc-${prospect.id}`}
                      type="text"
                      value={prospect.location}
                      onChange={(e) =>
                        updateProspectRow(prospect.id, 'location', e.target.value)
                      }
                      placeholder="City / Region"
                      className="w-full min-h-[44px] rounded-md bg-[#0A0A0D] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`p-contact-${prospect.id}`}
                      className="block text-[11px] text-[#9A958B]"
                    >
                      Contact Info (if known)
                    </label>
                    <input
                      id={`p-contact-${prospect.id}`}
                      type="text"
                      value={prospect.contactInfo}
                      onChange={(e) =>
                        updateProspectRow(prospect.id, 'contactInfo', e.target.value)
                      }
                      placeholder="Name, role, or email"
                      className="w-full min-h-[44px] rounded-md bg-[#0A0A0D] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`p-notes-${prospect.id}`}
                    className="block text-[11px] text-[#9A958B]"
                  >
                    Known Evidence, Operational Needs &amp; Background Notes
                  </label>
                  <textarea
                    id={`p-notes-${prospect.id}`}
                    rows={2}
                    value={prospect.notes}
                    onChange={(e) => updateProspectRow(prospect.id, 'notes', e.target.value)}
                    placeholder="Paste meeting notes, pain points, scale indicators, or partnership context..."
                    className="w-full rounded-md bg-[#0A0A0D] border border-[rgba(244,240,232,0.12)] focus:border-[#C6A86B] focus:outline-none px-3 py-2 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/50"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2">
            <label
              htmlFor="additional-prospect-notes"
              className="block text-xs font-medium text-[#F4F0E8]"
            >
              Additional Unstructured Prospect Notes / Brief Context
            </label>
            <textarea
              id="additional-prospect-notes"
              rows={3}
              value={input.prospectsText}
              onChange={(e) => updateField('prospectsText', e.target.value)}
              placeholder="Paste any extra prospect lists, call summaries, or strategic constraints here..."
              className="w-full rounded-lg bg-[#0A0A0D] border border-[rgba(244,240,232,0.14)] focus:border-[#C6A86B] focus:outline-none px-3.5 py-2.5 text-sm text-[#F4F0E8] placeholder:text-[#9A958B]/60"
            />
            {validationErrors.prospects && (
              <p className="text-xs text-[#D95B5B]" role="alert">
                {validationErrors.prospects}
              </p>
            )}
          </div>
        </section>

        {/* Submit Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-[#121217] border border-[rgba(244,240,232,0.08)] p-5">
          <div className="text-xs text-[#9A958B] space-y-0.5">
            <p className="font-medium text-[#F4F0E8]">
              {isAnalyzing
                ? 'Active Reasoning: Interpreting objective · Auditing evidence · Scoring 0–100'
                : '100-Point Scoring Rubric'}
            </p>
            <p>
              Industry (30) · Need (25) · Partnership Fit (20) · Evidence Quality (15) · Contact Access (10)
            </p>
          </div>

          <button
            type="submit"
            disabled={isAnalyzing}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Analyzing Supplied Evidence...</span>
              </>
            ) : (
              <span>Run Intelligence Analysis</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
