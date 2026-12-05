import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  checkHouseholdFeasibility,
  computeTargetRotation,
  createDraw,
  decodeDrawToken,
  extractTokenFromLocation,
  generateDerangement,
  getSliceIndexAtPointer,
  getWheelOptionsForGiver,
  isForbiddenPair,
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

describe('derangement and household exclusion guarantees', () => {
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

  it('detects impossible household sizes (> floor(n / 2)) clearly', () => {
    // 5 people where 3 live in House 1 -> impossible because only 2 live outside House 1
    const impossible = checkHouseholdFeasibility(5, [1, 1, 1, 2, 2]);
    expect(impossible.ok).toBe(false);
    expect(impossible.reason).toContain('Casa 1');

    expect(() =>
      createDraw(['Pai', 'Mãe', 'Alexandre', 'Tio', 'Tia'], 'Natal', [1, 1, 1, 2, 2]),
    ).toThrow();
  });

  it('guarantees parents and children in the same house never draw each other, even in tight 50/50 splits', () => {
    const scenarios = [
      // 4 people: 2 houses of 2
      [1, 1, 2, 2],
      // 6 people: 2 houses of 3 (tightest possible)
      [1, 1, 1, 2, 2, 2],
      // 7 people: House 1 (3), House 2 (2), Individuals (0, 0)
      [1, 1, 1, 2, 2, 0, 0],
      // 16 people: 2 houses of 8 (stress test where naive shuffle would fail)
      [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2],
    ];

    for (const houses of scenarios) {
      expect(checkHouseholdFeasibility(houses.length, houses).ok).toBe(true);
      for (let run = 0; run < 60; run++) {
        const assignment = generateDerangement(houses.length, houses);
        expect(isValidDerangement(assignment, houses.length, houses)).toBe(true);
        for (let giver = 0; giver < houses.length; giver++) {
          expect(isForbiddenPair(giver, assignment[giver], houses)).toBe(false);
        }
      }
    }
  });
});

describe('URL token encoding and decoding', () => {
  it('round-trips Portuguese names, accents, event title, and household rules', () => {
    const participants = ['Pai', 'Mãe', 'Alexandre', 'Tio João', 'Tia Inês', 'Avó'];
    const houses = [1, 1, 1, 2, 2, 0];
    const { draw, token } = createDraw(participants, 'Natal da Família Matulos 🎄', houses);

    const decoded = decodeDrawToken(token);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.draw.participants).toEqual(participants);
    expect(decoded.draw.title).toBe('Natal da Família Matulos 🎄');
    expect(decoded.draw.houses).toEqual(houses);
    expect(decoded.draw.assignment).toEqual(draw.assignment);
    expect(isValidDerangement(decoded.draw.assignment, participants.length, houses)).toBe(true);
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
  it('excludes both the giver and their same-house family members from the wheel', () => {
    const participants = ['Pai', 'Mãe', 'Alexandre', 'Tio João', 'Tia Inês', 'Primo Pedro'];
    const houses = [1, 1, 1, 2, 2, 2];
    const { draw } = createDraw(participants, 'Família Matulos', houses);

    const alexandreWheel = getWheelOptionsForGiver(draw, 2);
    expect(alexandreWheel.options.map((o) => o.name)).toEqual([
      'Tio João',
      'Tia Inês',
      'Primo Pedro',
    ]);
    expect(alexandreWheel.excludedHouseholdNames).toEqual(['Pai', 'Mãe']);
    expect(alexandreWheel.options[alexandreWheel.targetSliceIndex].name).toBe(
      alexandreWheel.receiverName,
    );
    expect(['Tio João', 'Tia Inês', 'Primo Pedro']).toContain(alexandreWheel.receiverName);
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
