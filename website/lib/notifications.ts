import 'server-only';
import { after } from 'next/server';
import { site } from '@/data/site';
import { getDb } from './dataApi';
import type { Item } from './domain';
import { sql, type Db } from './db';
import { claimMessages, finishMessage, type Claimed } from './outbox';
import { geranToken, logEvent, siteOrigin } from './security';
import { emailContent, isStaffEvent, NotificationSendError, sendEmail } from './providers/email';

async function deliver(db: Db, row: Claimed): Promise<string> {
  const [orders] = await db.batch([sql('SELECT o.vehicle_registration,o.item,coalesce(u.guest_email,u.email) AS email,a.scheduled_at FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN appointments a ON a.order_id=o.id AND a.active=1 WHERE o.id=?', row.order_id)]);
  const order = orders[0];
  if (!order) throw new NotificationSendError('ORDER_UNAVAILABLE', false);
  const to = isStaffEvent(row.event) ? process.env.STAFF_ALERT_EMAIL : String(order.email);
  if (!to) throw new NotificationSendError('PROVIDER_CONFIG', false);
  return sendEmail({ id: row.id, to, content: emailContent(row.event, { id: row.order_id, plate: String(order.vehicle_registration), item: order.item as Item, appointmentAt: order.scheduled_at as string | null, workshop: site.workshop, origin: siteOrigin(), geranToken: geranToken(row.order_id, String(order.email)) }) });
}

/** Sends waiting emails. Returns null when the database is not set up. */
export async function dispatchNotifications(limit = 4): Promise<number | null> {
  const db = getDb();
  if (!db) return null;
  let sent = 0;
  for (const row of await claimMessages(db, limit)) {
    let outcome: Parameters<typeof finishMessage>[2];
    try { outcome = { messageId: await deliver(db, row) }; sent++; }
    // Resend ignores a repeated message id, so an unexpected error is safe to retry too.
    catch (error) { outcome = error instanceof NotificationSendError ? { error: error.code, retryable: error.retryable } : { error: 'UNEXPECTED', retryable: true }; }
    if (!await finishMessage(db, row, outcome)) logEvent('notification_finish', 'failed');
  }
  return sent;
}

/** Sends right after the response, so customers don't wait for the five-minute schedule. The schedule handles retries. */
export function dispatchSoon(): void {
  after(async () => { try { await dispatchNotifications(); } catch { logEvent('notification_dispatch', 'failed'); } });
}
