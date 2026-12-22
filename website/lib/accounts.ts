import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { newId, nowIso, sql, type Db } from './db.ts';
import type { AppRole } from './domain.ts';

/* Sign-in by emailed link. Only hashes of links and sessions are stored, so a copy of the database cannot sign anyone in. */
export const LINK_MINUTES = 15;
export const SESSION_DAYS = 14;
export const STAFF_HOURS = 12;
export const PASSWORD_MIN = 12;
const PASSWORD_MAX = 200;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const later = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
const isToken = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{43}$/.test(value);
/** `role` is what this session may do now: staff stay customers until they enter their password. `staffRole` is what they could be. */
/** `guest` means they typed the email but never proved it is theirs: they may reach only orders of their own `id`. */
export type User = { id: string; guest: boolean; email: string; name: string | null; role: AppRole; staffRole: Exclude<AppRole, 'customer'> | null; hasPassword: boolean };

/** Letters and what names use, such as Siti, Mr. Tan or Kumar a/l Raj. Null for anything else, including links. */
export function cleanName(value: unknown): string | null {
  const name = typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  return name.length <= 40 && /^\p{L}[\p{L}\p{M} '’.@/-]*$/u.test(name) && !/\.\S/.test(name) ? name : null;
}

export async function createSignInToken(db: Db, email: string, name: string | null = null): Promise<string> {
  const link = token();
  await db.batch([sql('INSERT INTO login_tokens(token_hash,email,expires_at,name) VALUES(?,?,?,?)', hash(link), email, later(LINK_MINUTES * 60), name)]);
  return link;
}

/** Uses a link once and starts a session. The account is created here, after the address is proven. */
export async function signIn(db: Db, link: unknown): Promise<string | null> {
  if (!isToken(link)) return null;
  const now = nowIso();
  const [used] = await db.batch([sql('UPDATE login_tokens SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>? RETURNING email,name', now, hash(link), now)]);
  if (!used[0]) return null;
  const session = token();
  await db.batch([
    sql('INSERT INTO users(id,email,created_at,name) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=coalesce(name,excluded.name)', newId(), used[0].email, now, used[0].name),
    sql('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) SELECT ?,id,?,? FROM users WHERE email=?', hash(session), later(SESSION_DAYS * 86400), now, used[0].email)
  ]);
  return session;
}

/** Starts a session for someone ordering without an emailed link. It never touches the real account for that address. */
export async function startGuest(db: Db, email: string, name: string | null): Promise<string> {
  const session = token(), id = newId(), now = nowIso();
  await db.batch([
    sql('INSERT INTO users(id,email,created_at,name,guest_email) VALUES(?,?,?,?,?)', id, `guest:${id}`, now, name, email),
    sql('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)', hash(session), id, later(SESSION_DAYS * 86400), now)
  ]);
  return session;
}
export const saveGuestEmail = (db: Db, userId: string, email: string) => db.batch([sql('UPDATE users SET guest_email=? WHERE id=? AND guest_email IS NOT NULL', email, userId)]);
/** When a guest opens a link sent to the address they typed, in the same browser, their orders move into the real account. */
export async function keepGuestOrders(db: Db, before: unknown, after: string): Promise<void> {
  const [guest, user] = [await sessionUser(db, before), await sessionUser(db, after)];
  if (guest?.guest && user && !user.guest && guest.email === user.email) await db.batch([sql('UPDATE orders SET user_id=? WHERE user_id=?', user.id, guest.id), sql('DELETE FROM sessions WHERE user_id=?', guest.id)]);
}

export async function sessionUser(db: Db, session: unknown): Promise<User | null> {
  if (!isToken(session)) return null;
  const [rows] = await db.batch([sql("SELECT u.id,coalesce(u.guest_email,u.email) AS email,u.guest_email IS NOT NULL AS guest,u.name,s.role AS staff_role,s.password_hash IS NOT NULL AS has_password,s.password_hash IS NOT NULL AND coalesce(x.staff_until,'')>? AS unlocked FROM sessions x JOIN users u ON u.id=x.user_id LEFT JOIN staff s ON s.user_id=u.id WHERE x.token_hash=? AND x.expires_at>?", nowIso(), hash(session), nowIso())]);
  if (!rows[0]) return null;
  const { id, email, guest, name, staff_role: staffRole, has_password: hasPassword, unlocked } = rows[0] as { id: string; email: string; guest: number; name: string | null; staff_role: User['staffRole']; has_password: number; unlocked: number };
  return { id, email, guest: Boolean(guest), name, role: staffRole && unlocked ? staffRole : 'customer', staffRole, hasPassword: Boolean(hasPassword) };
}

const derive = promisify<string, Buffer, number, { N: number; r: number; p: number; maxmem: number }, Buffer>(scrypt);
const stretch = (password: string, salt: Buffer) => derive(password.normalize('NFKC'), salt, 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 2 ** 27 });
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await stretch(password, salt)).toString('base64url')}`;
}
async function matches(password: string, stored: string): Promise<boolean> {
  const [salt, expected] = stored.split('.').map(part => Buffer.from(part, 'base64url'));
  return timingSafeEqual(await stretch(password, salt), expected);
}
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return 'That password is too long.';
  return new Set(password).size < 5 || /eplate|automotoring|password|12345/i.test(password) ? 'That password is too easy to guess.' : null;
}
const unlock = (session: string) => sql('UPDATE sessions SET staff_until=? WHERE token_hash=?', later(STAFF_HOURS * 3600), hash(session));

/** Opens the staff pages for this session. The caller limits how often it can be tried. */
export async function enterPassword(db: Db, user: User, session: string, password: unknown): Promise<boolean> {
  if (typeof password !== 'string' || password.length > PASSWORD_MAX) return false;
  const [rows] = await db.batch([sql('SELECT password_hash FROM staff WHERE user_id=? AND password_hash IS NOT NULL', user.id)]);
  if (!rows[0] || !await matches(password, String(rows[0].password_hash))) return false;
  await db.batch([unlock(session)]);
  return true;
}
/**
 * Sets the first password, or replaces it when the current one is right. There is no reset by email on purpose:
 * someone inside the mailbox could then open the staff pages alone. See "Add staff" in docs/OPERATIONS.md.
 */
export async function choosePassword(db: Db, user: User, session: string, password: string, current: unknown): Promise<boolean> {
  if (!user.staffRole || (user.hasPassword && !await enterPassword(db, user, session, current))) return false;
  const [saved] = await db.batch([sql(`UPDATE staff SET password_hash=? WHERE user_id=? AND password_hash IS ${user.hasPassword ? 'NOT ' : ''}NULL RETURNING user_id`, await hashPassword(password), user.id)]);
  if (!saved[0]) return false;
  await db.batch([sql('UPDATE sessions SET staff_until=NULL WHERE user_id=?', user.id), unlock(session)]);
  return true;
}

export const saveName = (db: Db, userId: string, name: string) => db.batch([sql('UPDATE users SET name=? WHERE id=?', name, userId)]);

export async function signOut(db: Db, session: unknown): Promise<void> {
  if (isToken(session)) await db.batch([sql('DELETE FROM sessions WHERE token_hash=?', hash(session))]);
}

/** Counts a request and says whether it is still within the limit. */
export async function withinLimit(db: Db, key: string, limit: number, seconds: number): Promise<boolean> {
  const now = nowIso();
  const [rows] = await db.batch([sql('INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<=? THEN 1 ELSE count+1 END,reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING count', key, later(seconds), now, now)]);
  return Number(rows[0].count) <= limit;
}

/* Finding an order by plate. Anyone can type any plate, so these keep it from filling a customer's inbox. */
const PLATE_LIMITS = [[1, 900], [3, 86400]] as const;
const ACCOUNT_DAILY = 6, SITE_DAILY = 40, ACCOUNTS_PER_PLATE = 3;
export type PlateLink = { email: string; order: string; link: string };
/**
 * Makes a sign-in link for each account with an order for this plate, up to three, paid ones first: a stranger could
 * have typed the same plate in an order of their own. Empty when there is no order or a limit is reached, and the
 * visitor must never learn which. `key` codes what is counted.
 */
export async function linksForPlate(db: Db, plate: string, key: (value: string) => string): Promise<PlateLink[]> {
  for (const [limit, seconds] of PLATE_LIMITS) if (!await withinLimit(db, key(`plate:${seconds}:${plate}`), limit, seconds)) return [];
  const [rows] = await db.batch([sql("SELECT o.id,coalesce(u.guest_email,u.email) AS email,EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='verified') AS paid FROM orders o JOIN users u ON u.id=o.user_id WHERE replace(o.vehicle_registration,' ','')=? ORDER BY o.created_at DESC LIMIT 100", plate)]);
  const paid = new Set(rows.filter(row => row.paid).map(row => row.email));
  const newest = rows.filter((row, index) => rows.findIndex(other => other.email === row.email) === index);
  const accounts = [...newest.filter(row => paid.has(row.email)), ...newest.filter(row => !paid.has(row.email))].slice(0, ACCOUNTS_PER_PLATE);
  const links: PlateLink[] = [];
  for (const { id, email } of accounts) {
    if (!await withinLimit(db, key(`plate-account:${email}`), ACCOUNT_DAILY, 86400) || !await withinLimit(db, key('plate-site'), SITE_DAILY, 86400)) continue;
    links.push({ email: String(email), order: String(id), link: await createSignInToken(db, String(email)) });
  }
  return links;
}
