import { NextResponse } from 'next/server';
import { cleanName, createSignInToken, LINK_MINUTES, withinLimit } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { newId } from '@/lib/db';
import { sendEmail, signInEmail } from '@/lib/providers/email';
import { fingerprint, requireOrigin, siteOrigin, logEvent, boundedBody } from '@/lib/security';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const data: unknown = JSON.parse(new TextDecoder().decode(await boundedBody(request, 2048)));
    const staff = !!data && typeof data === 'object' && 'staff' in data && data.staff === true;
    const email = data && typeof data === 'object' && 'email' in data && typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
    // Kept only if the account has no name yet. A name we can't use never stops the sign-in.
    const name = data && typeof data === 'object' && 'name' in data ? cleanName(data.name) : null;
    const db = getDb();
    if (!db) throw new Error('Unavailable');
    // Vercel sets this header itself, so a visitor cannot choose it.
    const address = request.headers.get('x-real-ip') || 'unknown';
    if (!await withinLimit(db, fingerprint(`email:${email}`), 3, 900) || !await withinLimit(db, fingerprint(`address:${address}`), 20, 900)) return NextResponse.json({ error: 'Please wait 15 minutes before asking for another link.' }, { status: 429 });
    const link = `${siteOrigin()}/auth/callback/${staff ? '?to=staff' : ''}#${await createSignInToken(db, email, name)}`;
    if (process.env.EMAIL_PROVIDER_MODE === 'fake' && process.env.NODE_ENV !== 'production') console.info(`Local sign-in link: ${link}`);
    await sendEmail({ id: newId(), to: email, content: signInEmail(link, LINK_MINUTES) });
    return NextResponse.json({ message: 'Check your email for a sign-in link. If it does not arrive, try again later.' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    logEvent('auth.link', 'failed');
    return NextResponse.json({ error: 'Sign-in is unavailable. Please try again later.' }, { status: 503 });
  }
}
