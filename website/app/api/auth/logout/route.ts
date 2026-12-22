import { NextResponse } from 'next/server';
import { signOut } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { clearSession, readSession } from '@/lib/session';
import { requireOrigin } from '@/lib/security';
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const db = getDb();
    if (!db) throw new Error('Unavailable');
    await signOut(db, await readSession());
    await clearSession();
    return NextResponse.json({ signedOut: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ error: 'Unable to sign out. Please try again.' }, { status: 503 }); }
}
