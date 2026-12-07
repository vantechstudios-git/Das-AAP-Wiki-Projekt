import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import {
  AccountCredentialSummary,
  AuthStatusResponse,
  findKollektivAccount,
  KOLLEKTIV_ACCOUNTS,
  WikiUser,
} from '@/types/auth';

export interface StoredCredentialRecord {
  username: string;
  passwordHash: string; // "<saltHex>:<scryptHex>"
  updatedAt: string;
  updatedBy: string;
}

export interface CredentialStoreFile {
  version: 1;
  credentials: Record<string, StoredCredentialRecord>;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface SessionPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'aap_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'kollektiv-auth.json');
const SECRET_PATH = path.resolve(DATA_DIR, '.session-secret');

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 8;

const globalState = globalThis as typeof globalThis & {
  __aapSessionSecret?: string;
  __aapAuthStoreCache?: CredentialStoreFile;
  __aapLoginRateLimits?: Map<string, RateLimitEntry>;
};

function ensureStorePathSafe(targetPath: string = STORE_PATH): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ungültiger Speicherpfad für Authentifizierungsdaten.');
  }
  return resolved;
}

function getSessionSecret(): string {
  const envSecret = process.env.AAP_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (globalState.__aapSessionSecret) {
    return globalState.__aapSessionSecret;
  }

  const safeSecretPath = ensureStorePathSafe(SECRET_PATH);
  try {
    if (fs.existsSync(safeSecretPath)) {
      const existing = fs.readFileSync(safeSecretPath, 'utf8').trim();
      if (existing.length >= 32) {
        globalState.__aapSessionSecret = existing;
        return existing;
      }
    }
  } catch {
    // Fallback to generating a fresh secret
  }

  const generated = crypto.randomBytes(32).toString('hex');
  globalState.__aapSessionSecret = generated;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    fs.writeFileSync(safeSecretPath, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // In-memory secret still works on read-only systems
  }

  return generated;
}

export function getConfiguredEnvPasscode(): string | null {
  const raw = process.env.AAP_ADMIN_PASSCODE?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function loadStore(): CredentialStoreFile {
  if (globalState.__aapAuthStoreCache) {
    return globalState.__aapAuthStoreCache;
  }

  const safePath = ensureStorePathSafe();
  try {
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf8');
      const parsed = JSON.parse(raw) as CredentialStoreFile;
      if (parsed && parsed.version === 1 && parsed.credentials && typeof parsed.credentials === 'object') {
        globalState.__aapAuthStoreCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to empty store if unreadable
  }

  const empty: CredentialStoreFile = { version: 1, credentials: {} };
  globalState.__aapAuthStoreCache = empty;
  return empty;
}

function saveStore(store: CredentialStoreFile): void {
  globalState.__aapAuthStoreCache = store;
  const safePath = ensureStorePathSafe();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const tempPath = ensureStorePathSafe(
      path.resolve(DATA_DIR, `kollektiv-auth.${crypto.randomBytes(6).toString('hex')}.tmp`)
    );
    fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, safePath);
  } catch {
    // Keep in-memory cache functional even on read-only hosting filesystems
  }
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string') {
    return 'Passwort muss ein gültiger Text sein.';
  }
  if (password.length < 8) {
    return 'Das Passwort muss mindestens 8 Zeichen lang sein.';
  }
  if (password.length > 128) {
    return 'Das Passwort darf maximal 128 Zeichen lang sein.';
  }
  return null;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, storedHex] = parts;
  if (!salt || !storedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const candidateDigest = crypto.createHash('sha256').update(password, 'utf8').digest();
  const targetDigest = crypto.createHash('sha256').update(envPasscode, 'utf8').digest();
  return crypto.timingSafeEqual(candidateDigest, targetDigest);
}

export function getAuthStatus(): AuthStatusResponse {
  const store = loadStore();
  const envPasscode = getConfiguredEnvPasscode();
  const hasAnySaved = Object.keys(store.credentials).length > 0;

  const accounts: AccountCredentialSummary[] = KOLLEKTIV_ACCOUNTS.map((acc) => {
    const rec = store.credentials[acc.username];
    return {
      username: acc.username,
      displayName: acc.displayName,
      title: acc.title,
      hasPassword: Boolean(rec && rec.passwordHash),
      updatedAt: rec?.updatedAt,
      updatedBy: rec?.updatedBy,
    };
  });

  return {
    serverAuthAvailable: true,
    initialized: hasAnySaved,
    hasEnvPasscode: Boolean(envPasscode),
    accounts,
  };
}

const SCRYPT_HASH_REGEX = /^[a-f0-9]{32}:[a-f0-9]{128}$/i;

export function exportAuthCredentialsBackup(): CredentialStoreFile {
  const store = loadStore();
  return structuredClone(store);
}

export function importAuthCredentialsBackup(
  input: unknown
): { ok: true; count: number } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Ungültige Zugangsdaten-Struktur im Backup.' };
  }
  const raw = input as { version?: unknown; credentials?: unknown };
  if (raw.version !== 1 || !raw.credentials || typeof raw.credentials !== 'object' || Array.isArray(raw.credentials)) {
    return { ok: false, error: 'Nicht unterstützte Version der Zugangsdaten im Backup.' };
  }

  const nextCredentials: Record<string, StoredCredentialRecord> = {};
  const entries = Object.entries(raw.credentials as Record<string, unknown>);
  for (const [key, value] of entries) {
    const account = findKollektivAccount(key);
    if (!account) continue;
    if (!value || typeof value !== 'object') {
      return { ok: false, error: `Ungültiger Passwort-Eintrag für ${account.username}.` };
    }
    const rec = value as Partial<StoredCredentialRecord>;
    if (typeof rec.passwordHash !== 'string' || !SCRYPT_HASH_REGEX.test(rec.passwordHash.trim())) {
      return { ok: false, error: `Ungültiges Passwort-Hash-Format für ${account.username}.` };
    }
    nextCredentials[account.username] = {
      username: account.username,
      passwordHash: rec.passwordHash.trim(),
      updatedAt:
        typeof rec.updatedAt === 'string' && rec.updatedAt.trim()
          ? rec.updatedAt
          : new Date().toISOString(),
      updatedBy:
        typeof rec.updatedBy === 'string' && rec.updatedBy.trim()
          ? rec.updatedBy
          : 'Backup-Import',
    };
  }

  saveStore({
    version: 1,
    credentials: nextCredentials,
  });

  return { ok: true, count: Object.keys(nextCredentials).length };
}

export function bootstrapFirstAdminAccount(
  usernameInput: string,
  passwordInput: string
): { ok: true; user: WikiUser; token: string; status: AuthStatusResponse } | { ok: false; statusCode: number; error: string } {
  if (getConfiguredEnvPasscode()) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Die Erst-Einrichtung ist gesperrt, da ein Server-Passcode konfiguriert ist.',
    };
  }

  const store = loadStore();
  if (Object.keys(store.credentials).length > 0) {
    return {
      ok: false,
      statusCode: 409,
      error: 'Die Konten wurden bereits initialisiert. Bitte melde dich regulär an.',
    };
  }

  const account = findKollektivAccount(usernameInput);
  if (!account) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Unbekannter Kollektiv-Username.',
    };
  }

  const passwordError = validatePasswordStrength(passwordInput);
  if (passwordError) {
    return {
      ok: false,
      statusCode: 400,
      error: passwordError,
    };
  }

  const now = new Date().toISOString();
  store.credentials[account.username] = {
    username: account.username,
    passwordHash: hashPassword(passwordInput),
    updatedAt: now,
    updatedBy: account.username,
  };
  saveStore(store);

  const token = issueSessionToken(account);
  return {
    ok: true,
    user: account,
    token,
    status: getAuthStatus(),
  };
}

export function checkRateLimit(rateKey: string): boolean {
  if (!globalState.__aapLoginRateLimits) {
    globalState.__aapLoginRateLimits = new Map<string, RateLimitEntry>();
  }
  const now = Date.now();
  const entry = globalState.__aapLoginRateLimits.get(rateKey);
  if (!entry || now > entry.resetAt) {
    return true;
  }
  return entry.count < RATE_LIMIT_MAX_ATTEMPTS;
}

export function recordFailedAttempt(rateKey: string): void {
  if (!globalState.__aapLoginRateLimits) {
    globalState.__aapLoginRateLimits = new Map<string, RateLimitEntry>();
  }
  const now = Date.now();
  const existing = globalState.__aapLoginRateLimits.get(rateKey);
  if (!existing || now > existing.resetAt) {
    globalState.__aapLoginRateLimits.set(rateKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return;
  }
  existing.count += 1;
}

export function clearRateLimit(rateKey: string): void {
  globalState.__aapLoginRateLimits?.delete(rateKey);
}

export function authenticateKollektivUser(
  usernameInput: string,
  passwordInput: string
): { ok: true; user: WikiUser; token: string } | { ok: false; error: string } {
  const account = findKollektivAccount(usernameInput);
  if (!account || typeof passwordInput !== 'string' || passwordInput.length === 0) {
    return { ok: false, error: 'Benutzername oder Passwort ungültig.' };
  }

  const store = loadStore();
  const record = store.credentials[account.username];
  const envPasscode = getConfiguredEnvPasscode();

  if (envPasscode && (!record || account.username === 'LuYeet') && verifyEnvPasscode(passwordInput, envPasscode)) {
    return {
      ok: true,
      user: account,
      token: issueSessionToken(account),
    };
  }

  if (record && verifyPasswordHash(passwordInput, record.passwordHash)) {
    return {
      ok: true,
      user: account,
      token: issueSessionToken(account),
    };
  }

  return { ok: false, error: 'Benutzername oder Passwort ungültig.' };
}

export function setKollektivAccountPassword(
  actor: WikiUser,
  targetUsername: string,
  newPassword: string
): { ok: true; status: AuthStatusResponse } | { ok: false; statusCode: number; error: string } {
  const target = findKollektivAccount(targetUsername);
  if (!target) {
    return { ok: false, statusCode: 404, error: 'Kollektiv-Account nicht gefunden.' };
  }

  const passwordError = validatePasswordStrength(newPassword);
  if (passwordError) {
    return { ok: false, statusCode: 400, error: passwordError };
  }

  const store = loadStore();
  store.credentials[target.username] = {
    username: target.username,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
    updatedBy: actor.username,
  };
  saveStore(store);

  return { ok: true, status: getAuthStatus() };
}

export function clearKollektivAccountPassword(
  actor: WikiUser,
  targetUsername: string
): { ok: true; status: AuthStatusResponse } | { ok: false; statusCode: number; error: string } {
  const target = findKollektivAccount(targetUsername);
  if (!target) {
    return { ok: false, statusCode: 404, error: 'Kollektiv-Account nicht gefunden.' };
  }

  const store = loadStore();
  const activeUsernames = Object.keys(store.credentials);
  const envPasscode = getConfiguredEnvPasscode();

  if (target.username === actor.username && !envPasscode) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Du kannst dein eigenes aktives Passwort nicht ohne Ersatz löschen.',
    };
  }

  if (!envPasscode && activeUsernames.length <= 1 && store.credentials[target.username]) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Mindestens ein Kollektiv-Account muss ein aktives Passwort behalten.',
    };
  }

  delete store.credentials[target.username];
  saveStore(store);
  return { ok: true, status: getAuthStatus() };
}

export function issueSessionToken(user: WikiUser): string {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: user.username,
    role: 'admin',
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payloadEncoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadEncoded)
    .digest('base64url');
  return `${payloadEncoded}.${signature}`;
}

export function verifySessionToken(rawToken: string | null | undefined): WikiUser | null {
  if (!rawToken) return null;
  const token = rawToken.trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadEncoded, sigEncoded] = parts;
  if (!payloadEncoded || !sigEncoded) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(payloadEncoded)
      .digest();
    const providedSig = Buffer.from(sigEncoded, 'base64url');
    if (expectedSig.length !== providedSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, providedSig)) return null;

    const payload = JSON.parse(
      Buffer.from(payloadEncoded, 'base64url').toString('utf8')
    ) as SessionPayload;

    if (!payload || !payload.sub || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;

    const account = findKollektivAccount(payload.sub);
    return account || null;
  } catch {
    return null;
  }
}

export function verifyBearerToken(authHeader: string | null): WikiUser | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return verifySessionToken(authHeader.slice(7));
}

export function verifyRequestAuth(req: NextRequest): WikiUser | null {
  const bearerUser = verifyBearerToken(req.headers.get('authorization'));
  if (bearerUser) {
    return bearerUser;
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieToken);
}

export function isTrustedMutationRequest(req: NextRequest): boolean {
  if (req.headers.get('authorization')?.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers.get('x-requested-with') === 'AAPWiki') {
    return true;
  }
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return !origin;
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.url.startsWith('https://');
}

export function buildSessionCookieHeader(
  req: NextRequest,
  token: string,
  maxAgeSeconds: number = SESSION_TTL_SECONDS
): string {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  return parts.join('; ');
}
