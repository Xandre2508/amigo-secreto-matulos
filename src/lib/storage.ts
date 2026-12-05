export interface DrawIdentityLock {
  lockedGiverIndex: number;
  hasSpun: boolean;
}

export interface LastDrawSession {
  token: string;
  drawId: string;
  title?: string;
  lockedGiverName?: string;
  updatedAt: number;
}

export interface LastCreatedDraw {
  token: string;
  title?: string;
  participantCount: number;
  updatedAt: number;
}

export interface OrganizerDraft {
  title: string;
  participants: Array<{ name: string; house: number }>;
}

const STORAGE_PREFIX = 'amigo-secreto:lock:v2:';
const COOKIE_PREFIX = 'amigo_lock_';
const LAST_SESSION_KEY = 'amigo-secreto:last-session:v1';
const LAST_SESSION_COOKIE = 'amigo_last_session';
const LAST_CREATED_KEY = 'amigo-secreto:last-created:v1';
const LAST_CREATED_COOKIE = 'amigo_last_created';
const ORGANIZER_DRAFT_KEY = 'amigo-secreto:draft:v1';

function storageKey(drawId: string): string {
  return `${STORAGE_PREFIX}${drawId}`;
}

function cookieKey(drawId: string): string {
  return `${COOKIE_PREFIX}${drawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function readFromWebStorage(storage: Storage | undefined, key: string): DrawIdentityLock | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DrawIdentityLock>;
    if (typeof parsed.lockedGiverIndex === 'number' && Number.isInteger(parsed.lockedGiverIndex)) {
      return {
        lockedGiverIndex: parsed.lockedGiverIndex,
        hasSpun: Boolean(parsed.hasSpun),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeToWebStorage(storage: Storage | undefined, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function removeFromWebStorage(storage: Storage | undefined, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function readJsonFromWebStorage<T>(storage: Storage | undefined, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readRawCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const entries = document.cookie ? document.cookie.split('; ') : [];
    for (const entry of entries) {
      const eqIdx = entry.indexOf('=');
      if (eqIdx === -1) continue;
      if (entry.slice(0, eqIdx) === name) {
        return decodeURIComponent(entry.slice(eqIdx + 1));
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeRawCookie(name: string, rawValue: string): void {
  if (typeof document === 'undefined') return;
  try {
    const encoded = encodeURIComponent(rawValue);
    if (encoded.length > 3600) return;
    document.cookie = `${name}=${encoded}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // Ignore restricted cookie environments
  }
}

function readFromCookie(name: string): DrawIdentityLock | null {
  const v = readRawCookie(name);
  if (!v) return null;
  const [idxStr, spunStr] = v.split(':');
  const idx = Number.parseInt(idxStr, 10);
  if (Number.isInteger(idx)) {
    return {
      lockedGiverIndex: idx,
      hasSpun: spunStr === '1',
    };
  }
  return null;
}

function writeToCookie(name: string, value: DrawIdentityLock): void {
  writeRawCookie(name, `${value.lockedGiverIndex}:${value.hasSpun ? '1' : '0'}`);
}

function persistEverywhere(drawId: string, value: DrawIdentityLock): void {
  const key = storageKey(drawId);
  if (typeof window !== 'undefined') {
    writeToWebStorage(window.localStorage, key, value);
    writeToWebStorage(window.sessionStorage, key, value);
  }
  writeToCookie(cookieKey(drawId), value);
}

/**
 * Loads the permanently locked participant identity for `drawId` on this browser.
 */
export function loadIdentityLock(drawId: string, participantCount: number): DrawIdentityLock | null {
  const key = storageKey(drawId);
  const cName = cookieKey(drawId);

  const candidates = [
    typeof window !== 'undefined' ? readFromWebStorage(window.localStorage, key) : null,
    typeof window !== 'undefined' ? readFromWebStorage(window.sessionStorage, key) : null,
    readFromCookie(cName),
  ].filter(
    (entry): entry is DrawIdentityLock =>
      entry !== null && entry.lockedGiverIndex >= 0 && entry.lockedGiverIndex < participantCount,
  );

  if (candidates.length === 0) return null;

  const primary = candidates[0];
  const merged: DrawIdentityLock = {
    lockedGiverIndex: primary.lockedGiverIndex,
    hasSpun: candidates.some(
      (c) => c.lockedGiverIndex === primary.lockedGiverIndex && c.hasSpun,
    ),
  };

  persistEverywhere(drawId, merged);
  return merged;
}

/**
 * Permanently locks this browser to `giverIndex` for `drawId`.
 */
export function lockIdentity(
  drawId: string,
  giverIndex: number,
  participantCount: number,
): DrawIdentityLock {
  const existing = loadIdentityLock(drawId, participantCount);
  if (existing !== null) {
    return existing;
  }

  const next: DrawIdentityLock = {
    lockedGiverIndex: giverIndex,
    hasSpun: false,
  };
  persistEverywhere(drawId, next);
  return next;
}

export function markSpinCompleted(drawId: string, participantCount: number): DrawIdentityLock | null {
  const existing = loadIdentityLock(drawId, participantCount);
  if (existing === null) return null;
  const updated: DrawIdentityLock = {
    lockedGiverIndex: existing.lockedGiverIndex,
    hasSpun: true,
  };
  persistEverywhere(drawId, updated);
  return updated;
}

export function saveLastDrawSession(session: LastDrawSession): void {
  if (typeof window !== 'undefined') {
    writeToWebStorage(window.localStorage, LAST_SESSION_KEY, session);
    writeToWebStorage(window.sessionStorage, LAST_SESSION_KEY, session);
  }
  writeRawCookie(LAST_SESSION_COOKIE, JSON.stringify(session));
}

export function loadLastDrawSession(): LastDrawSession | null {
  const fromLocal =
    typeof window !== 'undefined'
      ? readJsonFromWebStorage<LastDrawSession>(window.localStorage, LAST_SESSION_KEY)
      : null;
  if (fromLocal && typeof fromLocal.token === 'string' && fromLocal.token.trim()) {
    return fromLocal;
  }

  const fromSession =
    typeof window !== 'undefined'
      ? readJsonFromWebStorage<LastDrawSession>(window.sessionStorage, LAST_SESSION_KEY)
      : null;
  if (fromSession && typeof fromSession.token === 'string' && fromSession.token.trim()) {
    return fromSession;
  }

  const rawCookie = readRawCookie(LAST_SESSION_COOKIE);
  if (rawCookie) {
    try {
      const parsed = JSON.parse(rawCookie) as Partial<LastDrawSession>;
      if (typeof parsed.token === 'string' && parsed.token.trim() && typeof parsed.drawId === 'string') {
        return parsed as LastDrawSession;
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function saveLastCreatedDraw(created: LastCreatedDraw): void {
  if (typeof window !== 'undefined') {
    writeToWebStorage(window.localStorage, LAST_CREATED_KEY, created);
    writeToWebStorage(window.sessionStorage, LAST_CREATED_KEY, created);
  }
  writeRawCookie(LAST_CREATED_COOKIE, JSON.stringify(created));
}

export function loadLastCreatedDraw(): LastCreatedDraw | null {
  const fromLocal =
    typeof window !== 'undefined'
      ? readJsonFromWebStorage<LastCreatedDraw>(window.localStorage, LAST_CREATED_KEY)
      : null;
  if (fromLocal && typeof fromLocal.token === 'string' && fromLocal.token.trim()) {
    return fromLocal;
  }

  const fromSession =
    typeof window !== 'undefined'
      ? readJsonFromWebStorage<LastCreatedDraw>(window.sessionStorage, LAST_CREATED_KEY)
      : null;
  if (fromSession && typeof fromSession.token === 'string' && fromSession.token.trim()) {
    return fromSession;
  }

  const rawCookie = readRawCookie(LAST_CREATED_COOKIE);
  if (rawCookie) {
    try {
      const parsed = JSON.parse(rawCookie) as Partial<LastCreatedDraw>;
      if (typeof parsed.token === 'string' && parsed.token.trim()) {
        return parsed as LastCreatedDraw;
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function saveOrganizerDraft(draft: OrganizerDraft): void {
  if (typeof window !== 'undefined') {
    writeToWebStorage(window.localStorage, ORGANIZER_DRAFT_KEY, draft);
  }
}

export function loadOrganizerDraft(): OrganizerDraft | null {
  if (typeof window === 'undefined') return null;
  const parsed = readJsonFromWebStorage<OrganizerDraft>(window.localStorage, ORGANIZER_DRAFT_KEY);
  if (!parsed || typeof parsed.title !== 'string' || !Array.isArray(parsed.participants)) {
    return null;
  }
  return {
    title: parsed.title,
    participants: parsed.participants.filter(
      (p) => p && typeof p.name === 'string' && p.name.trim() && typeof p.house === 'number',
    ),
  };
}

export function clearOrganizerDraft(): void {
  if (typeof window !== 'undefined') {
    removeFromWebStorage(window.localStorage, ORGANIZER_DRAFT_KEY);
  }
}
