import { promises as fs } from 'node:fs';
import path from 'node:path';
import { sanitize, type ProgressData } from '../shared/progress.js';

export const ROLES = ['admin', 'manager', 'learner'] as const;
export type Role = (typeof ROLES)[number];
export const isRole = (v: unknown): v is Role => typeof v === 'string' && (ROLES as readonly string[]).includes(v);

// passwordHash is only set on accounts created before Google sign in. New accounts have none.
// role is the stored role (learner by default). managerId points at the person's manager, if any.
export interface UserRecord { id: string; email: string; name: string; passwordHash: string | null; googleSub: string | null; createdAt: number; role?: Role; managerId?: string | null }
export interface ProgressRecord { data: ProgressData; updatedAt: number }
// One message in a person's notification panel. link is an in-app hash route such as #/users.
export interface NotificationRecord { id: string; userId: string; text: string; link: string | null; at: number; read: boolean }

export interface Store {
  kind: 'postgres' | 'file';
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  createUser(u: UserRecord): Promise<void>;
  setGoogleSub(userId: string, sub: string): Promise<void>;
  setRole(userId: string, role: Role): Promise<void>;
  setManager(userId: string, managerId: string | null): Promise<void>;
  getProgress(userId: string): Promise<ProgressRecord | null>;
  saveProgress(userId: string, data: ProgressData): Promise<number>;
  listAll(): Promise<{ user: UserRecord; progress: ProgressRecord | null }[]>;
  addNotifications(list: NotificationRecord[]): Promise<void>;
  listNotifications(userId: string, limit: number): Promise<NotificationRecord[]>;
  /** Marks the given ids as read, or all of them when ids is null. Only the person's own notifications. */
  markRead(userId: string, ids: string[] | null): Promise<void>;
}

/* ---------------- Postgres (production: Neon, Vercel Postgres, Render Postgres, any DATABASE_URL) ---------------- */
async function createPgStore(url: string): Promise<Store> {
  const { default: pg } = await import('pg');
  const local = /localhost|127\.0\.0\.1/.test(url);
  // Neon adds channel_binding and sslmode to its connection strings. node-postgres does not support
  // channel_binding, and we set TLS explicitly below, so drop both.
  const u = new URL(url);
  u.searchParams.delete('channel_binding');
  u.searchParams.delete('sslmode');
  // Neon serves a publicly trusted certificate, so verify it fully; other hosts keep the lenient default.
  const neon = /\.neon\.tech$/.test(u.hostname);
  const pool = new pg.Pool({
    connectionString: u.toString(),
    max: 3,
    connectionTimeoutMillis: 10000,
    ssl: process.env.PGSSL === 'disable' || local ? false : neon ? true : { rejectUnauthorized: false },
  });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS academy_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at BIGINT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS academy_progress (
      user_id TEXT PRIMARY KEY REFERENCES academy_users(id) ON DELETE CASCADE,
      data JSONB NOT NULL,
      updated_at BIGINT NOT NULL
    );
    ALTER TABLE academy_users ALTER COLUMN password_hash DROP NOT NULL;
    ALTER TABLE academy_users ADD COLUMN IF NOT EXISTS google_sub TEXT;
    ALTER TABLE academy_users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'learner';
    ALTER TABLE academy_users ADD COLUMN IF NOT EXISTS manager_id TEXT REFERENCES academy_users(id) ON DELETE SET NULL;
    CREATE TABLE IF NOT EXISTS academy_notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES academy_users(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      link TEXT,
      at BIGINT NOT NULL,
      read BOOLEAN NOT NULL DEFAULT FALSE
    );
    CREATE INDEX IF NOT EXISTS academy_notifications_user_at ON academy_notifications (user_id, at DESC);`);
  const note = (r: any): NotificationRecord => ({ id: r.id, userId: r.user_id, text: r.text, link: r.link ?? null, at: Number(r.at), read: !!r.read });
  const row = (r: any): UserRecord => ({
    id: r.id, email: r.email, name: r.name, passwordHash: r.password_hash ?? null, googleSub: r.google_sub ?? null, createdAt: Number(r.created_at),
    role: isRole(r.role) ? r.role : 'learner', managerId: r.manager_id ?? null,
  });
  return {
    kind: 'postgres',
    async findByEmail(email) { const r = await pool.query('SELECT * FROM academy_users WHERE email = $1', [email]); return r.rows[0] ? row(r.rows[0]) : null; },
    async findById(id) { const r = await pool.query('SELECT * FROM academy_users WHERE id = $1', [id]); return r.rows[0] ? row(r.rows[0]) : null; },
    async createUser(u) {
      await pool.query('INSERT INTO academy_users (id, email, name, password_hash, google_sub, created_at, role, manager_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [u.id, u.email, u.name, u.passwordHash, u.googleSub, u.createdAt, u.role ?? 'learner', u.managerId ?? null]);
    },
    async setGoogleSub(userId, sub) { await pool.query('UPDATE academy_users SET google_sub = $2 WHERE id = $1', [userId, sub]); },
    async setRole(userId, role) { await pool.query('UPDATE academy_users SET role = $2 WHERE id = $1', [userId, role]); },
    async setManager(userId, managerId) { await pool.query('UPDATE academy_users SET manager_id = $2 WHERE id = $1', [userId, managerId]); },
    async addNotifications(list) {
      for (const n of list) await pool.query('INSERT INTO academy_notifications (id, user_id, text, link, at, read) VALUES ($1,$2,$3,$4,$5,$6)', [n.id, n.userId, n.text, n.link, n.at, n.read]);
    },
    async listNotifications(userId, limit) {
      const r = await pool.query('SELECT * FROM academy_notifications WHERE user_id = $1 ORDER BY at DESC LIMIT $2', [userId, limit]);
      return r.rows.map(note);
    },
    async markRead(userId, ids) {
      if (ids === null) await pool.query('UPDATE academy_notifications SET read = TRUE WHERE user_id = $1 AND read = FALSE', [userId]);
      else if (ids.length) await pool.query('UPDATE academy_notifications SET read = TRUE WHERE user_id = $1 AND id = ANY($2)', [userId, ids]);
    },
    async getProgress(userId) {
      const r = await pool.query('SELECT data, updated_at FROM academy_progress WHERE user_id = $1', [userId]);
      return r.rows[0] ? { data: sanitize(r.rows[0].data), updatedAt: Number(r.rows[0].updated_at) } : null;
    },
    async listAll() {
      const r = await pool.query('SELECT u.*, p.data AS pdata, p.updated_at AS pupdated FROM academy_users u LEFT JOIN academy_progress p ON p.user_id = u.id ORDER BY u.created_at');
      return r.rows.map((x: any) => ({ user: row(x), progress: x.pdata ? { data: sanitize(x.pdata), updatedAt: Number(x.pupdated) } : null }));
    },
    async saveProgress(userId, data) {
      const now = Date.now();
      await pool.query(
        `INSERT INTO academy_progress (user_id, data, updated_at) VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
        [userId, JSON.stringify(data), now],
      );
      return now;
    },
  };
}

/* ---------------- JSON file (local development only; disks on Render free and Vercel are ephemeral) ---------------- */
async function createFileStore(file: string): Promise<Store> {
  interface Db { users: UserRecord[]; progress: Record<string, ProgressRecord>; notifications: NotificationRecord[] }
  let db: Db = { users: [], progress: {}, notifications: [] };
  try { db = JSON.parse(await fs.readFile(file, 'utf8')); } catch { /* new file */ }
  if (!Array.isArray(db.notifications)) db.notifications = [];
  // Files written before roles existed have no role or manager: treat them as learners.
  for (const u of db.users) { if (!isRole(u.role)) u.role = 'learner'; if (u.managerId === undefined) u.managerId = null; }
  const user = (id: string) => db.users.find((x) => x.id === id);
  let writing: Promise<void> = Promise.resolve();
  const persist = () => {
    writing = writing.then(async () => {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, JSON.stringify(db));
    });
    return writing;
  };
  return {
    kind: 'file',
    async findByEmail(email) { return db.users.find((u) => u.email === email) ?? null; },
    async findById(id) { return db.users.find((u) => u.id === id) ?? null; },
    async createUser(u) { db.users.push({ ...u, role: u.role ?? 'learner', managerId: u.managerId ?? null }); await persist(); },
    async setGoogleSub(userId, sub) { const u = user(userId); if (u) { u.googleSub = sub; await persist(); } },
    async setRole(userId, role) { const u = user(userId); if (u) { u.role = role; await persist(); } },
    async setManager(userId, managerId) { const u = user(userId); if (u) { u.managerId = managerId; await persist(); } },
    async addNotifications(list) { db.notifications.push(...list); await persist(); },
    async listNotifications(userId, limit) { return db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.at - a.at).slice(0, limit); },
    async markRead(userId, ids) {
      for (const n of db.notifications) if (n.userId === userId && (ids === null || ids.includes(n.id))) n.read = true;
      await persist();
    },
    async getProgress(userId) { const p = db.progress[userId]; return p ? { data: sanitize(p.data), updatedAt: p.updatedAt } : null; },
    async saveProgress(userId, data) { const now = Date.now(); db.progress[userId] = { data, updatedAt: now }; await persist(); return now; },
    async listAll() { return db.users.map((user) => { const p = db.progress[user.id]; return { user, progress: p ? { data: sanitize(p.data), updatedAt: p.updatedAt } : null }; }); },
  };
}

let cached: Promise<Store> | null = null;
export function getStore(): Promise<Store> {
  if (!cached) {
    const url = process.env.DATABASE_URL;
    cached = url ? createPgStore(url) : createFileStore(process.env.DATA_FILE || path.join(process.cwd(), '.data', 'db.json'));
    cached.catch(() => { cached = null; }); // retry on next request after a failed connect
  }
  return cached;
}
