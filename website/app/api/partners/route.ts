import { after, NextResponse } from 'next/server';
import { site } from '@/data/site';
import { withinLimit } from '@/lib/accounts';
import { getDb } from '@/lib/dataApi';
import { canReceiveEmail } from '@/lib/email-domain';
import { checkPartner, saveApplication } from '@/lib/partners';
import { partnerEmail, sendEmail } from '@/lib/providers/email';
import { boundedBody, fingerprint, logEvent, requireOrigin, siteOrigin } from '@/lib/security';
export const runtime = 'nodejs';
const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** The application is already saved, so a failed alert loses nothing: it still shows on the staff page. */
async function alert(id: string, state: string) {
  try {
    const to = process.env.STAFF_ALERT_EMAIL;
    if (!to) throw new Error('No address');
    await sendEmail({ id, to, content: partnerEmail(`${siteOrigin()}/admin/?tab=partners`, state) });
  } catch { logEvent('partner.alert', 'failed'); }
}

/** Saves a workshop's application to be a partner and tells the owner. */
export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 4096))) as Record<string, unknown> | null;
    const checked = checkPartner(data || {});
    if ('error' in checked) return answer(checked, 400);
    // `website` is a hidden box that people never see. Only robots fill it in.
    if (data?.website) return answer({ received: true });
    const { partner } = checked, db = getDb();
    if (!db) throw new Error('Unavailable');
    // Vercel sets this header itself, so a visitor cannot choose it.
    const address = request.headers.get('x-real-ip') || 'unknown';
    if (!await withinLimit(db, fingerprint(`partner-address:${address}`), 5, 86400) || !await withinLimit(db, fingerprint(`partner-email:${partner.email}`), 3, 86400) || !await withinLimit(db, fingerprint('partner-site'), 60, 86400)) return answer({ error: `Please call us on ${site.phoneDisplay} and we’ll take your details.` }, 429);
    if (!await canReceiveEmail(partner.email)) return answer({ field: 'email', error: `We can’t send email to ${partner.email.slice(partner.email.lastIndexOf('@') + 1)}. Check the part after @.` }, 400);
    const id = await saveApplication(db, partner);
    after(() => alert(id, partner.state));
    return answer({ received: true });
  } catch {
    logEvent('partner.apply', 'failed');
    return answer({ error: `We couldn’t send your application. Please try again, or call us on ${site.phoneDisplay}.` }, 503);
  }
}
