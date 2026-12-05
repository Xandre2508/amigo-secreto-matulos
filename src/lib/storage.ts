export interface DrawIdentityLock {
  lockedGiverIndex: number;
  hasSpun: boolean;
}

const STORAGE_PREFIX = 'amigo-secreto:lock:v2:';
const COOKIE_PREFIX = 'amigo_lock_';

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

function writeToWebStorage(storage: Storage | undefined, key: string, value: DrawIdentityLock): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function readFromCookie(name: string): DrawIdentityLock | null {
  if (typeof document === 'undefined') return null;
  try {
    const entries = document.cookie ? document.cookie.split('; ') : [];
    for (const entry of entries) {
      const eqIdx = entry.indexOf('=');
      if (eqIdx === -1) continue;
      const k = entry.slice(0, eqIdx);
      if (k !== name) continue;
      const v = decodeURIComponent(entry.slice(eqIdx + 1));
      const [idxStr, spunStr] = v.split(':');
      const idx = Number.parseInt(idxStr, 10);
      if (Number.isInteger(idx)) {
        return {
          lockedGiverIndex: idx,
          hasSpun: spunStr === '1',
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeToCookie(name: string, value: DrawIdentityLock): void {
  if (typeof document === 'undefined') return;
  try {
    const encoded = encodeURIComponent(`${value.lockedGiverIndex}:${value.hasSpun ? '1' : '0'}`);
    document.cookie = `${name}=${encoded}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // Ignore restricted cookie environments
  }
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
 * Checks localStorage, sessionStorage, and cookie so normal tab/history clears are still guarded.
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

  // Prefer spun=true if one store is slightly newer than another for the same identity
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
 * If already locked to another participant, refuses to switch and returns the existing lock.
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

/**
 * Records that the locked participant has completed spinning the roulette wheel.
 */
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
