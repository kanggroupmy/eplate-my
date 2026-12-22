import { headers } from 'next/headers';
import { requireOrigin, fingerprint, logEvent } from './security';
import { getDb } from './dataApi';
import { readSession } from './session';
import { sessionUser, withinLimit } from './accounts';
import { getOrder, OrderError, type Order } from './orders';

export class OperationError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
/** Checks who is asking, on every request. Changes must also come from our own pages and stay within a rate limit. */
export async function requireOperations(request?: Request) {
  if (request && request.method !== 'GET') requireOrigin(request);
  const db = getDb();
  if (!db) throw new OperationError('Ordering is temporarily unavailable.', 503);
  const user = await sessionUser(db, await readSession());
  if (!user) throw new OperationError('Please sign in to continue.', 401);
  if (request && request.method !== 'GET' && !await withinLimit(db, fingerprint(`operations:${user.id}`), 60, 60)) throw new OperationError('Please wait a minute before trying again.', 429);
  // The order pages always ask as a customer, so staff can order and pay for their own car too.
  const role = (await headers()).get('x-view') === 'customer' ? 'customer' : user.role;
  return { db, user, role, actor: { id: user.id, role } };
}
export type OperationsContext = Awaited<ReturnType<typeof requireOperations>>;
export const isStaff = (context: OperationsContext) => context.role === 'admin' || context.role === 'operator';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function requireUuid(value: unknown): string {
  if (typeof value !== 'string' || !uuidPattern.test(value)) throw new OperationError('Invalid reference.');
  return value;
}
/** Customers reach only their own orders. Installers reach only orders at the fitting stage, and only where allowed. */
export async function authorizeOrder(context: OperationsContext, id: string, allowInstaller = false): Promise<Order> {
  const order = await getOrder(context.db, requireUuid(id));
  const unavailable = new OperationError('Order unavailable.', 404);
  if (!order || (context.role === 'customer' && order.user_id !== context.user.id)) throw unavailable;
  if (context.role === 'installer' && (!allowInstaller || !['arrived_workshop', 'appointment_scheduled'].includes(order.status))) throw unavailable;
  return order;
}
export function operationFailure(error: unknown) {
  const known = error instanceof OperationError || error instanceof OrderError;
  if (!known) logEvent('operation', 'failed');
  return Response.json({ error: known ? error.message : 'Unable to complete this request. Please try again.' }, { status: error instanceof OperationError ? error.status : error instanceof OrderError ? 409 : 500, headers: { 'Cache-Control': 'no-store' } });
}
export function orderFilters(url: URL) {
  const status = url.searchParams.get('status') || '';
  return { search: (url.searchParams.get('q') || '').trim().replace(/[^\w@. +\-]/g, '').slice(0, 100), status: /^[a-z_]{1,40}$/.test(status) ? status : '' };
}
