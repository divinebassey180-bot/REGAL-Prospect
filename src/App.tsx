import { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { ResearchWorkspace } from './components/ResearchWorkspace';
import { AnalysisResultsView } from './components/AnalysisResultsView';
import { OutreachWorkspace } from './components/OutreachWorkspace';
import { ReportView } from './components/ReportView';
import { HistoryView } from './components/HistoryView';
import { DEMONSTRATION_SAMPLE_INPUT } from './data/sampleBrief';
import { auth, googleProvider } from './firebase';
import type {
  AnalysisResponse,
  AppView,
  OutreachDraft,
  ProspectAnalysis,
  ResearchInput,
  ResearchSession,
} from './types/intelligence';
import {
  formatGoogleAuthError,
  parseApiResponse,
  shouldFallbackToRedirect,
} from './utils/apiClient';
import { formatFirestoreUiError } from './utils/firestoreError';
import {
  clearAllSessionsFromFirestore,
  deleteSessionFromFirestore,
  ensureUserProfile,
  loadUserSessions,
  saveOutreachDraftToFirestore,
  saveSessionToFirestore,
} from './utils/firestoreStorage';
import {
  clearAllSessions,
  deleteSessionById,
  loadSessions,
  saveAllSessions,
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const msg = formatGoogleAuthError(err, window.location.hostname);
      if (msg) setSyncNotice(msg);
    });

    let authSeq = 0;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const seq = ++authSeq;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        const local = loadSessions();
        setSessions(local);
        setActiveSessionId(local[0]?.id ?? null);
        return;
      }

      setIsSyncing(true);
      setSyncNotice(null);
      try {
        await nextUser.getIdToken();
        if (seq !== authSeq || auth.currentUser?.uid !== nextUser.uid) return;

        await ensureUserProfile(nextUser);
        if (seq !== authSeq || auth.currentUser?.uid !== nextUser.uid) return;

        const cloudSessions = await loadUserSessions(nextUser.uid);
        if (seq !== authSeq || auth.currentUser?.uid !== nextUser.uid) return;

        // One-time merge of any guest local sessions created before sign-in (capped <= 10)
        const localSessions = loadSessions();
        const cloudIds = new Set(cloudSessions.map((s) => s.id));
        const localOnly = localSessions.filter((s) => !cloudIds.has(s.id)).slice(0, 10);

        if (localOnly.length > 0) {
          for (const localSession of localOnly) {
            if (seq !== authSeq || auth.currentUser?.uid !== nextUser.uid) return;
            await saveSessionToFirestore(nextUser.uid, localSession);
          }
          const refreshed = await loadUserSessions(nextUser.uid);
          if (seq !== authSeq || auth.currentUser?.uid !== nextUser.uid) return;
          setSessions(refreshed);
          saveAllSessions(refreshed);
          setActiveSessionId((prev) => prev ?? refreshed[0]?.id ?? null);
        } else {
          setSessions(cloudSessions);
          saveAllSessions(cloudSessions);
          setActiveSessionId((prev) =>
            prev && cloudSessions.some((s) => s.id === prev)
              ? prev
              : cloudSessions[0]?.id ?? null
          );
        }
      } catch (err) {
        if (seq === authSeq && auth.currentUser?.uid === nextUser.uid) {
          setSyncNotice(formatFirestoreUiError(err));
        }
      } finally {
        if (seq === authSeq) {
          setIsSyncing(false);
        }
      }
    });

    return () => {
      active = false;
      authSeq += 1;
      unsubscribe();
    };
  }, []);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setSyncNotice(null);
    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (shouldFallbackToRedirect(err, { isInIframe, isMobile })) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const redirectMsg = formatGoogleAuthError(
            redirectErr,
            typeof window !== 'undefined' ? window.location.hostname : undefined
          );
          if (redirectMsg) setSyncNotice(redirectMsg);
          return;
        }
      }

      const authMsg = formatGoogleAuthError(
        err,
        typeof window !== 'undefined' ? window.location.hostname : undefined
      );
      if (authMsg) {
        setSyncNotice(authMsg);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setSyncNotice(null);
    await signOut(auth);
  };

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

      const parsed = await parseApiResponse<AnalysisResponse>(res);
      if (!parsed.ok) {
        setAnalyzeError(parsed.error);
        setRetryAfterSeconds(parsed.retryAfterSeconds ?? null);
        return;
      }

      const result = parsed.data;

      if (result.status === 'clarification_needed' && result.prospects.length === 0) {
        setClarificationState(result);
        return;
      }

      setClarificationState(result.status === 'clarification_needed' ? result : null);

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

      if (user && auth.currentUser?.uid === user.uid) {
        try {
          await saveSessionToFirestore(user.uid, newSession);
        } catch (err) {
          setSyncNotice(formatFirestoreUiError(err));
        }
      }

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

  const handleDeleteSession = async (id: string) => {
    const next = deleteSessionById(id);
    setSessions(next);
    if (activeSessionId === id) {
      setActiveSessionId(next[0]?.id ?? null);
    }

    if (user && auth.currentUser?.uid === user.uid) {
      try {
        await deleteSessionFromFirestore(user.uid, id);
      } catch (err) {
        setSyncNotice(formatFirestoreUiError(err));
      }
    }
  };

  const handleClearHistory = async () => {
    const next = clearAllSessions();
    setSessions(next);
    setActiveSessionId(null);
    setSelectedProspectId(null);
    if (activeView === 'analysis' || activeView === 'outreach' || activeView === 'reports') {
      setActiveView('history');
    }

    if (user && auth.currentUser?.uid === user.uid) {
      try {
        await clearAllSessionsFromFirestore(user.uid);
      } catch (err) {
        setSyncNotice(formatFirestoreUiError(err));
      }
    }
  };

  const handleSaveOutreachDraft = async (draft: OutreachDraft) => {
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

    if (user && auth.currentUser?.uid === user.uid) {
      try {
        await saveOutreachDraftToFirestore(user.uid, activeSession.id, draft);
      } catch (err) {
        setSyncNotice(formatFirestoreUiError(err));
      }
    }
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
      user={user}
      authReady={authReady}
      isSigningIn={isSigningIn}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
    >
      {syncNotice && (
        <div
          role="alert"
          className="mb-5 rounded-xl bg-[#1A1012] border border-[#D95B5B]/45 px-4 py-3 flex items-start justify-between gap-3 text-xs text-[#F4F0E8]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#D95B5B] mt-0.5 shrink-0" />
            <span>{syncNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-[#9A958B] hover:text-[#F4F0E8] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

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
          isCloudSynced={Boolean(user)}
          isSyncing={isSyncing}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
          onClearHistory={handleClearHistory}
          onNavigate={setActiveView}
        />
      )}
    </AppShell>
  );
}
