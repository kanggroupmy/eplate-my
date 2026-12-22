import { headers } from 'next/headers';
import { site } from '@/data/site';
import { requireOrigin, fingerprint, logEvent } from './security';
import { getDb } from './dataApi';
import { normalizeMalaysianPhone } from './format';
import { FITMENT_KEY, VEHICLE_BRANDS } from './order-options';
import { readSession } from './session';
import { sessionUser, withinLimit } from './accounts';
import { getOrder, OrderError, owns, type Actor, type Order } from './orders';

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
  const actor: Actor = { id: user.id, role, email: user.guest ? undefined : user.email };
  return { db, user, role, actor };
}
export type OperationsContext = Awaited<ReturnType<typeof requireOperations>>;
export const isStaff = (context: OperationsContext) => context.role === 'admin' || context.role === 'operator';

/** Anyone can start an order, so new orders and uploads are counted for the person and for their connection. */
export async function limitDaily({ db, user }: OperationsContext, what: string, perPerson: number, perAddress: number) {
  // Vercel sets this header itself, so a visitor cannot choose it.
  const address = (await headers()).get('x-real-ip') || 'unknown';
  if (!await withinLimit(db, fingerprint(`${what}:${user.id}`), perPerson, 86400) || !await withinLimit(db, fingerprint(`${what}-address:${address}`), perAddress, 86400)) throw new OperationError(`You have reached today’s limit. Please call us on ${site.phoneDisplay}.`, 429);
}

/** Checks the parts of an order form that depend on our own lists. The rest is checked in orders.ts. */
export function orderFields(data: Record<string, unknown>): Record<string, unknown> {
  if ((data.geran_later !== true && !VEHICLE_BRANDS.some(brand => brand === data.vehicle_brand)) || data.workshop_key !== FITMENT_KEY) throw new OperationError('Choose the car brand and fitting place.');
  if (!data.owner_phone) return data;
  try { return { ...data, owner_phone: normalizeMalaysianPhone(data.owner_phone) }; } catch { throw new OperationError('Enter a valid Malaysian mobile number.'); }
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function requireUuid(value: unknown): string {
  if (typeof value !== 'string' || !uuidPattern.test(value)) throw new OperationError('Invalid reference.');
  return value;
}
/** Customers reach only their own orders. Installers reach only orders at the fitting stage, and only where allowed. */
export async function authorizeOrder(context: OperationsContext, id: string, allowInstaller = false): Promise<Order> {
  const order = await getOrder(context.db, requireUuid(id));
  const unavailable = new OperationError('Order unavailable.', 404);
  if (!order || (context.role === 'customer' && !owns(context.actor, order))) throw unavailable;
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
