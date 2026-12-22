/**
 * Private door between the eplate.my website (Vercel) and Cloudflare D1.
 * Only the website server calls it, with DATA_API_SECRET. That secret gives full access to every order:
 * keep it in Vercel and Worker secrets only. Order rules live in website/lib/orders.ts.
 */
export interface Env {
  DB: D1Database;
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

export default {
  async fetch(request, env) {
    if (!await authorized(request, env.DATA_API_SECRET)) return json({ error: "Unauthorized" }, 401);
    return new URL(request.url).pathname === "/batch" && request.method === "POST" ? batch(request, env) : json({ error: "Not found" }, 404);
  },
  // Every five minutes: clear expired sign-in data and ask the website to send or retry waiting emails.
  async scheduled(_event, env) {
    const now = new Date().toISOString();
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
