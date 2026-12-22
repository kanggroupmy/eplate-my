import { newId, nowIso, sql, type Db } from './db.ts';

export type Claimed = { id: string; order_id: string; event: string; attempts: number; lease_token: string };
export const MAX_ATTEMPTS = 8;
/** Waits 2 minutes, then doubles. All attempts fit inside the 24 hours that Resend remembers a message id. */
export const retryDelay = (attempt: number) => Math.min(21600, 60 * 2 ** Math.min(attempt, 9));
const from = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

export async function claimMessages(db: Db, limit: number): Promise<Claimed[]> {
  const now = nowIso(), lease = newId();
  const [, , rows] = await db.batch([
    // A sender that stopped halfway: try again, up to the limit. The message id stops a second copy.
    sql("UPDATE notification_outbox SET status='failed',last_error='STOPPED',lease_token=NULL WHERE status='processing' AND locked_at<? AND attempts>=?", from(-600), MAX_ATTEMPTS),
    sql("UPDATE notification_outbox SET status='pending',lease_token=NULL WHERE status='processing' AND locked_at<?", from(-600)),
    sql("UPDATE notification_outbox SET status='processing',attempts=attempts+1,locked_at=?,lease_token=? WHERE id IN (SELECT id FROM notification_outbox WHERE status='pending' AND next_attempt_at<=? ORDER BY created_at LIMIT ?) RETURNING id,order_id,event,attempts,lease_token", now, lease, now, limit)
  ]);
  return rows as Claimed[];
}

/** Records the outcome. Does nothing if another sender has taken over this message. */
export async function finishMessage(db: Db, row: Claimed, outcome: { messageId: string } | { error: string; retryable: boolean }): Promise<boolean> {
  const sent = 'messageId' in outcome;
  const again = !sent && outcome.retryable && row.attempts < MAX_ATTEMPTS;
  const [rows] = await db.batch([sql("UPDATE notification_outbox SET status=?,provider_message_id=?,last_error=?,next_attempt_at=?,lease_token=NULL,locked_at=NULL WHERE id=? AND lease_token=? AND status='processing' RETURNING id",
    sent ? 'sent' : again ? 'pending' : 'failed', sent ? outcome.messageId : null, sent ? null : outcome.error.slice(0, 100), from(retryDelay(row.attempts)), row.id, row.lease_token)]);
  return rows.length === 1;
}
