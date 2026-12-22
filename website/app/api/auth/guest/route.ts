import { NextResponse } from 'next/server';
import { cleanName, startGuest, withinLimit } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { cleanEmail, isEmail } from '@/lib/email-address';
import { canReceiveEmail } from '@/lib/email-domain';
import { boundedBody, fingerprint, logEvent, requireOrigin } from '@/lib/security';
import { writeSession } from '@/lib/session';
export const runtime = 'nodejs';
const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Starts an order without checking the email. The guest reaches only what they create on this device. */
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 2048))) as { email?: unknown; name?: unknown; website?: unknown } | null;
    const email = cleanEmail(data?.email);
    if (!isEmail(email)) return refuse('Enter a valid email.');
    // `website` is a hidden box that people never see. Only robots fill it in.
    if (data?.website) return refuse('Please try again.');
    const db = getDb();
    if (!db) throw new Error('Unavailable');
    // Vercel sets this header itself, so a visitor cannot choose it.
    const address = request.headers.get('x-real-ip') || 'unknown';
    if (!await withinLimit(db, fingerprint(`guest-address:${address}`), 15, 900)) return refuse('Please wait 15 minutes, then try again.', 429);
    if (!await withinLimit(db, fingerprint(`guest-email:${email}`), 5, 86400)) return refuse('This email has started many orders today. Use “Check my order” to open them.', 429);
    if (!await canReceiveEmail(email)) return refuse(`We can’t send email to ${email.slice(email.lastIndexOf('@') + 1)}. Check the part after @.`);
    await writeSession(await startGuest(db, email, cleanName(data?.name)));
    return NextResponse.json({ started: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    logEvent('auth.guest', 'failed');
    return refuse('Ordering is unavailable right now. Please try again later.', 503);
  }
}
