import { createHash, randomBytes } from 'node:crypto';
import { newId, nowIso, sql, type Db } from './db.ts';
import type { AppRole } from './domain.ts';

/* Sign-in by emailed link. Only hashes of links and sessions are stored, so a copy of the database cannot sign anyone in. */
export const LINK_MINUTES = 15;
export const SESSION_DAYS = 14;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const later = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
const isToken = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{43}$/.test(value);
export type User = { id: string; email: string; role: AppRole };

export async function createSignInToken(db: Db, email: string): Promise<string> {
  const link = token();
  await db.batch([sql('INSERT INTO login_tokens(token_hash,email,expires_at) VALUES(?,?,?)', hash(link), email, later(LINK_MINUTES * 60))]);
  return link;
}

/** Uses a link once and starts a session. The account is created here, after the address is proven. */
export async function signIn(db: Db, link: unknown): Promise<string | null> {
  if (!isToken(link)) return null;
  const now = nowIso();
  const [used] = await db.batch([sql('UPDATE login_tokens SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>? RETURNING email', now, hash(link), now)]);
  if (!used[0]) return null;
  const session = token();
  await db.batch([
    sql('INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING', newId(), used[0].email, now),
    sql('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) SELECT ?,id,?,? FROM users WHERE email=?', hash(session), later(SESSION_DAYS * 86400), now, used[0].email)
  ]);
  return session;
}

export async function sessionUser(db: Db, session: unknown): Promise<User | null> {
  if (!isToken(session)) return null;
  const [rows] = await db.batch([sql("SELECT u.id,u.email,coalesce(s.role,'customer') AS role FROM sessions x JOIN users u ON u.id=x.user_id LEFT JOIN staff s ON s.user_id=u.id WHERE x.token_hash=? AND x.expires_at>?", hash(session), nowIso())]);
  return rows[0] as User | undefined || null;
}

export async function signOut(db: Db, session: unknown): Promise<void> {
  if (isToken(session)) await db.batch([sql('DELETE FROM sessions WHERE token_hash=?', hash(session))]);
}

/** Counts a request and says whether it is still within the limit. */
export async function withinLimit(db: Db, key: string, limit: number, seconds: number): Promise<boolean> {
  const now = nowIso();
  const [rows] = await db.batch([sql('INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<=? THEN 1 ELSE count+1 END,reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING count', key, later(seconds), now, now)]);
  return Number(rows[0].count) <= limit;
}
