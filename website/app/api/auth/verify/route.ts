import { NextResponse } from 'next/server';
import { keepGuestOrders, signIn } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { readSession, writeSession } from '@/lib/session';
import { boundedBody, logEvent, requireOrigin } from '@/lib/security';
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const data: unknown = JSON.parse(new TextDecoder().decode(await boundedBody(request, 1024)));
    const db = getDb();
    if (!db) throw new Error('Unavailable');
    const session = await signIn(db, data && typeof data === 'object' && 'token' in data ? data.token : null);
    if (!session) return NextResponse.json({ error: 'This link has expired or was already used. Please ask for a new one.' }, { status: 401 });
    await keepGuestOrders(db, await readSession(), session);
    await writeSession(session);
    return NextResponse.json({ signedIn: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    logEvent('auth.verify', 'failed');
    return NextResponse.json({ error: 'Sign-in is unavailable. Please try again later.' }, { status: 503 });
  }
}
