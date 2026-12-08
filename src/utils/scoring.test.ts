import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCORE_LIMITS,
  clampScore,
  computeTotalScore,
  formatReportMarkdown,
  getPriorityTier,
  normalizeScoreBreakdown,
  sortProspects,
  validateResearchInput,
} from './scoring';
import type { ProspectAnalysis, ResearchInput, ResearchSession } from '../types/intelligence';

test('SCORE_LIMITS sum strictly to 100', () => {
  const sum =
    SCORE_LIMITS.industryRelevance +
    SCORE_LIMITS.potentialNeed +
    SCORE_LIMITS.partnershipSuitability +
    SCORE_LIMITS.evidenceQuality +
    SCORE_LIMITS.contactAccessibility;
  assert.equal(sum, 100);
  assert.equal(SCORE_LIMITS.total, 100);
});

test('clampScore and normalizeScoreBreakdown enforce rubric bounds', () => {
  assert.equal(clampScore(45, 30), 30);
  assert.equal(clampScore(-5, 25), 0);
  assert.equal(clampScore(NaN, 10), 0);

  const normalized = normalizeScoreBreakdown({
    industryRelevance: { score: 99, max: 30, explanation: 'High match' },
    potentialNeed: { score: 22.6, max: 25, explanation: 'Clear gap' },
    partnershipSuitability: { score: -4, max: 20, explanation: 'Unknown' },
    evidenceQuality: { score: 12, max: 15, explanation: 'Good notes' },
    contactAccessibility: { score: 0, max: 10, explanation: 'Missing contact info' },
  });

  assert.equal(normalized.industryRelevance.score, 30);
  assert.equal(normalized.potentialNeed.score, 23);
  assert.equal(normalized.partnershipSuitability.score, 0);
  assert.equal(normalized.evidenceQuality.score, 12);
  assert.equal(normalized.contactAccessibility.score, 0);
  assert.equal(computeTotalScore(normalized), 65);
});

test('getPriorityTier classifies scores accurately', () => {
  assert.equal(getPriorityTier(88), 'High Priority');
  assert.equal(getPriorityTier(75), 'High Priority');
  assert.equal(getPriorityTier(74), 'Qualified');
  assert.equal(getPriorityTier(50), 'Qualified');
  assert.equal(getPriorityTier(49), 'Exploratory');
});

test('validateResearchInput blocks empty submissions and accepts valid input', () => {
  const emptyInput: ResearchInput = {
    businessObjective: '   ',
    targetIndustry: '',
    geographicalMarket: '',
    prospectsText: '',
    structuredProspects: [],
  };
  const emptyValidation = validateResearchInput(emptyInput);
  assert.equal(emptyValidation.valid, false);
  assert.ok(emptyValidation.errors.businessObjective);
  assert.ok(emptyValidation.errors.targetIndustry);
  assert.ok(emptyValidation.errors.geographicalMarket);
  assert.ok(emptyValidation.errors.prospects);

  const validInput: ResearchInput = {
    businessObjective: 'Identify regional logistics partners for cold-chain expansion',
    targetIndustry: 'Cold-chain logistics',
    geographicalMarket: 'West Africa',
    prospectsText: '',
    structuredProspects: [
      {
        id: 'p1',
        name: 'Meridian Freight Ltd',
        industry: 'Logistics',
        location: 'Lagos',
        contactInfo: '',
        notes: 'Operates 18 refrigerated trucks; seeking software telemetry.',
      },
    ],
  };
  const validResult = validateResearchInput(validInput);
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, {});
});

test('sortProspects orders by totalScore and businessName cleanly', () => {
  const makeProspect = (id: string, name: string, score: number): ProspectAnalysis => ({
    id,
    businessName: name,
    industry: 'Tech',
    location: 'London',
    contactInfoSupplied: 'None',
    potentialRelevance: 'High',
    partnershipOpportunities: [],
    potentialNeeds: [],
    verifiedFacts: [],
    assumptions: [],
    missingInformation: [],
    evidenceMapping: [],
    scoreBreakdown: normalizeScoreBreakdown({
      industryRelevance: { score: Math.min(30, score), max: 30, explanation: 'Match' },
    }),
    totalScore: score,
    scoreRationale: 'Test',
    priorityTier: getPriorityTier(score),
  });

  const list = [makeProspect('1', 'Beta Corp', 62), makeProspect('2', 'Alpha Corp', 84)];
  const byScoreDesc = sortProspects(list, 'totalScore', 'desc');
  assert.equal(byScoreDesc[0].businessName, 'Alpha Corp');

  const byNameAsc = sortProspects(list, 'businessName', 'asc');
  assert.equal(byNameAsc[0].businessName, 'Alpha Corp');
});

test('formatReportMarkdown includes all required executive report sections', () => {
  const breakdown = normalizeScoreBreakdown({
    industryRelevance: { score: 26, max: 30, explanation: 'Strong fit' },
    potentialNeed: { score: 20, max: 25, explanation: 'Explicit gap' },
    partnershipSuitability: { score: 16, max: 20, explanation: 'Good fit' },
    evidenceQuality: { score: 11, max: 15, explanation: 'Supplied notes' },
    contactAccessibility: { score: 5, max: 10, explanation: 'Partial contact' },
  });
  const total = computeTotalScore(breakdown);

  const session: ResearchSession = {
    id: 's1',
    title: 'Logistics Expansion Brief',
    createdAt: '2026-12-08T10:00:00.000Z',
    updatedAt: '2026-12-08T10:00:00.000Z',
    isDemoData: true,
    input: {
      businessObjective: 'Expand B2B cold-chain partnerships',
      targetIndustry: 'Logistics',
      geographicalMarket: 'Lagos',
      prospectsText: 'Demo notes',
      structuredProspects: [],
    },
    result: {
      status: 'complete',
      objectiveInterpretation: 'Evaluate supplied distributors',
      subtasks: ['Assess fit', 'Score prospects'],
      clarificationQuestions: [],
      missingEssentialContext: [],
      prospects: [
        {
          id: 'p1',
          businessName: 'Northstar Cold',
          industry: 'Logistics',
          location: 'Lagos',
          contactInfoSupplied: 'None supplied',
          potentialRelevance: 'Direct fleet alignment',
          partnershipOpportunities: ['Pilot distribution'],
          potentialNeeds: ['Route visibility'],
          verifiedFacts: ['Operates cold hubs'],
          assumptions: ['May need API integration'],
          missingInformation: ['Direct procurement email'],
          evidenceMapping: [],
          scoreBreakdown: breakdown,
          totalScore: total,
          scoreRationale: 'Strong operational fit with missing contact data.',
          priorityTier: getPriorityTier(total),
        },
      ],
      opportunities: [
        {
          id: 'o1',
          title: 'Regional Pilot',
          prospectName: 'Northstar Cold',
          description: 'Launch 90-day pilot',
          commercialImpact: 'High',
          evidenceBasis: 'Cold hubs confirmed in supplied notes',
          recommendedAction: 'Request intro via listed office',
        },
      ],
      risks: [
        {
          id: 'r1',
          title: 'Missing Contact Channel',
          severity: 'Medium',
          description: 'No direct email supplied',
          mitigation: 'Obtain verified contact before outreach',
        },
      ],
      executiveReport: {
        executiveSummary: 'High potential in Northstar Cold.',
        findings: ['Strong cold-chain alignment'],
        prospectRankingsSummary: 'Northstar Cold leads at 78/100.',
        opportunitiesSummary: 'Regional pilot recommended.',
        risksSummary: 'Contact gaps require verification.',
        recommendations: ['Prioritize Northstar Cold'],
        nextSteps: [
          {
            step: 1,
            action: 'Verify procurement contact',
            owner: 'Commercial Lead',
            evidenceReason: 'Contact info missing from initial brief',
          },
        ],
      },
      analyzedAt: '2026-12-08T10:00:00.000Z',
      limitationsNotice: 'Analyzed strictly from user-provided data.',
    },
    outreachDrafts: [],
  };

  const md = formatReportMarkdown(session);
  assert.ok(md.includes('## 1. Executive Summary'));
  assert.ok(md.includes('## 3. Research Findings'));
  assert.ok(md.includes('## 4. Prospect Rankings'));
  assert.ok(md.includes('## 5. Commercial Opportunities'));
  assert.ok(md.includes('## 6. Risk Assessment'));
  assert.ok(md.includes('## 7. Strategic Recommendations & Next Steps'));
  assert.ok(md.includes('Demonstration Data'));
  assert.ok(md.includes('Northstar Cold'));
});
