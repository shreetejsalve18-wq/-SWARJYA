import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PERMANENT_UID = 'perm_shreetej';
const PERMANENT_USERNAME = 'shreetej';
const PERMANENT_EMAIL = 'shreetejsalve18@gmail.com';
const PERMANENT_PLAYER_ID = 'MAR-SHREETEJ';
const PERMANENT_DISPLAY_NAME = 'Shreetej';

// Session signing secret held in env or in-memory fallback (never stored in files)
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

// Fixed server-side store directory outside client bundle
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'player_accounts.json');

interface StoredAccount {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  playerId: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  saveData: Record<string, unknown> | null;
  campaignStrategy: Record<string, unknown> | null;
  sandboxStrategy: Record<string, unknown> | null;
}

interface AccountStore {
  accounts: Record<string, StoredAccount>;
  usernameToUid: Record<string, string>;
  emailToUid: Record<string, string>;
}

interface VerifiedSession {
  uid: string;
  username: string;
}

type AuthenticatedRequest = Request & { authUser?: VerifiedSession };

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > 14) return null;
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 500).map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = stripUnsafeKeys(v, depth + 1);
    }
    return out;
  }
  return null;
}

function ensureStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function createEmptyStore(): AccountStore {
  return {
    accounts: {},
    usernameToUid: {},
    emailToUid: {},
  };
}

function loadStore(): AccountStore {
  ensureStoreDir();
  if (!fs.existsSync(STORE_PATH)) {
    return createEmptyStore();
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountStore>;
    return {
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      usernameToUid:
        parsed.usernameToUid && typeof parsed.usernameToUid === 'object' ? parsed.usernameToUid : {},
      emailToUid: parsed.emailToUid && typeof parsed.emailToUid === 'object' ? parsed.emailToUid : {},
    };
  } catch {
    return createEmptyStore();
  }
}

function saveStore(store: AccountStore): void {
  ensureStoreDir();
  const tmpPath = path.resolve(DATA_DIR, `player_accounts.${process.pid}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareSecret(input: string, envSecret: string): boolean {
  const a = crypto.createHash('sha256').update(input, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envSecret, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(uid: string, username: string): string {
  const payloadObj = {
    uid,
    username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token: string): VerifiedSession | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  if (!payloadB64 || !sigB64) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_KEY)
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      uid?: unknown;
      username?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return { uid: parsed.uid, username: parsed.username };
  } catch {
    return null;
  }
}

function getEnvPermanentPasscode(): string {
  const raw = process.env.PERMANENT_PLAYER_PASSCODE;
  return typeof raw === 'string' ? raw.trim() : '';
}

function isPermanentClaimed(store: AccountStore): boolean {
  const acc = store.accounts[PERMANENT_UID];
  return Boolean(acc && acc.passwordHash && acc.passwordHash.includes(':'));
}

function formatPublicAccount(acc: StoredAccount) {
  return {
    profile: {
      uid: acc.uid,
      username: acc.username,
      displayName: acc.displayName,
      email: acc.email,
      playerId: acc.playerId,
    },
    saveData: acc.saveData,
    campaignStrategy: acc.campaignStrategy,
    sandboxStrategy: acc.sandboxStrategy,
  };
}

function requireBearerAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.authUser = verified;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/auth/permanent-status', (_req: Request, res: Response) => {
    const store = loadStore();
    const envConfigured = getEnvPermanentPasscode().length >= 6;
    res.json({
      username: PERMANENT_USERNAME,
      claimed: envConfigured || isPermanentClaimed(store),
      envConfigured,
    });
  });

  app.post('/api/auth/claim-permanent', (req: Request, res: Response) => {
    const store = loadStore();
    const envPass = getEnvPermanentPasscode();
    if (envPass.length >= 6 || isPermanentClaimed(store)) {
      res.status(409).json({ error: 'Permanent warrior account is already claimed. Use Player Login.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const now = new Date().toISOString();
    const existing = store.accounts[PERMANENT_UID];
    const acc: StoredAccount = {
      uid: PERMANENT_UID,
      username: PERMANENT_USERNAME,
      displayName: PERMANENT_DISPLAY_NAME,
      email: PERMANENT_EMAIL,
      playerId: PERMANENT_PLAYER_ID,
      passwordHash: hashPasswordScrypt(password),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      saveData: existing?.saveData ?? null,
      campaignStrategy: existing?.campaignStrategy ?? null,
      sandboxStrategy: existing?.sandboxStrategy ?? null,
    };

    store.accounts[PERMANENT_UID] = acc;
    store.usernameToUid[PERMANENT_USERNAME.toLowerCase()] = PERMANENT_UID;
    store.emailToUid[PERMANENT_EMAIL.toLowerCase()] = PERMANENT_UID;
    saveStore(store);

    const token = signSessionToken(acc.uid, acc.username);
    res.status(201).json({
      token,
      ...formatPublicAccount(acc),
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawEmail = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3-24 characters using letters, numbers, or underscores.',
      });
      return;
    }
    if (rawEmail.length < 5 || rawEmail.length > 160 || !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const store = loadStore();
    const uKey = rawUsername.toLowerCase();
    const eKey = rawEmail.toLowerCase();

    if (uKey === PERMANENT_USERNAME || store.usernameToUid[uKey]) {
      res.status(409).json({ error: 'That username is already registered.' });
      return;
    }
    if (eKey === PERMANENT_EMAIL || store.emailToUid[eKey]) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const uid = `srv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = new Date().toISOString();
    const acc: StoredAccount = {
      uid,
      username: rawUsername,
      displayName: rawUsername,
      email: rawEmail,
      playerId: `MAR-${uid.slice(4, 12).toUpperCase()}`,
      passwordHash: hashPasswordScrypt(password),
      createdAt: now,
      updatedAt: now,
      saveData: null,
      campaignStrategy: null,
      sandboxStrategy: null,
    };

    store.accounts[uid] = acc;
    store.usernameToUid[uKey] = uid;
    store.emailToUid[eKey] = uid;
    saveStore(store);

    const token = signSessionToken(acc.uid, acc.username);
    res.status(201).json({
      token,
      ...formatPublicAccount(acc),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawIdentifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!rawIdentifier || !password) {
      res.status(400).json({ error: 'Please enter both username/email and password.' });
      return;
    }

    const store = loadStore();
    const idKey = rawIdentifier.toLowerCase();
    const isPermanentAttempt =
      idKey === PERMANENT_USERNAME || idKey === PERMANENT_EMAIL;

    // 1. Permanent shreetej account handling (env secret overrides any claimed hash)
    if (isPermanentAttempt) {
      const envPass = getEnvPermanentPasscode();
      if (envPass.length >= 6) {
        if (!timingSafeCompareSecret(password, envPass)) {
          res.status(401).json({ error: 'Invalid username or password.' });
          return;
        }
        const now = new Date().toISOString();
        const existing = store.accounts[PERMANENT_UID];
        const acc: StoredAccount = {
          uid: PERMANENT_UID,
          username: PERMANENT_USERNAME,
          displayName: PERMANENT_DISPLAY_NAME,
          email: PERMANENT_EMAIL,
          playerId: PERMANENT_PLAYER_ID,
          passwordHash: existing?.passwordHash || '',
          createdAt: existing?.createdAt || now,
          updatedAt: now,
          saveData: existing?.saveData ?? null,
          campaignStrategy: existing?.campaignStrategy ?? null,
          sandboxStrategy: existing?.sandboxStrategy ?? null,
        };
        store.accounts[PERMANENT_UID] = acc;
        store.usernameToUid[PERMANENT_USERNAME] = PERMANENT_UID;
        store.emailToUid[PERMANENT_EMAIL] = PERMANENT_UID;
        saveStore(store);
        const token = signSessionToken(acc.uid, acc.username);
        res.json({ token, ...formatPublicAccount(acc) });
        return;
      }

      const permAcc = store.accounts[PERMANENT_UID];
      if (!permAcc || !permAcc.passwordHash) {
        res.status(403).json({
          error: 'Permanent login "shreetej" is not activated yet. Set your permanent password in the activation box above.',
          code: 'auth/permanent-unclaimed',
        });
        return;
      }
      if (!verifyPasswordScrypt(password, permAcc.passwordHash)) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      const token = signSessionToken(permAcc.uid, permAcc.username);
      res.json({ token, ...formatPublicAccount(permAcc) });
      return;
    }

    // 2. Standard server-backed user accounts
    const targetUid = rawIdentifier.includes('@')
      ? store.emailToUid[idKey]
      : store.usernameToUid[idKey];
    const acc = targetUid ? store.accounts[targetUid] : undefined;
    if (!acc || !acc.passwordHash || !verifyPasswordScrypt(password, acc.passwordHash)) {
      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }

    const token = signSessionToken(acc.uid, acc.username);
    res.json({ token, ...formatPublicAccount(acc) });
  });

  app.get('/api/auth/me', requireBearerAuth, (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser?.uid;
    const store = loadStore();
    const acc = uid ? store.accounts[uid] : undefined;
    if (!acc) {
      res.status(404).json({ error: 'Player account not found.' });
      return;
    }
    res.json(formatPublicAccount(acc));
  });

  app.get('/api/player/state', requireBearerAuth, (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser?.uid;
    const store = loadStore();
    const acc = uid ? store.accounts[uid] : undefined;
    if (!acc) {
      res.status(404).json({ error: 'Player account not found.' });
      return;
    }
    res.json(formatPublicAccount(acc));
  });

  app.put('/api/player/state', requireBearerAuth, (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser?.uid;
    const store = loadStore();
    const acc = uid ? store.accounts[uid] : undefined;
    if (!acc) {
      res.status(404).json({ error: 'Player account not found.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid state payload.' });
      return;
    }

    if (body.saveData && typeof body.saveData === 'object') {
      acc.saveData = stripUnsafeKeys(body.saveData) as Record<string, unknown>;
    }
    if (body.campaignStrategy && typeof body.campaignStrategy === 'object') {
      acc.campaignStrategy = stripUnsafeKeys(body.campaignStrategy) as Record<string, unknown>;
    }
    if (body.sandboxStrategy && typeof body.sandboxStrategy === 'object') {
      acc.sandboxStrategy = stripUnsafeKeys(body.sandboxStrategy) as Record<string, unknown>;
    }
    acc.updatedAt = new Date().toISOString();
    store.accounts[acc.uid] = acc;
    saveStore(store);

    res.json({ ok: true, updatedAt: acc.updatedAt });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Swarajya server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
