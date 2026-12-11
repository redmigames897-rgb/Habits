import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'habits-store.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  profileName: string;
  passwordDigest: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  lastSyncedAt: string;
}

interface StoredWorkspace {
  profile: {
    id: string;
    profileName: string;
    focusGoal: string;
    dailyTarget: number;
    avatarColor: string;
    createdAt: string;
  };
  habits: unknown[];
  routine: unknown[];
  todos: unknown[];
  reminders: unknown[];
  theme: 'light' | 'dark';
  updatedAt: string;
}

interface ServerStore {
  pepper: string;
  adminAuth?: {
    salt: string;
    hash: string;
    claimedAt: string;
  };
  users: StoredUser[];
  workspaces: Record<string, StoredWorkspace>;
}

function ensureStore(): ServerStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: ServerStore = {
      pepper: process.env.PASSWORD_PEPPER || crypto.randomBytes(32).toString('hex'),
      users: [],
      workspaces: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), { mode: 0o600 });
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerStore>;
    return {
      pepper: parsed.pepper || process.env.PASSWORD_PEPPER || crypto.randomBytes(32).toString('hex'),
      adminAuth: parsed.adminAuth,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      workspaces: parsed.workspaces && typeof parsed.workspaces === 'object' ? parsed.workspaces : {},
    };
  } catch {
    const fallback: ServerStore = {
      pepper: process.env.PASSWORD_PEPPER || crypto.randomBytes(32).toString('hex'),
      users: [],
      workspaces: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), { mode: 0o600 });
    return fallback;
  }
}

function saveStore(store: ServerStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

let store = ensureStore();

function computePasswordDigest(password: string): string {
  const activePepper = process.env.PASSWORD_PEPPER || store.pepper;
  return crypto.createHmac('sha256', activePepper).update(password).digest('hex');
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyScrypt(password: string, salt: string, storedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  exp: number;
}

function signToken(sub: string, role: 'user' | 'admin', ttlMs = 7 * 24 * 60 * 60 * 1000): string {
  const payload: TokenPayload = {
    sub,
    role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!timingSafeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || (parsed.role !== 'user' && parsed.role !== 'admin') || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

function requireRole(role: 'user' | 'admin') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = verifyToken(token);
    if (!payload || payload.role !== role) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    req.auth = payload;
    next();
  };
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // --- User Signup (Profile Name + Unique Password) ---
  app.post('/api/auth/signup', (req, res) => {
    const { profileName, password } = req.body ?? {};
    if (typeof profileName !== 'string' || profileName.trim().length < 2 || profileName.trim().length > 80) {
      res.status(400).json({ error: 'Profile name must be between 2 and 80 characters.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const digest = computePasswordDigest(password);
    const conflict = store.users.some((u) => timingSafeCompareStrings(u.passwordDigest, digest));
    if (conflict) {
      res.status(409).json({
        error: 'This password is already claimed by another profile. Please choose a unique password.',
      });
      return;
    }

    const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPassword(password);

    const newUser: StoredUser = {
      id,
      profileName: profileName.trim(),
      passwordDigest: digest,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: nowIso,
      lastSyncedAt: nowIso,
    };

    const newWorkspace: StoredWorkspace = {
      profile: {
        id,
        profileName: profileName.trim(),
        focusGoal: 'Build consistent daily habits and focused routines.',
        dailyTarget: 4,
        avatarColor: '#0D9488',
        createdAt: nowIso,
      },
      habits: [],
      routine: [],
      todos: [],
      reminders: [],
      theme: 'light',
      updatedAt: nowIso,
    };

    store.users.push(newUser);
    store.workspaces[id] = newWorkspace;
    saveStore(store);

    const token = signToken(id, 'user');
    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        profileName: newUser.profileName,
        createdAt: newUser.createdAt,
      },
      workspace: newWorkspace,
    });
  });

  // --- User Login (Password Only -> Unique Profile) ---
  app.post('/api/auth/login', (req, res) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
      res.status(400).json({ error: 'Please enter your profile password.' });
      return;
    }

    const digest = computePasswordDigest(password);
    const matched = store.users.find((u) => timingSafeCompareStrings(u.passwordDigest, digest));
    if (!matched || !verifyScrypt(password, matched.passwordSalt, matched.passwordHash)) {
      res.status(401).json({ error: 'No profile found for that password.' });
      return;
    }

    const token = signToken(matched.id, 'user');
    const workspace = store.workspaces[matched.id] || null;
    res.json({
      token,
      user: {
        id: matched.id,
        profileName: matched.profileName,
        createdAt: matched.createdAt,
      },
      workspace,
    });
  });

  // --- Current User Verification ---
  app.get('/api/auth/me', requireRole('user'), (req: AuthenticatedRequest, res) => {
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({
      user: {
        id: user.id,
        profileName: user.profileName,
        createdAt: user.createdAt,
        lastSyncedAt: user.lastSyncedAt,
      },
    });
  });

  // --- Change Profile Password (Server-Verified Uniqueness) ---
  app.post('/api/auth/change-password', requireRole('user'), (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Current and new passwords are required.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user || !verifyScrypt(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const newDigest = computePasswordDigest(newPassword);
    const conflict = store.users.some(
      (u) => u.id !== user.id && timingSafeCompareStrings(u.passwordDigest, newDigest)
    );
    if (conflict) {
      res.status(409).json({ error: 'That password is already used by another profile.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordDigest = newDigest;
    user.passwordSalt = salt;
    user.passwordHash = hash;
    saveStore(store);

    res.json({ ok: true });
  });

  // --- Authenticated User Workspace Sync ---
  app.get('/api/workspace', requireRole('user'), (req: AuthenticatedRequest, res) => {
    const workspace = store.workspaces[req.auth!.sub];
    if (!workspace) {
      res.status(404).json({ error: 'Workspace not found.' });
      return;
    }
    res.json({ workspace });
  });

  app.put('/api/workspace', requireRole('user'), (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.sub;
    const user = store.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const body = req.body ?? {};
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid workspace payload.' });
      return;
    }

    const profileInput = body.profile ?? {};
    const profileName =
      typeof profileInput.profileName === 'string' && profileInput.profileName.trim().length > 0
        ? profileInput.profileName.trim().slice(0, 80)
        : user.profileName;

    const nowIso = new Date().toISOString();
    const updated: StoredWorkspace = {
      profile: {
        id: userId,
        profileName,
        focusGoal:
          typeof profileInput.focusGoal === 'string'
            ? profileInput.focusGoal.slice(0, 240)
            : '',
        dailyTarget:
          typeof profileInput.dailyTarget === 'number'
            ? Math.max(1, Math.min(20, Math.round(profileInput.dailyTarget)))
            : 4,
        avatarColor:
          typeof profileInput.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(profileInput.avatarColor)
            ? profileInput.avatarColor
            : '#0D9488',
        createdAt: user.createdAt,
      },
      habits: Array.isArray(body.habits) ? body.habits.slice(0, 200) : [],
      routine: Array.isArray(body.routine) ? body.routine.slice(0, 200) : [],
      todos: Array.isArray(body.todos) ? body.todos.slice(0, 500) : [],
      reminders: Array.isArray(body.reminders) ? body.reminders.slice(0, 200) : [],
      theme: body.theme === 'dark' ? 'dark' : 'light',
      updatedAt: nowIso,
    };

    user.profileName = profileName;
    user.lastSyncedAt = nowIso;
    store.workspaces[userId] = updated;
    saveStore(store);

    res.json({ workspace: updated, syncedAt: nowIso });
  });

  // --- Admin Auth & Protected Operations ---
  app.get('/api/admin/status', (_req, res) => {
    const hasEnv = getEnvAdminPassword().length > 0;
    const isClaimed = Boolean(store.adminAuth);
    res.json({
      configured: hasEnv || isClaimed,
      needsBootstrap: !hasEnv && !isClaimed,
      source: hasEnv ? 'env' : isClaimed ? 'claimed' : 'unconfigured',
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    if (getEnvAdminPassword().length > 0 || store.adminAuth) {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }
    const { username, password } = req.body ?? {};
    if (username !== 'admin') {
      res.status(400).json({ error: 'Admin username must be admin.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    store.adminAuth = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    saveStore(store);

    const token = signToken('admin', 'admin', 12 * 60 * 60 * 1000);
    res.status(201).json({ token, username: 'admin' });
  });

  app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (username !== 'admin') {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }
    if (typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Admin password is required.' });
      return;
    }

    const envPass = getEnvAdminPassword();
    let valid = false;
    if (envPass.length > 0) {
      valid = timingSafeCompareStrings(password, envPass);
    } else if (store.adminAuth) {
      valid = verifyScrypt(password, store.adminAuth.salt, store.adminAuth.hash);
    } else {
      res.status(409).json({ error: 'Admin password has not been configured yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const token = signToken('admin', 'admin', 12 * 60 * 60 * 1000);
    res.json({ token, username: 'admin' });
  });

  app.get('/api/admin/overview', requireRole('admin'), (_req, res) => {
    const userSummaries = store.users.map((u) => {
      const ws = store.workspaces[u.id];
      return {
        id: u.id,
        profileName: u.profileName,
        createdAt: u.createdAt,
        lastSyncedAt: u.lastSyncedAt,
        habitCount: ws?.habits.length ?? 0,
        routineCount: ws?.routine.length ?? 0,
        todoCount: ws?.todos.length ?? 0,
        reminderCount: ws?.reminders.length ?? 0,
      };
    });

    const totals = userSummaries.reduce(
      (acc, u) => {
        acc.habits += u.habitCount;
        acc.routines += u.routineCount;
        acc.todos += u.todoCount;
        acc.reminders += u.reminderCount;
        return acc;
      },
      { habits: 0, routines: 0, todos: 0, reminders: 0 }
    );

    res.json({
      totalProfiles: userSummaries.length,
      totals,
      users: userSummaries,
      adminSource: getEnvAdminPassword().length > 0 ? 'environment_secret' : 'claimed_hash',
    });
  });

  app.delete('/api/admin/users/:userId', requireRole('admin'), (req, res) => {
    const targetId = String(req.params.userId || '');
    const idx = store.users.findIndex((u) => u.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    store.users.splice(idx, 1);
    delete store.workspaces[targetId];
    saveStore(store);
    res.json({ ok: true, deletedId: targetId });
  });

  // --- Vite / Static Frontend Serving ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Habits server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Habits server:', err);
  process.exit(1);
});
