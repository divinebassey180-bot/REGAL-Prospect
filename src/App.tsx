import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { ResearchWorkspace } from './components/ResearchWorkspace';
import { AnalysisResultsView } from './components/AnalysisResultsView';
import { OutreachWorkspace } from './components/OutreachWorkspace';
import { ReportView } from './components/ReportView';
import { HistoryView } from './components/HistoryView';
import { DEMONSTRATION_SAMPLE_INPUT } from './data/sampleBrief';
import type {
  AnalysisResponse,
  AppView,
  OutreachDraft,
  ProspectAnalysis,
  ResearchInput,
  ResearchSession,
} from './types/intelligence';
import {
  clearAllSessions,
  deleteSessionById,
  loadSessions,
  upsertSession,
} from './utils/storage';

function createBlankInput(): ResearchInput {
  return {
    businessObjective: '',
    targetIndustry: '',
    geographicalMarket: '',
    prospectsText: '',
    structuredProspects: [
      {
        id: `prospect-row-${Date.now()}`,
        name: '',
        industry: '',
        location: '',
        contactInfo: '',
        notes: '',
      },
    ],
    clarifyingAnswers: '',
  };
}

function buildBriefTitle(input: ResearchInput, isDemo: boolean): string {
  const base = input.targetIndustry.trim() || input.businessObjective.trim().slice(0, 48);
  const market = input.geographicalMarket.trim();
  const title = market ? `${base} — ${market}` : base || 'Untitled Research Brief';
  return isDemo ? `[Demo] ${title}` : title;
}

export default function App() {
  const [sessions, setSessions] = useState<ResearchSession[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    () => loadSessions()[0]?.id ?? null
  );
  const [activeView, setActiveView] = useState<AppView>('dashboard');

  const [draftInput, setDraftInput] = useState<ResearchInput>(() => createBlankInput());
  const [isDemoInput, setIsDemoInput] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<number | null>(null);
  const [clarificationState, setClarificationState] = useState<AnalysisResponse | null>(null);
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? null;

  const handleLoadDemo = () => {
    setDraftInput({
      ...DEMONSTRATION_SAMPLE_INPUT,
      structuredProspects: DEMONSTRATION_SAMPLE_INPUT.structuredProspects.map((p) => ({
        ...p,
      })),
    });
    setIsDemoInput(true);
    setAnalyzeError(null);
    setRetryAfterSeconds(null);
    setClarificationState(null);
    setActiveView('research');
  };

  const handleResetWorkspace = () => {
    setDraftInput(createBlankInput());
    setIsDemoInput(false);
    setAnalyzeError(null);
    setRetryAfterSeconds(null);
    setClarificationState(null);
  };

  const handleAnalyze = async (overrideInput?: ResearchInput) => {
    const payloadInput = overrideInput ?? draftInput;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setRetryAfterSeconds(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadInput),
      });

      const data = await res.json();
      if (!res.ok) {
        setAnalyzeError(data.error || 'Analysis failed. Please check your inputs and retry.');
        setRetryAfterSeconds(
          typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : null
        );
        return;
      }

      const result = data as AnalysisResponse;

      if (result.status === 'clarification_needed' && result.prospects.length === 0) {
        setClarificationState(result);
        return;
      }

      setClarificationState(
        result.status === 'clarification_needed' ? result : null
      );

      const now = new Date().toISOString();
      const newSession: ResearchSession = {
        id: `brief-${Date.now()}`,
        title: buildBriefTitle(payloadInput, isDemoInput),
        createdAt: now,
        updatedAt: now,
        isDemoData: isDemoInput,
        input: payloadInput,
        result,
        outreachDrafts: [],
      };

      const updatedSessions = upsertSession(newSession);
      setSessions(updatedSessions);
      setActiveSessionId(newSession.id);
      setSelectedProspectId(result.prospects[0]?.id ?? null);

      if (result.status === 'complete') {
        setActiveView('analysis');
      }
    } catch {
      setAnalyzeError('Network error communicating with the intelligence server.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSession = (session: ResearchSession, targetView: AppView = 'analysis') => {
    setActiveSessionId(session.id);
    setSelectedProspectId(session.result.prospects[0]?.id ?? null);
    setActiveView(targetView);
  };

  const handleDeleteSession = (id: string) => {
    const next = deleteSessionById(id);
    setSessions(next);
    if (activeSessionId === id) {
      setActiveSessionId(next[0]?.id ?? null);
    }
  };

  const handleClearHistory = () => {
    const next = clearAllSessions();
    setSessions(next);
    setActiveSessionId(null);
    setSelectedProspectId(null);
    if (activeView === 'analysis' || activeView === 'outreach' || activeView === 'reports') {
      setActiveView('history');
    }
  };

  const handleSaveOutreachDraft = (draft: OutreachDraft) => {
    if (!activeSession) return;
    const exists = activeSession.outreachDrafts.some(
      (d) => d.prospectId === draft.prospectId
    );
    const nextDrafts = exists
      ? activeSession.outreachDrafts.map((d) =>
          d.prospectId === draft.prospectId ? draft : d
        )
      : [...activeSession.outreachDrafts, draft];

    const updatedSession: ResearchSession = {
      ...activeSession,
      updatedAt: new Date().toISOString(),
      outreachDrafts: nextDrafts,
    };

    const nextSessions = upsertSession(updatedSession);
    setSessions(nextSessions);
  };

  const handleSelectProspectForOutreach = (prospect: ProspectAnalysis) => {
    setSelectedProspectId(prospect.id);
    setActiveView('outreach');
  };

  return (
    <AppShell
      activeView={activeView}
      onNavigate={setActiveView}
      activeSession={activeSession}
      historyCount={sessions.length}
    >
      {activeView === 'dashboard' && (
        <DashboardView
          sessions={sessions}
          activeSession={activeSession}
          onNavigate={setActiveView}
          onSelectSession={handleSelectSession}
          onStartDemo={handleLoadDemo}
        />
      )}

      {activeView === 'research' && (
        <ResearchWorkspace
          input={draftInput}
          isDemoData={isDemoInput}
          isAnalyzing={isAnalyzing}
          errorMessage={analyzeError}
          retryAfterSeconds={retryAfterSeconds}
          clarificationState={clarificationState}
          onChangeInput={(next, demo) => {
            setDraftInput(next);
            setIsDemoInput(demo);
          }}
          onLoadDemo={handleLoadDemo}
          onReset={handleResetWorkspace}
          onAnalyze={handleAnalyze}
        />
      )}

      {activeView === 'analysis' && (
        <AnalysisResultsView
          session={activeSession}
          onNavigate={setActiveView}
          onSelectProspectForOutreach={handleSelectProspectForOutreach}
        />
      )}

      {activeView === 'outreach' && (
        <OutreachWorkspace
          session={activeSession}
          selectedProspectId={selectedProspectId}
          onSelectProspectId={setSelectedProspectId}
          onSaveDraft={handleSaveOutreachDraft}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'reports' && (
        <ReportView session={activeSession} onNavigate={setActiveView} />
      )}

      {activeView === 'history' && (
        <HistoryView
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
          onClearHistory={handleClearHistory}
          onNavigate={setActiveView}
        />
      )}
    </AppShell>
  );
}
