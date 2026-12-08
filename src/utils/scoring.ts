import type {
  PriorityTier,
  ProspectAnalysis,
  ResearchInput,
  ResearchSession,
  ScoreBreakdown,
  ScoreCriterion,
} from '../types/intelligence';

export const SCORE_LIMITS = {
  industryRelevance: 30,
  potentialNeed: 25,
  partnershipSuitability: 20,
  evidenceQuality: 15,
  contactAccessibility: 10,
  total: 100,
} as const;

export function clampScore(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function normalizeCriterion(
  criterion: Partial<ScoreCriterion> | undefined,
  max: number,
  fallbackExplanation: string
): ScoreCriterion {
  return {
    score: clampScore(Number(criterion?.score ?? 0), max),
    max,
    explanation:
      typeof criterion?.explanation === 'string' && criterion.explanation.trim().length > 0
        ? criterion.explanation.trim()
        : fallbackExplanation,
    missingDataNote:
      typeof criterion?.missingDataNote === 'string' && criterion.missingDataNote.trim().length > 0
        ? criterion.missingDataNote.trim()
        : undefined,
  };
}

export function normalizeScoreBreakdown(raw: Partial<ScoreBreakdown> | undefined): ScoreBreakdown {
  return {
    industryRelevance: normalizeCriterion(
      raw?.industryRelevance,
      SCORE_LIMITS.industryRelevance,
      'Evaluated strictly against supplied industry alignment.'
    ),
    potentialNeed: normalizeCriterion(
      raw?.potentialNeed,
      SCORE_LIMITS.potentialNeed,
      'Evaluated against explicit pain points or operational gaps supplied.'
    ),
    partnershipSuitability: normalizeCriterion(
      raw?.partnershipSuitability,
      SCORE_LIMITS.partnershipSuitability,
      'Evaluated based on collaborative fit with the stated objective.'
    ),
    evidenceQuality: normalizeCriterion(
      raw?.evidenceQuality,
      SCORE_LIMITS.evidenceQuality,
      'Reflects specificity and verifiability of supplied prospect details.'
    ),
    contactAccessibility: normalizeCriterion(
      raw?.contactAccessibility,
      SCORE_LIMITS.contactAccessibility,
      'Reflects whether actionable contact pathways were provided.'
    ),
  };
}

export function computeTotalScore(breakdown: ScoreBreakdown): number {
  const sum =
    breakdown.industryRelevance.score +
    breakdown.potentialNeed.score +
    breakdown.partnershipSuitability.score +
    breakdown.evidenceQuality.score +
    breakdown.contactAccessibility.score;

  return Math.max(0, Math.min(SCORE_LIMITS.total, sum));
}

export function getPriorityTier(totalScore: number): PriorityTier {
  if (totalScore >= 75) return 'High Priority';
  if (totalScore >= 50) return 'Qualified';
  return 'Exploratory';
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    businessObjective?: string;
    targetIndustry?: string;
    geographicalMarket?: string;
    prospects?: string;
  };
}

export function hasSuppliedProspects(input: ResearchInput): boolean {
  const hasFreeform = input.prospectsText.trim().length > 0;
  const hasStructured = input.structuredProspects.some(
    (p) => p.name.trim().length > 0 || p.notes.trim().length > 0 || p.industry.trim().length > 0
  );
  return hasFreeform || hasStructured;
}

export function validateResearchInput(input: ResearchInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (input.businessObjective.trim().length < 10) {
    errors.businessObjective =
      'Enter a clear business objective (at least 10 characters) so the agent can interpret your goal.';
  }

  if (input.targetIndustry.trim().length < 2) {
    errors.targetIndustry = 'Specify the target industry.';
  }

  if (input.geographicalMarket.trim().length < 2) {
    errors.geographicalMarket = 'Specify the geographical market.';
  }

  if (!hasSuppliedProspects(input)) {
    errors.prospects =
      'Supply at least one prospect (via structured rows or prospect notes). Version 1 analyzes only user-provided information.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export type ProspectSortField = 'totalScore' | 'industryRelevance' | 'potentialNeed' | 'businessName';

export function sortProspects(
  prospects: ProspectAnalysis[],
  field: ProspectSortField,
  direction: 'asc' | 'desc' = 'desc'
): ProspectAnalysis[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...prospects].sort((a, b) => {
    if (field === 'businessName') {
      return a.businessName.localeCompare(b.businessName) * factor;
    }
    if (field === 'industryRelevance') {
      return (a.scoreBreakdown.industryRelevance.score - b.scoreBreakdown.industryRelevance.score) * factor;
    }
    if (field === 'potentialNeed') {
      return (a.scoreBreakdown.potentialNeed.score - b.scoreBreakdown.potentialNeed.score) * factor;
    }
    return (a.totalScore - b.totalScore) * factor;
  });
}

export function formatReportMarkdown(session: ResearchSession): string {
  const { input, result } = session;
  const ranked = sortProspects(result.prospects, 'totalScore', 'desc');
  const lines: string[] = [];

  lines.push(`# REGAL INTELLIGENCE — Business Intelligence Report`);
  lines.push(`**Brief Title:** ${session.title}`);
  if (session.isDemoData) {
    lines.push(`**Dataset Notice:** Demonstration Data (user-supplied sample scenario)`);
  }
  lines.push(`**Analyzed:** ${new Date(result.analyzedAt).toLocaleString()}`);
  lines.push(`**Target Industry:** ${input.targetIndustry} | **Market:** ${input.geographicalMarket}`);
  lines.push(`**Business Objective:** ${input.businessObjective}`);
  lines.push('');
  lines.push(`## 1. Executive Summary`);
  lines.push(result.executiveReport.executiveSummary);
  lines.push('');
  lines.push(`## 2. Objective Interpretation & Subtasks`);
  lines.push(result.objectiveInterpretation);
  result.subtasks.forEach((task, idx) => {
    lines.push(`${idx + 1}. ${task}`);
  });
  lines.push('');
  lines.push(`## 3. Research Findings`);
  result.executiveReport.findings.forEach((finding) => {
    lines.push(`- ${finding}`);
  });
  lines.push('');
  lines.push(`## 4. Prospect Rankings (0–100 Scale)`);
  lines.push(result.executiveReport.prospectRankingsSummary);
  lines.push('');
  lines.push(`| Rank | Prospect | Total | Industry (30) | Need (25) | Partnership (20) | Evidence (15) | Contact (10) | Tier |`);
  lines.push(`| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |`);
  ranked.forEach((p, idx) => {
    const s = p.scoreBreakdown;
    lines.push(
      `| ${idx + 1} | ${p.businessName} | ${p.totalScore}/100 | ${s.industryRelevance.score}/30 | ${s.potentialNeed.score}/25 | ${s.partnershipSuitability.score}/20 | ${s.evidenceQuality.score}/15 | ${s.contactAccessibility.score}/10 | ${p.priorityTier} |`
    );
  });
  lines.push('');

  ranked.forEach((p) => {
    lines.push(`### ${p.businessName} (${p.totalScore}/100 — ${p.priorityTier})`);
    lines.push(`- **Industry:** ${p.industry || 'Not specified'} | **Location:** ${p.location || 'Not specified'}`);
    lines.push(`- **Contact Supplied:** ${p.contactInfoSupplied || 'None supplied'}`);
    lines.push(`- **Relevance:** ${p.potentialRelevance}`);
    lines.push(`- **Score Rationale:** ${p.scoreRationale}`);
    if (p.verifiedFacts.length > 0) {
      lines.push(`- **Verified Facts (User-Supplied):** ${p.verifiedFacts.join('; ')}`);
    }
    if (p.assumptions.length > 0) {
      lines.push(`- **Working Assumptions (Flagged):** ${p.assumptions.join('; ')}`);
    }
    if (p.missingInformation.length > 0) {
      lines.push(`- **Missing Information:** ${p.missingInformation.join('; ')}`);
    }
    lines.push('');
  });

  lines.push(`## 5. Commercial Opportunities`);
  lines.push(result.executiveReport.opportunitiesSummary);
  result.opportunities.forEach((opp) => {
    lines.push(`- **${opp.title}** (${opp.prospectName} · ${opp.commercialImpact} Impact): ${opp.description} — *Next Action:* ${opp.recommendedAction}`);
  });
  lines.push('');
  lines.push(`## 6. Risk Assessment`);
  lines.push(result.executiveReport.risksSummary);
  result.risks.forEach((risk) => {
    lines.push(`- **${risk.title}** (${risk.severity} Severity): ${risk.description} — *Mitigation:* ${risk.mitigation}`);
  });
  lines.push('');
  lines.push(`## 7. Strategic Recommendations & Next Steps`);
  result.executiveReport.recommendations.forEach((rec) => {
    lines.push(`- ${rec}`);
  });
  lines.push('');
  result.executiveReport.nextSteps.forEach((step) => {
    lines.push(`${step.step}. **${step.action}** (*Owner:* ${step.owner}) — ${step.evidenceReason}`);
  });
  lines.push('');
  lines.push(`---`);
  lines.push(`*Scope Note: ${result.limitationsNotice}*`);

  return lines.join('\n');
}
