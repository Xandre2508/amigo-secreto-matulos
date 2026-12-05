import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  computeTargetRotation,
  createDraw,
  decodeDrawToken,
  extractTokenFromLocation,
  generateDerangement,
  getSliceIndexAtPointer,
  getWheelOptionsForGiver,
  isValidDerangement,
  mergeParticipants,
  parseParticipantInput,
} from './secretSanta';

describe('participant parsing and deduplication', () => {
  it('splits names by commas, semicolons, and newlines while trimming spaces', () => {
    expect(parseParticipantInput(' Alexandre ,  Maria;\nJoão  Silva\n\nInês ')).toEqual([
      'Alexandre',
      'Maria',
      'João Silva',
      'Inês',
    ]);
  });

  it('prevents duplicate names case-insensitively with Portuguese accents', () => {
    const res = mergeParticipants(['Alexandre', 'João'], ['alexandre', 'JOÃO', 'Inês', 'inês']);
    expect(res.nextList).toEqual(['Alexandre', 'João', 'Inês']);
    expect(res.addedCount).toBe(1);
    expect(res.duplicates).toEqual(['alexandre', 'JOÃO', 'inês']);
  });
});

describe('derangement guarantee (nobody draws themselves)', () => {
  it('throws when fewer than 2 participants', () => {
    expect(() => generateDerangement(1)).toThrow();
    expect(() => generateDerangement(0)).toThrow();
  });

  it('never assigns anyone to themselves across hundreds of draws', () => {
    const sizes = [2, 3, 4, 5, 8, 15, 25];
    for (const n of sizes) {
      for (let run = 0; run < 100; run++) {
        const assignment = generateDerangement(n);
        expect(isValidDerangement(assignment, n)).toBe(true);
        for (let i = 0; i < n; i++) {
          expect(assignment[i]).not.toBe(i);
        }
      }
    }
  });
});

describe('URL token encoding and decoding', () => {
  it('round-trips Portuguese names, accents, and event title', () => {
    const participants = ['Alexandre', 'Inês', 'João', 'Cláudio', 'Beatriz'];
    const { draw, token } = createDraw(participants, 'Natal em Família 2026 🎄');

    const decoded = decodeDrawToken(token);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.draw.participants).toEqual(participants);
    expect(decoded.draw.title).toBe('Natal em Família 2026 🎄');
    expect(decoded.draw.assignment).toEqual(draw.assignment);
    expect(isValidDerangement(decoded.draw.assignment, participants.length)).toBe(true);
  });

  it('rejects empty, malformed, or truncated tokens cleanly', () => {
    expect(decodeDrawToken('').ok).toBe(false);
    expect(decodeDrawToken('abc123').ok).toBe(false);

    const { token } = createDraw(['Alexandre', 'Maria', 'Pedro']);
    const truncated = token.slice(0, -4);
    expect(decodeDrawToken(truncated).ok).toBe(false);

    const tampered = `${token.slice(0, -2)}XX`;
    expect(decodeDrawToken(tampered).ok).toBe(false);
  });

  it('extracts token from both query string and hash fallback', () => {
    const url = buildShareUrl('https://amigo.pt', '/', 'tok_123');
    expect(url).toBe('https://amigo.pt/?s=tok_123');
    expect(extractTokenFromLocation('?s=tok_123', '')).toBe('tok_123');
    expect(extractTokenFromLocation('', '#s=tok_123')).toBe('tok_123');
  });
});

describe('roulette wheel options and rotation alignment', () => {
  it('excludes the giver from wheel options and points to the assigned receiver', () => {
    const participants = ['Alexandre', 'Maria', 'João', 'Ana'];
    const { draw } = createDraw(participants);

    for (let giver = 0; giver < participants.length; giver++) {
      const { options, targetSliceIndex, receiverName } = getWheelOptionsForGiver(draw, giver);
      expect(options).toHaveLength(participants.length - 1);
      expect(options.some((opt) => opt.originalIndex === giver)).toBe(false);
      expect(options.some((opt) => opt.name === participants[giver])).toBe(false);
      expect(options[targetSliceIndex].name).toBe(receiverName);
      expect(receiverName).not.toBe(participants[giver]);
    }
  });

  it('computes final rotation that always lands on targetSliceIndex under pointer', () => {
    const sliceCounts = [1, 2, 3, 5, 8, 12, 19];
    const startRotations = [0, 37.5, 412, 1945.8];
    const jitters = [-0.22, -0.1, 0, 0.15, 0.22];

    for (const total of sliceCounts) {
      for (const startRot of startRotations) {
        for (let target = 0; target < total; target++) {
          for (const jitter of jitters) {
            const finalRot = computeTargetRotation(startRot, target, total, 6, jitter);
            expect(finalRot).toBeGreaterThan(startRot + 5 * 360);
            expect(getSliceIndexAtPointer(finalRot, total)).toBe(target);
          }
        }
      }
    }
  });
});
