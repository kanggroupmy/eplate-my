/**
 * Private door between the eplate.my website (Vercel) and Cloudflare: D1 for orders, R2 for geran photos.
 * Only the website server calls it, with DATA_API_SECRET. That secret gives full access to every order:
 * keep it in Vercel and Worker secrets only. Order rules live in website/lib/orders.ts.
 */
export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  DATA_API_SECRET: string;
  CRON_SECRET: string;
  SITE_ORIGIN: string;
}
type Statement = { sql: string; params?: (string | number | null)[] };

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function authorized(request: Request, secret: string | undefined): Promise<boolean> {
  if (!secret || secret.length < 32) return false;
  const digest = (value: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [given, expected] = await Promise.all([digest(request.headers.get("authorization") || ""), digest(`Bearer ${secret}`)]);
  return crypto.subtle.timingSafeEqual(given, expected);
}

function validStatements(value: unknown): value is Statement[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 60 && value.every((item) => item && typeof item.sql === "string"
    && (item.params === undefined || (Array.isArray(item.params) && item.params.every((param: unknown) => param === null || typeof param === "string" || (typeof param === "number" && Number.isFinite(param))))));
}

async function batch(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ statements?: unknown }>().catch(() => null);
  if (!validStatements(body?.statements)) return json({ error: "Invalid statements" }, 400);
  try {
    // D1 runs a batch as one transaction: if any statement fails, none of them apply.
    const results = await env.DB.batch(body.statements.map(({ sql, params }) => env.DB.prepare(sql).bind(...(params || []))));
    return json({ results: results.map((result) => result.results) });
  } catch (error) {
    // SQLite messages name tables and columns, never values.
    return json({ error: error instanceof Error ? error.message : "Database error" }, 422);
  }
}

/* The website checks who is asking and what the file is before it calls this. */
async function file(request: Request, env: Env, key: string): Promise<Response> {
  if (request.method === "PUT") {
    if (!request.body || !(Number(request.headers.get("content-length")) <= 4 * 1024 * 1024)) return json({ error: "Invalid file" }, 400);
    await env.FILES.put(key, request.body, { httpMetadata: { contentType: request.headers.get("content-type") || "application/octet-stream" } });
    return json({ stored: true });
  }
  const object = request.method === "GET" ? await env.FILES.get(key) : null;
  return object ? new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "no-store" } }) : json({ error: "Not found" }, 404);
}

const DAY = 86400000;
/* Once an order is fitted, cancelled or left unpaid, its geran is let go after 30 days and its IC or SSM number is emptied after 90. */
async function releaseOldDetails(env: Env) {
  const now = Date.now(), daysAgo = (days: number) => new Date(now - days * DAY).toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE orders SET geran_key = NULL, geran_type = NULL, geran_deleted_at = ? WHERE geran_key IS NOT NULL AND updated_at < ? AND status IN ('installed','cancelled','draft','payment_pending')")
      .bind(new Date(now).toISOString(), daysAgo(30)),
    env.DB.prepare("UPDATE orders SET owner_id_number = '' WHERE owner_id_number <> '' AND updated_at < ? AND status IN ('installed','cancelled','draft','payment_pending')")
      .bind(daysAgo(90)),
    // Guests who typed an email but never saved an order.
    env.DB.prepare("DELETE FROM users WHERE guest_email IS NOT NULL AND id NOT IN (SELECT user_id FROM orders) AND id NOT IN (SELECT user_id FROM sessions) AND id NOT IN (SELECT actor_id FROM audit_events WHERE actor_id IS NOT NULL)")
  ]);
}
/* Deletes every file that no order points to: replaced, let go, or left by a failed upload. New files get a day's grace. */
async function deleteUnusedFiles(env: Env) {
  const { results } = await env.DB.prepare("SELECT geran_key FROM orders WHERE geran_key IS NOT NULL").all<{ geran_key: string }>();
  const used = new Set(results.map((row) => row.geran_key));
  let cursor: string | undefined;
  do {
    const page = await env.FILES.list({ cursor });
    const unused = page.objects.filter((object) => !used.has(object.key) && object.uploaded.getTime() < Date.now() - DAY).map((object) => object.key);
    if (unused.length) await env.FILES.delete(unused);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

export default {
  async fetch(request, env) {
    if (!await authorized(request, env.DATA_API_SECRET)) return json({ error: "Unauthorized" }, 401);
    const { pathname } = new URL(request.url);
    if (pathname === "/batch" && request.method === "POST") return batch(request, env);
    return /^\/geran\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/.test(pathname) ? file(request, env, pathname.slice(1)) : json({ error: "Not found" }, 404);
  },
  // Every five minutes: clear expired sign-in data and ask the website to send or retry waiting emails. Once a day: old gerans and IC numbers.
  async scheduled(event, env) {
    const time = new Date(event.scheduledTime), now = new Date().toISOString();
    if (time.getUTCHours() === 19 && time.getUTCMinutes() < 5) {
      try { await releaseOldDetails(env); await deleteUnusedFiles(env); }
      catch (error) { console.error(JSON.stringify({ event: "daily_cleanup", error: error instanceof Error ? error.message : "failed" })); }
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM login_tokens WHERE expires_at < ?").bind(now),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
      env.DB.prepare("DELETE FROM rate_limits WHERE reset_at < ?").bind(now)
    ]);
    const waiting = await env.DB.prepare("SELECT 1 AS found FROM notification_outbox WHERE (status = 'pending' AND next_attempt_at <= ?) OR status = 'processing' LIMIT 1").bind(now).first();
    if (!waiting) return;
    const response = await fetch(`${env.SITE_ORIGIN}/api/notifications/dispatch/`, { method: "POST", headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
    if (!response.ok) console.error(JSON.stringify({ event: "notification_dispatch", status: response.status }));
  }
} satisfies ExportedHandler<Env>;
