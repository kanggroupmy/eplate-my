import { dispatchNotifications } from '@/lib/notifications';
import { logEvent, safeEqual } from '@/lib/security';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET || '';
  if (secret.length < 32 || !safeEqual(request.headers.get('authorization') || '', `Bearer ${secret}`)) return new Response('Unauthorized', { status: 401 });
  try {
    const sent = await dispatchNotifications();
    if (sent !== null) return Response.json({ sent }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { logEvent('notification_dispatch', 'failed'); }
  return new Response('Unavailable', { status: 503 });
}
