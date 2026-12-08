/**
 * Client-Side Salted-Hash Multi-Learner Auth & Transfer Code Backup Engine
 * 语影学堂 (Yǔyǐng Academy)
 *
 * Security & privacy design:
 * - Zero plaintext password storage: every account uses a unique random 16-byte salt
 *   hashed with SHA-256 (Web Crypto `crypto.subtle.digest` + FIPS 180-4 pure-TS fallback).
 * - Strict per-learner localStorage isolation: `yuying_academy_progress_u_${userId}`
 *   vs anonymous guest key `yuying_academy_progress_v1`.
 * - Portable UTF-8 Base64URL transfer code (`YYA1-...`) for moving progress across devices.
 */

import type {
  AuthSession,
  LearnerAccount,
  LearnerAvatarColor,
  LearnerProgress,
  SavedAccountSummary,
} from '../types/learning';

export const ACCOUNTS_STORAGE_KEY = 'yuying_academy_accounts_v1';
export const SESSION_STORAGE_KEY = 'yuying_academy_session_v1';
export const GUEST_PROGRESS_STORAGE_KEY = 'yuying_academy_progress_v1';

const AVATAR_PALETTE: LearnerAvatarColor[] = ['vermilion', 'lantern', 'jade', 'cobalt'];
const TRANSFER_PREFIX = 'YYA1-';

export function getProgressStorageKey(userId?: string | null): string {
  return userId ? `yuying_academy_progress_u_${userId}` : GUEST_PROGRESS_STORAGE_KEY;
}

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function generateRandomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

/**
 * Pure-TypeScript FIPS 180-4 SHA-256 fallback for insecure non-HTTPS LAN contexts
 * where `window.crypto.subtle` is disabled by browsers.
 */
function sha256PureJs(messageBytes: Uint8Array): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = messageBytes.length * 8;
  const paddedLen = Math.ceil((messageBytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(messageBytes);
  padded[messageBytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

async function hashSaltedPassword(saltHex: string, password: string): Promise<string> {
  const payload = new TextEncoder().encode(`yuying-v1:${saltHex}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    try {
      const digest = await crypto.subtle.digest('SHA-256', payload);
      return bytesToHex(new Uint8Array(digest));
    } catch {
      // Fall through to pure-JS SHA-256
    }
  }
  return sha256PureJs(payload);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loadAccounts(): LearnerAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LearnerAccount =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.displayName === 'string' &&
        typeof item.normalizedUsername === 'string' &&
        typeof item.saltHex === 'string' &&
        typeof item.passwordHashHex === 'string',
    );
  } catch {
    return [];
  }
}

function saveAccounts(accounts: LearnerAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function toSession(account: LearnerAccount): AuthSession {
  return {
    userId: account.id,
    username: account.username,
    displayName: account.displayName,
    avatarColor: account.avatarColor,
    createdAt: account.createdAt,
  };
}

function persistSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getCurrentSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed.userId !== 'string') return null;
    const accounts = loadAccounts();
    const matched = accounts.find((a) => a.id === parsed.userId);
    if (!matched) {
      persistSession(null);
      return null;
    }
    return toSession(matched);
  } catch {
    return null;
  }
}

export function listSavedAccounts(): SavedAccountSummary[] {
  return loadAccounts()
    .sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0))
    .map((acc) => ({
      id: acc.id,
      username: acc.username,
      displayName: acc.displayName,
      avatarColor: acc.avatarColor,
      lastLoginAt: acc.lastLoginAt,
    }));
}

export function getGuestStoredXp(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<LearnerProgress>;
    return typeof parsed?.xp === 'number' && parsed.xp > 0 ? Math.round(parsed.xp) : 0;
  } catch {
    return 0;
  }
}

export type AuthResult =
  | { ok: true; session: AuthSession; adoptedGuestProgress?: boolean }
  | { ok: false; errorVi: string };

export async function registerAccount(
  displayName: string,
  password: string,
  options?: { adoptGuestProgress?: boolean },
): Promise<AuthResult> {
  const cleanName = displayName.trim().replace(/\s+/g, ' ');
  if (cleanName.length < 2 || cleanName.length > 30) {
    return { ok: false, errorVi: 'Tên học viên cần từ 2 đến 30 ký tự.' };
  }
  if (password.length < 4) {
    return { ok: false, errorVi: 'Mật khẩu cần ít nhất 4 ký tự.' };
  }

  const normalized = normalizeUsername(cleanName);
  const accounts = loadAccounts();
  if (accounts.some((acc) => acc.normalizedUsername === normalized)) {
    return {
      ok: false,
      errorVi: 'Tên học viên này đã tồn tại trên thiết bị. Hãy chọn Đăng nhập hoặc dùng tên khác.',
    };
  }

  const now = Date.now();
  const saltHex = generateRandomHex(16);
  const passwordHashHex = await hashSaltedPassword(saltHex, password);
  const id = `u_${now.toString(36)}_${generateRandomHex(4)}`;
  const avatarColor = AVATAR_PALETTE[accounts.length % AVATAR_PALETTE.length];

  const account: LearnerAccount = {
    id,
    username: cleanName,
    displayName: cleanName,
    normalizedUsername: normalized,
    saltHex,
    passwordHashHex,
    avatarColor,
    createdAt: now,
    lastLoginAt: now,
  };

  // Adopt guest progress seamlessly if guest already earned XP on this device
  let adoptedGuestProgress = false;
  if (options?.adoptGuestProgress !== false && typeof window !== 'undefined') {
    try {
      const guestRaw = window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY);
      if (guestRaw) {
        const guestParsed = JSON.parse(guestRaw) as Partial<LearnerProgress>;
        if (typeof guestParsed?.xp === 'number' && guestParsed.xp > 0) {
          window.localStorage.setItem(getProgressStorageKey(account.id), guestRaw);
          window.localStorage.removeItem(GUEST_PROGRESS_STORAGE_KEY);
          adoptedGuestProgress = true;
        }
      }
    } catch {
      // Ignore malformed guest storage
    }
  }

  saveAccounts([...accounts, account]);
  const session = toSession(account);
  persistSession(session);

  return { ok: true, session, adoptedGuestProgress };
}

export async function loginAccount(username: string, password: string): Promise<AuthResult> {
  const normalized = normalizeUsername(username);
  if (!normalized) {
    return { ok: false, errorVi: 'Vui lòng nhập tên học viên.' };
  }
  if (!password) {
    return { ok: false, errorVi: 'Vui lòng nhập mật khẩu.' };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((acc) => acc.normalizedUsername === normalized);
  if (idx === -1) {
    return {
      ok: false,
      errorVi: 'Không tìm thấy tài khoản này trên thiết bị. Hãy kiểm tra lại tên hoặc tạo tài khoản mới.',
    };
  }

  const account = accounts[idx];
  const candidateHash = await hashSaltedPassword(account.saltHex, password);
  if (!timingSafeEqualHex(candidateHash, account.passwordHashHex)) {
    return { ok: false, errorVi: 'Mật khẩu chưa đúng. Vui lòng thử lại.' };
  }

  const updated: LearnerAccount = {
    ...account,
    lastLoginAt: Date.now(),
  };
  const nextAccounts = [...accounts];
  nextAccounts[idx] = updated;
  saveAccounts(nextAccounts);

  const session = toSession(updated);
  persistSession(session);
  return { ok: true, session };
}

export function logoutAccount(): void {
  persistSession(null);
}

/* ============================================================================
 * Portable Transfer Code Backup (`YYA1-...` UTF-8 Base64URL)
 * ========================================================================== */

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function exportTransferCode(
  session: AuthSession | null,
  progress: LearnerProgress,
): string {
  const payload = {
    v: 1,
    name: session?.displayName || 'Học viên Khách',
    exportedAt: Date.now(),
    progress,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return `${TRANSFER_PREFIX}${uint8ToBase64Url(bytes)}`;
}

export type ParseTransferResult =
  | { ok: true; progress: LearnerProgress; sourceName: string }
  | { ok: false; errorVi: string };

export function parseTransferCode(
  code: string,
  sanitizeProgressFn: (raw: unknown) => LearnerProgress,
): ParseTransferResult {
  const clean = code.trim().replace(/\s+/g, '');
  if (!clean) {
    return { ok: false, errorVi: 'Vui lòng dán mã sao lưu (bắt đầu bằng YYA1-).' };
  }
  if (!clean.startsWith(TRANSFER_PREFIX)) {
    return { ok: false, errorVi: 'Mã không đúng định dạng YYA1-. Hãy kiểm tra lại đoạn mã đã sao chép.' };
  }

  try {
    const encoded = clean.slice(TRANSFER_PREFIX.length);
    const bytes = base64UrlToUint8(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as {
      v?: number;
      name?: unknown;
      progress?: unknown;
    };

    if (!parsed || parsed.v !== 1 || !parsed.progress || typeof parsed.progress !== 'object') {
      return { ok: false, errorVi: 'Dữ liệu bên trong mã sao lưu không hợp lệ hoặc đã bị cắt xén.' };
    }

    const sanitized = sanitizeProgressFn(parsed.progress);
    const sourceName =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim().slice(0, 40)
        : 'Học viên';

    return { ok: true, progress: sanitized, sourceName };
  } catch {
    return {
      ok: false,
      errorVi: 'Không thể giải mã chuỗi sao lưu. Hãy chắc chắn bạn đã dán trọn vẹn mã YYA1-.',
    };
  }
}
