import 'server-only';
import { DbError, type Db, type Row, type Statement } from './db';
import { paymentConfig } from './providers/toyyibpay';

/* Talks to the private Cloudflare Worker in apps/data-api, which owns the D1 database. */
function connection() {
  if (process.env.APP_ENV === 'sandbox') paymentConfig();
  const url = process.env.DATA_API_URL, secret = process.env.DATA_API_SECRET;
  if (!url || !secret || secret.length < 32) return null;
  const origin = new URL(url);
  if (origin.protocol !== 'https:' && process.env.NODE_ENV === 'production') return null;
  return { origin: origin.origin, authorization: `Bearer ${secret}` };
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
