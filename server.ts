import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  AnalysisResponse,
  OutreachChannel,
  OutreachDraft,
  OutreachTone,
  ProspectAnalysis,
  ResearchInput,
} from './src/types/intelligence.ts';
import {
  computeTotalScore,
  getPriorityTier,
  normalizeScoreBreakdown,
  validateResearchInput,
} from './src/utils/scoring.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';
const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ParsedApiError {
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

function classifyGeminiError(err: unknown): ParsedApiError {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'Gemini API rate limit reached for this request. Please wait a brief moment and retry.',
      retryAfterSeconds: 20,
    };
  }

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('401')) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message:
        'Gemini API access was rejected. Verify that a valid GEMINI_API_KEY is configured in Settings > Secrets.',
    };
  }

  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      message: 'The configured Gemini model could not be reached. Please try again shortly.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: `Analysis service error: ${rawMessage.slice(0, 220)}`,
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (classified.status === 403 || attempt === maxRetries) {
        throw err;
      }
      const delayMs = classified.status === 429 ? 1500 * (attempt + 1) : 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const ANALYSIS_SYSTEM_INSTRUCTION = `You are REGAL INTELLIGENCE, an executive business intelligence and prospect evaluation analyst.

CRITICAL OPERATING RULES (Version 1 — Strict Evidence Discipline):
1. You analyze ONLY the user-provided business objective, target industry, geographical market, and prospect details.
2. NEVER pretend to browse the live internet, scrape websites, discover hidden email addresses, or access external databases.
3. NEVER invent companies, people, email addresses, phone numbers, URLs, revenue numbers, or research findings that were not supplied by the user.
4. Before scoring, interpret the user's business objective and break the request into clear analytical subtasks.
5. Distinguish clearly between:
   - verifiedFacts: direct statements grounded strictly in the user's supplied text.
   - assumptions: reasonable working hypotheses explicitly labeled as assumptions requiring verification.
   - missingInformation: critical facts absent from the supplied brief (e.g., decision-maker email, budget authority, tech stack, exact headcount).
6. Score each supplied prospect from 0 to 100 using this exact rubric:
   - industryRelevance (0–30): Alignment with target industry & business objective.
   - potentialNeed (0–25): Evidence of operational need, pain point, or strategic demand.
   - partnershipSuitability (0–20): Fit for collaboration, pilot, or commercial partnership.
   - evidenceQuality (0–15): Specificity and richness of the evidence supplied by the user.
   - contactAccessibility (0–10): Availability of direct, actionable contact pathways in the supplied data (0–2 if none supplied, 3–6 if generic switchboard/role only, 7–10 if named decision-maker and direct contact supplied).
7. CRITICAL SCORING PRINCIPLE: Do NOT confuse missing information with negative evidence. If data is missing, explain what is missing and score conservatively on evidenceQuality or contactAccessibility without fabricating negative claims about the business itself.
8. If the supplied brief is so sparse or ambiguous that meaningful prospect analysis cannot proceed (for example, no identifiable business names/descriptions or an incoherent objective), set status to "clarification_needed" and provide concise, specific clarificationQuestions for the user. Otherwise set status to "complete".
9. Explain every sub-score and every recommendation with explicit reference to supplied evidence.`;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    status: {
      type: Type.STRING,
      description: 'Either "complete" or "clarification_needed".',
    },
    objectiveInterpretation: {
      type: Type.STRING,
      description: 'Clear interpretation of the user business objective before analysis.',
    },
    subtasks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered analytical subtasks used to evaluate the brief.',
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Questions for the user if essential information is missing or ambiguous.',
    },
    missingEssentialContext: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific gaps across the brief as a whole.',
    },
    prospects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          businessName: { type: Type.STRING },
          industry: { type: Type.STRING },
          location: { type: Type.STRING },
          contactInfoSupplied: { type: Type.STRING },
          potentialRelevance: { type: Type.STRING },
          partnershipOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
          potentialNeeds: { type: Type.ARRAY, items: { type: Type.STRING } },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
          evidenceMapping: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                claim: { type: Type.STRING },
                evidence: { type: Type.STRING },
                status: { type: Type.STRING },
              },
              required: ['claim', 'evidence', 'status'],
            },
          },
          scoreBreakdown: {
            type: Type.OBJECT,
            properties: {
              industryRelevance: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  missingDataNote: { type: Type.STRING },
                },
                required: ['score', 'explanation'],
              },
              potentialNeed: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  missingDataNote: { type: Type.STRING },
                },
                required: ['score', 'explanation'],
              },
              partnershipSuitability: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  missingDataNote: { type: Type.STRING },
                },
                required: ['score', 'explanation'],
              },
              evidenceQuality: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  missingDataNote: { type: Type.STRING },
                },
                required: ['score', 'explanation'],
              },
              contactAccessibility: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  missingDataNote: { type: Type.STRING },
                },
                required: ['score', 'explanation'],
              },
            },
            required: [
              'industryRelevance',
              'potentialNeed',
              'partnershipSuitability',
              'evidenceQuality',
              'contactAccessibility',
            ],
          },
          scoreRationale: { type: Type.STRING },
        },
        required: [
          'id',
          'businessName',
          'industry',
          'location',
          'contactInfoSupplied',
          'potentialRelevance',
          'partnershipOpportunities',
          'potentialNeeds',
          'verifiedFacts',
          'assumptions',
          'missingInformation',
          'evidenceMapping',
          'scoreBreakdown',
          'scoreRationale',
        ],
      },
    },
    opportunities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          prospectName: { type: Type.STRING },
          description: { type: Type.STRING },
          commercialImpact: { type: Type.STRING },
          evidenceBasis: { type: Type.STRING },
          recommendedAction: { type: Type.STRING },
        },
        required: [
          'id',
          'title',
          'prospectName',
          'description',
          'commercialImpact',
          'evidenceBasis',
          'recommendedAction',
        ],
      },
    },
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          severity: { type: Type.STRING },
          description: { type: Type.STRING },
          mitigation: { type: Type.STRING },
        },
        required: ['id', 'title', 'severity', 'description', 'mitigation'],
      },
    },
    executiveReport: {
      type: Type.OBJECT,
      properties: {
        executiveSummary: { type: Type.STRING },
        findings: { type: Type.ARRAY, items: { type: Type.STRING } },
        prospectRankingsSummary: { type: Type.STRING },
        opportunitiesSummary: { type: Type.STRING },
        risksSummary: { type: Type.STRING },
        recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
        nextSteps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              step: { type: Type.INTEGER },
              action: { type: Type.STRING },
              owner: { type: Type.STRING },
              evidenceReason: { type: Type.STRING },
            },
            required: ['step', 'action', 'owner', 'evidenceReason'],
          },
        },
      },
      required: [
        'executiveSummary',
        'findings',
        'prospectRankingsSummary',
        'opportunitiesSummary',
        'risksSummary',
        'recommendations',
        'nextSteps',
      ],
    },
  },
  required: [
    'status',
    'objectiveInterpretation',
    'subtasks',
    'clarificationQuestions',
    'missingEssentialContext',
    'prospects',
    'opportunities',
    'risks',
    'executiveReport',
  ],
};

const OUTREACH_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING },
    body: { type: Type.STRING },
    verifiedFactsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingContactFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
    approvalNote: { type: Type.STRING },
  },
  required: ['subject', 'body', 'verifiedFactsUsed', 'missingContactFlags', 'approvalNote'],
};

function formatPromptPayload(input: ResearchInput): string {
  const structuredText =
    input.structuredProspects.length > 0
      ? input.structuredProspects
          .filter((p) => p.name.trim() || p.notes.trim() || p.industry.trim())
          .map(
            (p, i) =>
              `Prospect #${i + 1}:
- Name: ${p.name || 'Not specified'}
- Industry: ${p.industry || 'Not specified'}
- Location: ${p.location || 'Not specified'}
- Contact Info Supplied: ${p.contactInfo || 'None supplied'}
- Notes / Evidence Supplied: ${p.notes || 'None supplied'}`
          )
          .join('\n\n')
      : 'None entered in structured table.';

  return `USER-SUPPLIED BUSINESS RESEARCH BRIEF

Business Objective:
${input.businessObjective}

Target Industry:
${input.targetIndustry}

Geographical Market:
${input.geographicalMarket}

Structured Prospect Entries:
${structuredText}

Additional Prospect Notes / Unstructured Information:
${input.prospectsText.trim() || 'None supplied.'}

${
  input.clarifyingAnswers && input.clarifyingAnswers.trim()
    ? `User Clarification / Additional Context Provided:\n${input.clarifyingAnswers.trim()}`
    : ''
}

Remember: Analyze ONLY the supplied entities and facts above. Never invent companies, emails, or external web research.`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: hasKey });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const input = req.body as ResearchInput | undefined;
    if (!input || typeof input !== 'object') {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const validation = validateResearchInput(input);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please complete the required research fields before running analysis.',
        validationErrors: validation.errors,
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets to run live reasoning.',
      });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: formatPromptPayload(input),
          config: {
            systemInstruction: ANALYSIS_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: ANALYSIS_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please retry.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Omit<AnalysisResponse, 'analyzedAt' | 'limitationsNotice'>;

      const normalizedProspects: ProspectAnalysis[] = (parsed.prospects ?? []).map((p, index) => {
        const scoreBreakdown = normalizeScoreBreakdown(p.scoreBreakdown);
        const totalScore = computeTotalScore(scoreBreakdown);
        return {
          id: p.id || `prospect-${index + 1}`,
          businessName: p.businessName || `Supplied Prospect ${index + 1}`,
          industry: p.industry || 'Not specified',
          location: p.location || 'Not specified',
          contactInfoSupplied: p.contactInfoSupplied || 'None supplied',
          potentialRelevance: p.potentialRelevance || 'Insufficient details supplied.',
          partnershipOpportunities: Array.isArray(p.partnershipOpportunities) ? p.partnershipOpportunities : [],
          potentialNeeds: Array.isArray(p.potentialNeeds) ? p.potentialNeeds : [],
          verifiedFacts: Array.isArray(p.verifiedFacts) ? p.verifiedFacts : [],
          assumptions: Array.isArray(p.assumptions) ? p.assumptions : [],
          missingInformation: Array.isArray(p.missingInformation) ? p.missingInformation : [],
          evidenceMapping: Array.isArray(p.evidenceMapping)
            ? p.evidenceMapping.map((em) => ({
                claim: em.claim,
                evidence: em.evidence,
                status: em.status === 'verified' ? 'verified' : 'assumption',
              }))
            : [],
          scoreBreakdown,
          totalScore,
          scoreRationale: p.scoreRationale || 'Scored strictly from supplied evidence.',
          priorityTier: getPriorityTier(totalScore),
        };
      });

      const status =
        parsed.status === 'clarification_needed' && normalizedProspects.length === 0
          ? 'clarification_needed'
          : parsed.status === 'clarification_needed'
            ? 'clarification_needed'
            : 'complete';

      const finalPayload: AnalysisResponse = {
        status,
        objectiveInterpretation: parsed.objectiveInterpretation || input.businessObjective,
        subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
        clarificationQuestions: Array.isArray(parsed.clarificationQuestions)
          ? parsed.clarificationQuestions
          : [],
        missingEssentialContext: Array.isArray(parsed.missingEssentialContext)
          ? parsed.missingEssentialContext
          : [],
        prospects: normalizedProspects,
        opportunities: Array.isArray(parsed.opportunities) ? parsed.opportunities : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        executiveReport: parsed.executiveReport ?? {
          executiveSummary: 'Analysis completed based on supplied inputs.',
          findings: [],
          prospectRankingsSummary: '',
          opportunitiesSummary: '',
          risksSummary: '',
          recommendations: [],
          nextSteps: [],
        },
        analyzedAt: new Date().toISOString(),
        limitationsNotice:
          'Version 1 analyzes strictly user-provided information without live internet research, web scraping, or external contact discovery.',
      };

      res.json(finalPayload);
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.message,
        retryAfterSeconds: classified.retryAfterSeconds,
      });
    }
  });

  app.post('/api/outreach', async (req: Request, res: Response) => {
    const body = req.body as {
      businessObjective?: string;
      prospect?: ProspectAnalysis;
      channel?: OutreachChannel;
      tone?: OutreachTone;
      customFocus?: string;
    };

    if (!body?.prospect || !body?.businessObjective?.trim()) {
      res.status(400).json({ error: 'Prospect details and business objective are required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const channel: OutreachChannel = body.channel ?? 'Executive Email';
    const tone: OutreachTone = body.tone ?? 'Consultative';

    const prompt = `Draft a personalized ${channel} in a ${tone} tone for the following supplied prospect.

Business Objective: ${body.businessObjective}
Prospect Name: ${body.prospect.businessName}
Industry: ${body.prospect.industry}
Location: ${body.prospect.location}
Supplied Contact Info: ${body.prospect.contactInfoSupplied}
Verified Facts Supplied: ${JSON.stringify(body.prospect.verifiedFacts)}
Identified Potential Needs: ${JSON.stringify(body.prospect.potentialNeeds)}
Partnership Opportunities: ${JSON.stringify(body.prospect.partnershipOpportunities)}
Missing Information: ${JSON.stringify(body.prospect.missingInformation)}
Optional User Focus: ${body.customFocus?.trim() || 'None'}

STRICT RULES:
1. Ground every personalization point strictly in Verified Facts Supplied or Identified Potential Needs.
2. NEVER invent an email address, phone number, recipient name, or company metric that was not supplied.
3. If no named contact or direct email/handle was supplied, insert an explicit bracketed placeholder like [Recipient Name / Verified Email Required] and list what is missing in missingContactFlags.
4. Do not imply any message has been sent; state in approvalNote that human review and manual sending are required.`;

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are REGAL INTELLIGENCE Outreach Strategist. Craft concise, credible executive outreach strictly from verified user-supplied facts without hallucinating contact details.',
            responseMimeType: 'application/json',
            responseSchema: OUTREACH_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty outreach draft. Please retry.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        subject: string;
        body: string;
        verifiedFactsUsed: string[];
        missingContactFlags: string[];
        approvalNote: string;
      };

      const draft: OutreachDraft = {
        id: `draft-${Date.now()}`,
        prospectId: body.prospect.id,
        prospectName: body.prospect.businessName,
        channel,
        tone,
        subject: parsed.subject,
        body: parsed.body,
        verifiedFactsUsed: Array.isArray(parsed.verifiedFactsUsed) ? parsed.verifiedFactsUsed : [],
        missingContactFlags: Array.isArray(parsed.missingContactFlags) ? parsed.missingContactFlags : [],
        approvalNote:
          parsed.approvalNote ||
          'Draft ready for human review. REGAL INTELLIGENCE never sends external messages without explicit approval.',
        approvedForManualSend: false,
        generatedAt: new Date().toISOString(),
      };

      res.json(draft);
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.message,
        retryAfterSeconds: classified.retryAfterSeconds,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REGAL INTELLIGENCE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start REGAL INTELLIGENCE server:', err);
  process.exit(1);
});
