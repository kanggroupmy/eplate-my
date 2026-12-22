import { choosePassword, enterPassword, passwordProblem, sessionUser, withinLimit } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { OperationError, operationFailure } from '@/lib/operations';
import { boundedBody, fingerprint, requireOrigin } from '@/lib/security';
import { readSession } from '@/lib/session';
export const runtime = 'nodejs';

async function signedIn() {
  const db = getDb();
  if (!db) throw new OperationError('Sign-in is temporarily unavailable.', 503);
  const session = await readSession(), user = await sessionUser(db, session);
  if (!session || !user) throw new OperationError('Please sign in to continue.', 401);
  return { db, session, user };
}
export async function GET() {
  try {
    const { user } = await signedIn();
    return Response.json({ staff: Boolean(user.staffRole), chosen: user.hasPassword }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return operationFailure(error); }
}
/** `password` alone opens the staff pages. `next` sets the first password, or changes it when `password` is the current one. */
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const { db, session, user } = await signedIn();
    if (!user.staffRole) throw new OperationError('Your account does not have access to this page.', 403);
    const { password, next } = JSON.parse(new TextDecoder().decode(await boundedBody(request, 2048))) as { password?: unknown; next?: unknown };
    if (next !== undefined) {
      const problem = passwordProblem(next);
      if (problem) throw new OperationError(problem);
    }
    if (!await withinLimit(db, fingerprint(`password:${user.id}`), 8, 900)) throw new OperationError('Too many tries. Please wait 15 minutes.', 429);
    const opened = next === undefined ? await enterPassword(db, user, session, password) : await choosePassword(db, user, session, String(next), password);
    if (!opened) throw new OperationError('That password is not right.', 403);
    return Response.json({ opened }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return operationFailure(error); }
}
