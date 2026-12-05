export interface SecretSantaDraw {
  version: 1;
  id: string;
  title?: string;
  participants: string[];
  /** assignment[giverIndex] = receiverIndex */
  assignment: number[];
  /** Optional household ID per participant (0 = individual / no restriction; >0 = shared household) */
  houses?: number[];
}

export interface WheelOption {
  originalIndex: number;
  name: string;
}

export interface FeasibilityResult {
  ok: boolean;
  reason?: string;
}

export type DecodeResult =
  | { ok: true; draw: SecretSantaDraw }
  | { ok: false; error: string };

const APP_KEY = 'amigo-secreto-pt-2026';
const MAGIC_0 = 0xa5;
const MAGIC_1 = 0x5a;

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let i = 0; i < length; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    while (true) {
      globalThis.crypto.getRandomValues(buf);
      if (buf[0] < limit) {
        return buf[0] % maxExclusive;
      }
    }
  }
  return Math.floor(Math.random() * maxExclusive);
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Splits user input by commas, semicolons, or newlines and normalizes whitespace.
 */
export function parseParticipantInput(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((entry) => entry.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Adds new participant names while preventing case-insensitive duplicates.
 */
export function mergeParticipants(
  existing: string[],
  incoming: string[],
): { nextList: string[]; addedCount: number; duplicates: string[] } {
  const seen = new Set(existing.map((name) => name.toLocaleLowerCase('pt-PT')));
  const nextList = [...existing];
  const duplicates: string[] = [];
  let addedCount = 0;

  for (const name of incoming) {
    const normalized = name.replace(/\s+/g, ' ').trim();
    if (!normalized) continue;
    const key = normalized.toLocaleLowerCase('pt-PT');
    if (seen.has(key)) {
      duplicates.push(normalized);
      continue;
    }
    seen.add(key);
    nextList.push(normalized);
    addedCount++;
  }

  return { nextList, addedCount, duplicates };
}

/**
 * Checks whether two participants are blocked from exchanging gifts
 * (either same person or sharing a non-zero household ID).
 */
export function isForbiddenPair(
  giverIndex: number,
  receiverIndex: number,
  houses?: number[],
): boolean {
  if (giverIndex === receiverIndex) return true;
  if (!houses) return false;
  const gHouse = houses[giverIndex] ?? 0;
  const rHouse = houses[receiverIndex] ?? 0;
  return gHouse > 0 && gHouse === rHouse;
}

/**
 * Checks if a valid Secret Santa assignment is mathematically possible
 * given the participant count and optional household groups.
 */
export function checkHouseholdFeasibility(
  count: number,
  houses?: number[],
): FeasibilityResult {
  if (!Number.isInteger(count) || count < 2) {
    return {
      ok: false,
      reason: 'Adiciona pelo menos 2 participantes para fazer o sorteio.',
    };
  }

  if (!houses || houses.length === 0) {
    return { ok: true };
  }

  const counts = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const h = houses[i] ?? 0;
    if (h > 0) {
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
  }

  const maxAllowed = Math.floor(count / 2);
  for (const [houseId, size] of counts.entries()) {
    if (size > maxAllowed) {
      const others = count - size;
      return {
        ok: false,
        reason: `A Casa ${houseId} tem ${size} pessoas, mas só existem ${others} pessoas fora dela. Adiciona mais participantes noutras casas ou separa parte do grupo.`,
      };
    }
  }

  return { ok: true };
}

/**
 * Validates that `assignment` is a bijection of [0..count-1] with zero self-draws
 * and zero same-household pairs.
 */
export function isValidDerangement(
  assignment: number[],
  count: number,
  houses?: number[],
): boolean {
  if (!Array.isArray(assignment) || count < 2 || assignment.length !== count) {
    return false;
  }
  const seen = new Set<number>();
  for (let i = 0; i < count; i++) {
    const target = assignment[i];
    if (!Number.isInteger(target) || target < 0 || target >= count) {
      return false;
    }
    if (isForbiddenPair(i, target, houses)) {
      return false;
    }
    if (seen.has(target)) {
      return false;
    }
    seen.add(target);
  }
  return seen.size === count;
}

/**
 * Generates a random valid Secret Santa assignment:
 * every participant gives 1 gift, receives 1 gift, never draws themselves,
 * and never draws anyone from the same household (`houses[i] > 0 && houses[i] === houses[j]`).
 */
export function generateDerangement(count: number, houses?: number[]): number[] {
  const feasibility = checkHouseholdFeasibility(count, houses);
  if (!feasibility.ok) {
    throw new Error(feasibility.reason ?? 'Não é possível gerar este sorteio.');
  }

  const normalizedHouses =
    houses && houses.length === count ? houses.map((h) => (h > 0 ? Math.trunc(h) : 0)) : undefined;
  const hasAnyHouse = normalizedHouses?.some((h) => h > 0) ?? false;

  if (!hasAnyHouse) {
    const indices = Array.from({ length: count }, (_, i) => i);
    for (let attempt = 0; attempt < 256; attempt++) {
      shuffleInPlace(indices);
      if (isValidDerangement(indices, count)) {
        return [...indices];
      }
    }
    // Guaranteed single-cycle fallback (Sattolo's algorithm)
    const sattolo = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = randomInt(i);
      const tmp = sattolo[i];
      sattolo[i] = sattolo[j];
      sattolo[j] = tmp;
    }
    return sattolo;
  }

  // Randomized MRV backtracking solver for household-constrained multipartite graphs
  const allowedByGiver: number[][] = Array.from({ length: count }, (_, g) => {
    const list: number[] = [];
    for (let r = 0; r < count; r++) {
      if (!isForbiddenPair(g, r, normalizedHouses)) {
        list.push(r);
      }
    }
    return list;
  });

  // Sort givers so most constrained (largest households) are placed first, with randomized tie-breaking
  const giverOrder = Array.from({ length: count }, (_, i) => i);
  shuffleInPlace(giverOrder);
  giverOrder.sort((a, b) => allowedByGiver[a].length - allowedByGiver[b].length);

  const assignment = new Array<number>(count).fill(-1);
  const usedReceiver = new Array<boolean>(count).fill(false);

  const backtrack = (step: number): boolean => {
    if (step === count) {
      return true;
    }

    // Dynamic MRV among remaining unassigned givers to avoid dead ends even on tight partitions
    let bestPos = step;
    let bestChoices: number[] | null = null;

    for (let p = step; p < count; p++) {
      const g = giverOrder[p];
      const choices = allowedByGiver[g].filter((r) => !usedReceiver[r]);
      if (choices.length === 0) {
        return false;
      }
      if (bestChoices === null || choices.length < bestChoices.length) {
        bestChoices = choices;
        bestPos = p;
        if (choices.length === 1) break;
      }
    }

    // Swap chosen giver into `step`
    const chosenGiver = giverOrder[bestPos];
    giverOrder[bestPos] = giverOrder[step];
    giverOrder[step] = chosenGiver;

    const candidates = shuffleInPlace(bestChoices!);
    for (const r of candidates) {
      assignment[chosenGiver] = r;
      usedReceiver[r] = true;
      if (backtrack(step + 1)) {
        return true;
      }
      usedReceiver[r] = false;
      assignment[chosenGiver] = -1;
    }

    // Restore order on backtrack
    giverOrder[bestPos] = giverOrder[step];
    giverOrder[step] = chosenGiver;
    return false;
  };

  if (!backtrack(0) || !isValidDerangement(assignment, count, normalizedHouses)) {
    throw new Error('Não foi possível encontrar uma combinação válida para estas casas.');
  }

  return assignment;
}

function fnv1a32(data: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createKeystream(salt: Uint8Array, length: number): Uint8Array {
  const keyBytes = new TextEncoder().encode(APP_KEY);
  const seedInput = new Uint8Array(salt.length + keyBytes.length);
  seedInput.set(salt, 0);
  seedInput.set(keyBytes, salt.length);

  let state = fnv1a32(seedInput) || 0x9e3779b9;
  const stream = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    stream[i] = (state >>> ((i % 4) * 8)) & 0xff;
  }
  return stream;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(str)) {
    return null;
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function checksum16(bytes: Uint8Array): number {
  const h = fnv1a32(bytes);
  return ((h >>> 16) ^ (h & 0xffff)) & 0xffff;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function createDraw(
  participants: string[],
  title?: string,
  houses?: number[],
): {
  draw: SecretSantaDraw;
  token: string;
} {
  const cleaned = mergeParticipants([], participants).nextList;
  if (cleaned.length < 2) {
    throw new Error('Adiciona pelo menos 2 participantes diferentes.');
  }

  let normalizedHouses: number[] | undefined;
  if (houses && houses.length === participants.length) {
    // Align houses with deduplicated participant list by first occurrence
    const seen = new Set<string>();
    const aligned: number[] = [];
    for (let i = 0; i < participants.length; i++) {
      const normalizedName = participants[i].replace(/\s+/g, ' ').trim();
      if (!normalizedName) continue;
      const key = normalizedName.toLocaleLowerCase('pt-PT');
      if (seen.has(key)) continue;
      seen.add(key);
      const h = houses[i] ?? 0;
      aligned.push(Number.isInteger(h) && h > 0 ? h : 0);
    }
    if (aligned.some((h) => h > 0)) {
      normalizedHouses = aligned;
    }
  }

  const assignment = generateDerangement(cleaned.length, normalizedHouses);
  const salt = randomBytes(4);
  const trimmedTitle = title?.trim() || undefined;

  const draw: SecretSantaDraw = {
    version: 1,
    id: bytesToHex(salt),
    title: trimmedTitle,
    participants: cleaned,
    assignment,
    houses: normalizedHouses,
  };

  const token = encodeDrawToken(draw, salt);
  return { draw, token };
}

export function encodeDrawToken(draw: SecretSantaDraw, customSalt?: Uint8Array): string {
  const salt = customSalt ?? randomBytes(4);
  const payloadObj: { v: 1; t?: string; p: string[]; m: number[]; h?: number[] } = {
    v: 1,
    p: draw.participants,
    m: draw.assignment,
  };
  if (draw.title) {
    payloadObj.t = draw.title;
  }
  if (draw.houses && draw.houses.some((h) => h > 0)) {
    payloadObj.h = draw.houses;
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const chk = checksum16(jsonBytes);

  const plain = new Uint8Array(4 + jsonBytes.length);
  plain[0] = MAGIC_0;
  plain[1] = MAGIC_1;
  plain[2] = (chk >>> 8) & 0xff;
  plain[3] = chk & 0xff;
  plain.set(jsonBytes, 4);

  const stream = createKeystream(salt, plain.length);
  const output = new Uint8Array(salt.length + plain.length);
  output.set(salt, 0);
  for (let i = 0; i < plain.length; i++) {
    output[salt.length + i] = plain[i] ^ stream[i];
  }

  return toBase64Url(output);
}

export function decodeDrawToken(token: string): DecodeResult {
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, error: 'O link não contém nenhum sorteio.' };
  }

  const raw = fromBase64Url(trimmed);
  if (!raw || raw.length < 10) {
    return { ok: false, error: 'Este link parece incompleto ou inválido.' };
  }

  const salt = raw.slice(0, 4);
  const cipher = raw.slice(4);
  const stream = createKeystream(salt, cipher.length);
  const plain = new Uint8Array(cipher.length);
  for (let i = 0; i < cipher.length; i++) {
    plain[i] = cipher[i] ^ stream[i];
  }

  if (plain[0] !== MAGIC_0 || plain[1] !== MAGIC_1) {
    return { ok: false, error: 'Não foi possível ler este link de Amigo Secreto.' };
  }

  const expectedChk = (plain[2] << 8) | plain[3];
  const jsonBytes = plain.slice(4);
  if (checksum16(jsonBytes) !== expectedChk) {
    return { ok: false, error: 'O link está corrompido ou foi cortado ao copiar.' };
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as {
      v?: number;
      t?: unknown;
      p?: unknown;
      m?: unknown;
      h?: unknown;
    };

    if (
      parsed.v !== 1 ||
      !Array.isArray(parsed.p) ||
      !Array.isArray(parsed.m) ||
      parsed.p.some((x) => typeof x !== 'string' || !x.trim())
    ) {
      return { ok: false, error: 'Os dados do sorteio neste link são inválidos.' };
    }

    let houses: number[] | undefined;
    if (parsed.h !== undefined) {
      if (
        !Array.isArray(parsed.h) ||
        parsed.h.length !== parsed.p.length ||
        parsed.h.some((x) => typeof x !== 'number' || !Number.isInteger(x) || x < 0)
      ) {
        return { ok: false, error: 'As regras de casa neste link são inválidas.' };
      }
      houses = parsed.h as number[];
    }

    if (!isValidDerangement(parsed.m as number[], parsed.p.length, houses)) {
      return { ok: false, error: 'Os dados do sorteio neste link são inválidos.' };
    }

    return {
      ok: true,
      draw: {
        version: 1,
        id: bytesToHex(salt),
        title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t.trim() : undefined,
        participants: parsed.p,
        assignment: parsed.m as number[],
        houses,
      },
    };
  } catch {
    return { ok: false, error: 'Não foi possível decifrar os dados do sorteio.' };
  }
}

export function extractTokenFromLocation(search: string, hash: string): string | null {
  if (search) {
    const params = new URLSearchParams(search);
    const s = params.get('s');
    if (s) return s;
  }
  if (hash) {
    const cleanedHash = hash.startsWith('#') ? hash.slice(1) : hash;
    const params = new URLSearchParams(cleanedHash);
    const s = params.get('s');
    if (s) return s;
  }
  return null;
}

export function buildShareUrl(origin: string, pathname: string, token: string): string {
  const basePath = pathname || '/';
  return `${origin}${basePath}?s=${token}`;
}

/**
 * Returns the list of eligible names on the roulette wheel for `giverIndex`
 * (excluding `giverIndex` AND anyone from the same household),
 * plus the excluded household members' names and the exact target slice index.
 */
export function getWheelOptionsForGiver(
  draw: SecretSantaDraw,
  giverIndex: number,
): {
  options: WheelOption[];
  targetSliceIndex: number;
  receiverName: string;
  excludedHouseholdNames: string[];
} {
  if (giverIndex < 0 || giverIndex >= draw.participants.length) {
    throw new Error('Participante inválido.');
  }

  const receiverIndex = draw.assignment[giverIndex];
  if (isForbiddenPair(giverIndex, receiverIndex, draw.houses)) {
    throw new Error('Erro de integridade: par proibido detetado no sorteio.');
  }

  const options: WheelOption[] = [];
  const excludedHouseholdNames: string[] = [];
  let targetSliceIndex = -1;

  for (let i = 0; i < draw.participants.length; i++) {
    if (i === giverIndex) continue;
    if (isForbiddenPair(giverIndex, i, draw.houses)) {
      excludedHouseholdNames.push(draw.participants[i]);
      continue;
    }
    if (i === receiverIndex) {
      targetSliceIndex = options.length;
    }
    options.push({
      originalIndex: i,
      name: draw.participants[i],
    });
  }

  if (targetSliceIndex === -1) {
    throw new Error('Destinatário não encontrado na roleta.');
  }

  return {
    options,
    targetSliceIndex,
    receiverName: draw.participants[receiverIndex],
    excludedHouseholdNames,
  };
}

/**
 * Computes the final clockwise rotation (in degrees) so `targetSliceIndex` lands
 * directly under the 12 o'clock pointer after `extraSpins` full turns.
 * `jitter` should be in [-0.22, 0.22] (fraction of slice angle) for safe visual variety.
 */
export function computeTargetRotation(
  currentRotation: number,
  targetSliceIndex: number,
  totalSlices: number,
  extraSpins = 6,
  jitter = 0,
): number {
  if (totalSlices <= 0) return currentRotation;
  const sliceAngle = 360 / totalSlices;
  const clampedJitter = Math.max(-0.22, Math.min(0.22, jitter));
  const sliceCenter = targetSliceIndex * sliceAngle + sliceAngle / 2 + clampedJitter * sliceAngle;

  const targetMod = ((360 - (sliceCenter % 360)) + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  const deltaMod = ((targetMod - currentMod) + 360) % 360;

  return currentRotation + extraSpins * 360 + deltaMod;
}

/**
 * Given a clockwise wheel rotation in degrees, returns which slice index is currently
 * under the 12 o'clock pointer.
 */
export function getSliceIndexAtPointer(rotation: number, totalSlices: number): number {
  if (totalSlices <= 0) return 0;
  const sliceAngle = 360 / totalSlices;
  const angleAtPointer = (((-rotation) % 360) + 360) % 360;
  return Math.floor(angleAtPointer / sliceAngle) % totalSlices;
}
