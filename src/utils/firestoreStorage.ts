import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  AnalysisResponse,
  OutreachDraft,
  ResearchInput,
  ResearchSession,
} from '../types/intelligence';
import { OperationType, handleFirestoreError } from './firestoreError';

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  displayNameMax: 120,
  titleMax: 240,
  objectiveMax: 2000,
  industryMax: 200,
  marketMax: 200,
  prospectNameMax: 200,
  subjectMax: 300,
  bodyMax: 8000,
  approvalNoteMax: 500,
  generatedAtMax: 64,
  factsMax: 30,
  flagsMax: 20,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, BLUEPRINT_LIMITS.idMax);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

function clampString(value: string, max: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (trimmed.length === 0) return fallback;
  return trimmed.slice(0, max);
}

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallbackIso;
}

function hasActiveSessionForUid(uid: string): boolean {
  const current = auth.currentUser;
  return Boolean(current && sanitizeId(current.uid) === uid);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const uid = sanitizeId(user.uid);
  if (!hasActiveSessionForUid(uid)) return;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const displayName = clampString(user.displayName || user.email || 'Analyst', BLUEPRINT_LIMITS.displayNameMax, 'Analyst');

  try {
    const snap = await getDoc(ref);
    if (!hasActiveSessionForUid(uid)) return;
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingName = snap.data()?.displayName;
      if (existingName !== displayName) {
        await updateDoc(ref, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserSessions(uidRaw: string): Promise<ResearchSession[]> {
  const uid = sanitizeId(uidRaw);
  if (!hasActiveSessionForUid(uid)) return [];
  const sessionsPath = `users/${uid}/sessions`;

  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    if (!hasActiveSessionForUid(uid)) return [];

    const sessions = await Promise.all(
      snap.docs.map(async (sessionDoc) => {
        const data = sessionDoc.data();
        const sessionId = sanitizeId(sessionDoc.id);
        const draftsPath = `users/${uid}/sessions/${sessionId}/drafts`;
        let outreachDrafts: OutreachDraft[] = [];

        if (hasActiveSessionForUid(uid)) {
          try {
            const draftsQuery = query(
              collection(db, 'users', uid, 'sessions', sessionId, 'drafts'),
              where('ownerId', '==', uid),
              limit(50)
            );
            const draftsSnap = await getDocs(draftsQuery);
            outreachDrafts = draftsSnap.docs.map((d) => {
              const rawDraft = d.data();
              return {
                id: String(rawDraft.id ?? d.id),
                prospectId: String(rawDraft.prospectId ?? ''),
                prospectName: String(rawDraft.prospectName ?? ''),
                channel: rawDraft.channel,
                tone: rawDraft.tone,
                subject: String(rawDraft.subject ?? ''),
                body: String(rawDraft.body ?? ''),
                verifiedFactsUsed: Array.isArray(rawDraft.verifiedFactsUsed)
                  ? rawDraft.verifiedFactsUsed.map(String)
                  : [],
                missingContactFlags: Array.isArray(rawDraft.missingContactFlags)
                  ? rawDraft.missingContactFlags.map(String)
                  : [],
                approvalNote: String(rawDraft.approvalNote ?? ''),
                approvedForManualSend: Boolean(rawDraft.approvedForManualSend),
                generatedAt: String(rawDraft.generatedAt ?? new Date().toISOString()),
              };
            });
          } catch (draftError) {
            if (hasActiveSessionForUid(uid)) {
              handleFirestoreError(draftError, OperationType.LIST, draftsPath);
            }
          }
        }

        const nowIso = new Date().toISOString();
        return {
          id: sessionId,
          title: String(data.title ?? 'Research Brief'),
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
          isDemoData: Boolean(data.isDemoData),
          input: data.input as ResearchInput,
          result: data.result as AnalysisResponse,
          outreachDrafts,
        } satisfies ResearchSession;
      })
    );

    return sessions.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return [];
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }
}

export async function saveSessionToFirestore(
  uidRaw: string,
  session: ResearchSession
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  if (!hasActiveSessionForUid(uid)) return;
  const sessionId = sanitizeId(session.id);
  const path = `users/${uid}/sessions/${sessionId}`;
  const ref = doc(db, 'users', uid, 'sessions', sessionId);

  const prospects = session.result.prospects ?? [];
  const peakScore = Math.max(
    0,
    Math.min(100, prospects.reduce((max, p) => Math.max(max, Math.round(p.totalScore)), 0))
  );

  const payload = {
    id: sessionId,
    ownerId: uid,
    title: clampString(session.title, BLUEPRINT_LIMITS.titleMax, 'Research Brief'),
    isDemoData: Boolean(session.isDemoData),
    businessObjective: clampString(
      session.input.businessObjective,
      BLUEPRINT_LIMITS.objectiveMax,
      'Business research brief objective.'
    ),
    targetIndustry: clampString(
      session.input.targetIndustry,
      BLUEPRINT_LIMITS.industryMax,
      'General Industry'
    ),
    geographicalMarket: clampString(
      session.input.geographicalMarket,
      BLUEPRINT_LIMITS.marketMax,
      'Global Market'
    ),
    prospectCount: Math.max(0, Math.min(100, Math.round(prospects.length))),
    peakScore,
    input: session.input,
    result: session.result,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!hasActiveSessionForUid(uid)) return;
    if (!existingSnap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        title: payload.title,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  for (const draft of session.outreachDrafts) {
    if (!hasActiveSessionForUid(uid)) return;
    await saveOutreachDraftToFirestore(uid, sessionId, draft);
  }
}

export async function saveOutreachDraftToFirestore(
  uidRaw: string,
  sessionIdRaw: string,
  draft: OutreachDraft
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  if (!hasActiveSessionForUid(uid)) return;
  const sessionId = sanitizeId(sessionIdRaw);
  const draftId = sanitizeId(draft.id);
  const path = `users/${uid}/sessions/${sessionId}/drafts/${draftId}`;
  const ref = doc(db, 'users', uid, 'sessions', sessionId, 'drafts', draftId);

  const verifiedFactsUsed = (draft.verifiedFactsUsed ?? [])
    .slice(0, BLUEPRINT_LIMITS.factsMax)
    .map((v) => String(v));
  const missingContactFlags = (draft.missingContactFlags ?? [])
    .slice(0, BLUEPRINT_LIMITS.flagsMax)
    .map((v) => String(v));

  const baseFields = {
    channel: draft.channel,
    tone: draft.tone,
    subject: clampString(draft.subject, BLUEPRINT_LIMITS.subjectMax, 'Executive Outreach'),
    body: clampString(draft.body, BLUEPRINT_LIMITS.bodyMax, 'Draft body'),
    verifiedFactsUsed,
    missingContactFlags,
    approvalNote: clampString(
      draft.approvalNote,
      BLUEPRINT_LIMITS.approvalNoteMax,
      'Human review required before manual send.'
    ),
    approvedForManualSend: Boolean(draft.approvedForManualSend),
    generatedAt: clampString(
      draft.generatedAt,
      BLUEPRINT_LIMITS.generatedAtMax,
      new Date().toISOString()
    ),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!hasActiveSessionForUid(uid)) return;
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        id: draftId,
        ownerId: uid,
        prospectId: clampString(draft.prospectId, BLUEPRINT_LIMITS.idMax, 'prospect'),
        prospectName: clampString(
          draft.prospectName,
          BLUEPRINT_LIMITS.prospectNameMax,
          'Prospect'
        ),
        ...baseFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSessionFromFirestore(
  uidRaw: string,
  sessionIdRaw: string
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  if (!hasActiveSessionForUid(uid)) return;
  const sessionId = sanitizeId(sessionIdRaw);
  const sessionPath = `users/${uid}/sessions/${sessionId}`;

  try {
    const draftsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'sessions', sessionId, 'drafts'),
        where('ownerId', '==', uid),
        limit(50)
      )
    );
    if (!hasActiveSessionForUid(uid)) return;
    await Promise.all(
      draftsSnap.docs.map((d) => deleteDoc(d.ref))
    );
    if (!hasActiveSessionForUid(uid)) return;
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return;
    handleFirestoreError(error, OperationType.DELETE, sessionPath);
  }
}

export async function clearAllSessionsFromFirestore(uidRaw: string): Promise<void> {
  const uid = sanitizeId(uidRaw);
  if (!hasActiveSessionForUid(uid)) return;
  const path = `users/${uid}/sessions`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'sessions'), where('ownerId', '==', uid), limit(50))
    );
    if (!hasActiveSessionForUid(uid)) return;
    await Promise.all(
      snap.docs.map((sessionDoc) => deleteSessionFromFirestore(uid, sessionDoc.id))
    );
  } catch (error) {
    if (!hasActiveSessionForUid(uid)) return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
