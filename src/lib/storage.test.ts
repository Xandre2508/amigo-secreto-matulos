import { beforeEach, describe, expect, it } from 'vitest';
import { loadIdentityLock, lockIdentity, markSpinCompleted } from './storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('permanent browser identity lock', () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage, sessionStorage },
      configurable: true,
    });
    let cookieStore = '';
    Object.defineProperty(globalThis, 'document', {
      value: {
        get cookie() {
          return cookieStore;
        },
        set cookie(val: string) {
          const [pair] = val.split(';');
          const eq = pair.indexOf('=');
          if (eq === -1) return;
          const k = pair.slice(0, eq);
          const v = pair.slice(eq + 1);
          const entries = cookieStore ? cookieStore.split('; ').filter(Boolean) : [];
          const filtered = entries.filter((e) => !e.startsWith(`${k}=`));
          filtered.push(`${k}=${v}`);
          cookieStore = filtered.join('; ');
        },
      },
      configurable: true,
    });
  });

  it('locks identity once and prevents switching to another participant', () => {
    expect(loadIdentityLock('draw1', 5)).toBeNull();

    const first = lockIdentity('draw1', 2, 5);
    expect(first).toEqual({ lockedGiverIndex: 2, hasSpun: false });

    // Attempting to lock to a different person for the same draw must keep index 2
    const attemptSwitch = lockIdentity('draw1', 4, 5);
    expect(attemptSwitch).toEqual({ lockedGiverIndex: 2, hasSpun: false });
    expect(loadIdentityLock('draw1', 5)).toEqual({ lockedGiverIndex: 2, hasSpun: false });
  });

  it('retains lock from cookie/sessionStorage even if localStorage is wiped', () => {
    lockIdentity('draw2', 1, 4);
    markSpinCompleted('draw2', 4);

    window.localStorage.clear();
    const restored = loadIdentityLock('draw2', 4);
    expect(restored).toEqual({ lockedGiverIndex: 1, hasSpun: true });
    // And re-hydrates localStorage automatically
    expect(window.localStorage.getItem('amigo-secreto:lock:v2:draw2')).toContain('"lockedGiverIndex":1');
  });

  it('isolates locks per draw ID', () => {
    lockIdentity('drawA', 0, 3);
    lockIdentity('drawB', 2, 3);
    expect(loadIdentityLock('drawA', 3)?.lockedGiverIndex).toBe(0);
    expect(loadIdentityLock('drawB', 3)?.lockedGiverIndex).toBe(2);
  });
});
