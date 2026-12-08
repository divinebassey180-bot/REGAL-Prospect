import type { ResearchSession } from '../types/intelligence';

const STORAGE_KEY = 'regal_intelligence_sessions_v1';

export function loadSessions(): ResearchSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ResearchSession =>
        Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.result)
    );
  } catch {
    return [];
  }
}

export function saveAllSessions(sessions: ResearchSession[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}

export function upsertSession(session: ResearchSession): ResearchSession[] {
  const existing = loadSessions();
  const idx = existing.findIndex((s) => s.id === session.id);
  const next =
    idx >= 0
      ? existing.map((s) => (s.id === session.id ? session : s))
      : [session, ...existing];
  saveAllSessions(next);
  return next;
}

export function deleteSessionById(id: string): ResearchSession[] {
  const existing = loadSessions();
  const next = existing.filter((s) => s.id !== id);
  saveAllSessions(next);
  return next;
}

export function clearAllSessions(): ResearchSession[] {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return [];
}
