import { after, NextResponse } from 'next/server';
import { LINK_MINUTES, linksForPlate, withinLimit } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { newId, type Db } from '@/lib/db';
import { checkPlate, cleanPlate } from '@/lib/details';
import { orderLinkEmail, sendEmail } from '@/lib/providers/email';
import { boundedBody, fingerprint, logEvent, requireOrigin, siteOrigin } from '@/lib/security';
export const runtime = 'nodejs';
export const maxDuration = 60;

async function send(db: Db, plate: string) {
  try {
    for (const { email, order, link } of await linksForPlate(db, plate, fingerprint)) {
      const url = `${siteOrigin()}/auth/callback/?order=${order}#${link}`;
      if (process.env.EMAIL_PROVIDER_MODE === 'fake' && process.env.NODE_ENV !== 'production') console.info(`Local sign-in link: ${url}`);
      await sendEmail({ id: newId(), to: email, content: orderLinkEmail(url, plate, LINK_MINUTES) });
    }
  } catch { logEvent('auth.find', 'failed'); }
}

/** Emails the order link to whoever ordered this plate. The answer is the same, and just as quick, when there is no order. */
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 1024))) as { plate?: unknown; website?: unknown } | null;
    const plate = typeof data?.plate === 'string' ? cleanPlate(data.plate) : '', problem = checkPlate(plate);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const db = getDb();
    if (!db) throw new Error('Unavailable');
    // Vercel sets this header itself, so a visitor cannot choose it.
    const address = request.headers.get('x-real-ip') || 'unknown';
    if (!await withinLimit(db, fingerprint(`find:${address}`), 10, 900)) return NextResponse.json({ error: 'Please wait 15 minutes before checking another plate, or use your email address.' }, { status: 429 });
    // `website` is a hidden box that people never see. Only robots fill it in.
    if (!data?.website) after(() => send(db, plate));
    return NextResponse.json({ received: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    logEvent('auth.find', 'failed');
    return NextResponse.json({ error: 'This is unavailable right now. Please try again later.' }, { status: 503 });
  }
}
