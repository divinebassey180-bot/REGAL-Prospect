export type AppView =
  | 'dashboard'
  | 'research'
  | 'analysis'
  | 'outreach'
  | 'reports'
  | 'history';

export interface StructuredProspectInput {
  id: string;
  name: string;
  industry: string;
  location: string;
  contactInfo: string;
  notes: string;
}

export interface ResearchInput {
  businessObjective: string;
  targetIndustry: string;
  geographicalMarket: string;
  prospectsText: string;
  structuredProspects: StructuredProspectInput[];
  clarifyingAnswers?: string;
}

export interface ScoreCriterion {
  score: number;
  max: number;
  explanation: string;
  missingDataNote?: string;
}

export interface ScoreBreakdown {
  industryRelevance: ScoreCriterion;
  potentialNeed: ScoreCriterion;
  partnershipSuitability: ScoreCriterion;
  evidenceQuality: ScoreCriterion;
  contactAccessibility: ScoreCriterion;
}

export type PriorityTier = 'High Priority' | 'Qualified' | 'Exploratory';

export interface EvidenceSupport {
  claim: string;
  evidence: string;
  status: 'verified' | 'assumption';
}

export interface ProspectAnalysis {
  id: string;
  businessName: string;
  industry: string;
  location: string;
  contactInfoSupplied: string;
  potentialRelevance: string;
  partnershipOpportunities: string[];
  potentialNeeds: string[];
  verifiedFacts: string[];
  assumptions: string[];
  missingInformation: string[];
  evidenceMapping: EvidenceSupport[];
  scoreBreakdown: ScoreBreakdown;
  totalScore: number;
  scoreRationale: string;
  priorityTier: PriorityTier;
}

export interface OpportunityItem {
  id: string;
  title: string;
  prospectName: string;
  description: string;
  commercialImpact: 'High' | 'Medium' | 'Low';
  evidenceBasis: string;
  recommendedAction: string;
}

export interface RiskItem {
  id: string;
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  description: string;
  mitigation: string;
}

export interface NextActionItem {
  step: number;
  action: string;
  owner: string;
  evidenceReason: string;
}

export interface ExecutiveReport {
  executiveSummary: string;
  findings: string[];
  prospectRankingsSummary: string;
  opportunitiesSummary: string;
  risksSummary: string;
  recommendations: string[];
  nextSteps: NextActionItem[];
}

export interface AnalysisResponse {
  status: 'complete' | 'clarification_needed';
  objectiveInterpretation: string;
  subtasks: string[];
  clarificationQuestions: string[];
  missingEssentialContext: string[];
  prospects: ProspectAnalysis[];
  opportunities: OpportunityItem[];
  risks: RiskItem[];
  executiveReport: ExecutiveReport;
  analyzedAt: string;
  limitationsNotice: string;
}

export type OutreachChannel = 'Executive Email' | 'Briefing Memo' | 'Direct Intro Message';
export type OutreachTone = 'Formal Executive' | 'Consultative' | 'Partnership Pitch';

export interface OutreachDraft {
  id: string;
  prospectId: string;
  prospectName: string;
  channel: OutreachChannel;
  tone: OutreachTone;
  subject: string;
  body: string;
  verifiedFactsUsed: string[];
  missingContactFlags: string[];
  approvalNote: string;
  approvedForManualSend: boolean;
  generatedAt: string;
}

export interface ResearchSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  isDemoData: boolean;
  input: ResearchInput;
  result: AnalysisResponse;
  outreachDrafts: OutreachDraft[];
}
