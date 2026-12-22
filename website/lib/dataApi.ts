import 'server-only';
import { DbError, type Db, type Row, type Statement } from './db';
import { paymentConfig } from './providers/toyyibpay';

/* Talks to the private Cloudflare Worker in apps/data-api, which owns the D1 database and the private geran files. */
function connection() {
  if (process.env.APP_ENV === 'sandbox') paymentConfig();
  const url = process.env.DATA_API_URL, secret = process.env.DATA_API_SECRET;
  if (!url || !secret || secret.length < 32) return null;
  const origin = new URL(url);
  if (origin.protocol !== 'https:' && process.env.NODE_ENV === 'production') return null;
  return { origin: origin.origin, authorization: `Bearer ${secret}` };
}

export type Files = { put(key: string, bytes: Uint8Array, type: string): Promise<void>; get(key: string): Promise<Response | null> };
export function getFiles(): Files | null {
  const to = connection();
  const send = (key: string, init: RequestInit) => fetch(`${to!.origin}/${key}`, { ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000) });
  return to && {
    async put(key, bytes, type) {
      const response = await send(key, { method: 'PUT', headers: { 'Content-Type': type, Authorization: to.authorization }, body: new Uint8Array(bytes).buffer });
      if (!response.ok) throw new DbError(`File service returned ${response.status}`);
    },
    async get(key) {
      const response = await send(key, { headers: { Authorization: to.authorization } });
      if (response.status === 404) return null;
      if (!response.ok) throw new DbError(`File service returned ${response.status}`);
      return response;
    }
  };
}

export function getDb(): Db | null {
  const to = connection();
  return to && {
    async batch(statements: Statement[]) {
      const response = await fetch(`${to.origin}/batch`, { method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', Authorization: to.authorization }, body: JSON.stringify({ statements }) });
      const body = await response.json().catch(() => null) as { results?: Row[][]; error?: string } | null;
      if (!response.ok || !body?.results) throw new DbError(body?.error || `Data service returned ${response.status}`);
      return body.results;
    }
  };
}
