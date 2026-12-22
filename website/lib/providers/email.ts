import { itemTitle, itemWords, type Item } from '../domain.ts';

export class NotificationSendError extends Error {
  code: string; retryable: boolean;
  constructor(code: string, retryable: boolean) { super(code); this.code = code; this.retryable = retryable; }
}

/** Customer updates, in the order they normally happen, plus alerts to the workshop. */
export const customerEvents = ['order_received', 'details_needed', 'payment_confirmed', 'geran_needed', 'geran_reminder', 'submitted_for_production', 'plate_arrived', 'appointment_confirmed', 'appointment_changed', 'installation_completed'] as const;
export const staffEvents = ['staff_order_paid', 'staff_paid_no_geran', 'staff_details_updated', 'staff_fitting_booked'] as const;
type Env = Record<string, string | undefined>;
export type EmailOrder = { id: string; plate: string; item?: Item; geranToken: string; appointmentAt?: string | null; workshop: { name: string; address: string }; origin: string };
export type EmailContent = { subject: string; text: string; html: string };

const customerCopy = ({ noun, are, have, them, reach }: ReturnType<typeof itemWords>): Record<typeof customerEvents[number], { subject: string; body: string[]; button: string; fitting?: boolean; geran?: boolean }> => ({
  order_received: { subject: 'We have your order', body: ['Thank you for your order.', 'If you have not paid yet, you can do that on your order page.'], button: 'Open my order' },
  details_needed: { subject: 'Please fix your order details', body: ['Something in your details needs fixing before we can place your order. Please open your order to see what to change.'], button: 'Fix my details' },
  payment_confirmed: { subject: 'Payment received', body: ['We have your payment, thank you. We will check your details and order your ${noun} within 1 working day.'], button: 'Open my order' },
  geran_needed: { subject: 'Upload your VOC (Geran) to start your order', body: [`You have paid, thank you. Please send us a photo of your VOC (Geran) so we can order your ${noun}.`], button: 'Upload my VOC (Geran)', geran: true },
  geran_reminder: { subject: 'We still need your VOC (Geran)', body: [`We can’t order your ${noun} until you send us a photo of your VOC (Geran).`, 'If we do not have it 30 days after you paid, we cancel your order and refund you in full.'], button: 'Upload my VOC (Geran)', geran: true },
  submitted_for_production: { subject: `Your ${noun} ${are} being made`, body: [`We have ordered your ${noun} from JPJePlate. We will email you when your ${noun} ${reach} our workshop.`], button: 'Open my order' },
  plate_arrived: { subject: `Your ${noun} ${are} here. Choose a fitting time`, body: [`Your ${noun} ${have} reached our workshop. Please choose a time to have ${them} fitted.`], button: 'Choose a time' },
  appointment_confirmed: { subject: 'Your fitting is booked', body: ['Your fitting is booked.'], button: 'See or change my booking', fitting: true },
  appointment_changed: { subject: 'Your fitting time has changed', body: ['Your fitting time has been changed.'], button: 'See or change my booking', fitting: true },
  installation_completed: { subject: `Your ${noun} ${are} fitted`, body: [`Your new ${noun} ${are} on. Thank you for choosing us.`, 'If you notice a problem, please contact us.'], button: 'Open my order' }
});
const STAFF_COPY: Record<typeof staffEvents[number], { subject: string; body: string[]; fitting?: boolean; geran?: boolean }> = {
  staff_order_paid: { subject: 'New paid order', body: ['A customer has ordered and paid. Please check their details and submit the order to JPJePlate.'] },
  staff_paid_no_geran: { subject: 'New paid order, waiting for the VOC (Geran)', body: ['A customer has paid and will upload their VOC (Geran) later. There is nothing to do yet. We will email you when it arrives.'] },
  staff_details_updated: { subject: 'Ready to check', body: ['A paid customer has sent their VOC (Geran) or corrected their details. Please check them and submit the order.'] },
  staff_fitting_booked: { subject: 'Fitting booked', body: ['A customer has booked or changed their fitting.'], fitting: true }
};

export const isStaffEvent = (event: string): event is typeof staffEvents[number] => (staffEvents as readonly string[]).includes(event);
const isCustomerEvent = (event: string): event is typeof customerEvents[number] => (customerEvents as readonly string[]).includes(event);
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);
const fittingTime = (value: string) => new Intl.DateTimeFormat('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(value));

const layout = (heading: string, lines: string[], button: string, link: string, footer: string) => `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#191c1f"><div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border-radius:16px"><p style="margin:0 0 20px;font-weight:bold">eplate.my</p><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escapeHtml(heading)}</h1>${lines.map(line => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${escapeHtml(line)}</p>`).join('')}<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#191c1f;color:#ffffff;text-decoration:none;font-size:16px">${escapeHtml(button)}</a></p><p style="margin:0;font-size:13px;line-height:1.5;color:#5d6470">${escapeHtml(footer)}</p></div></body></html>`;

/** Never include names, phone numbers, IC or SSM numbers, payment details or rejection reasons: email is not private. */
export function emailContent(event: string, order: EmailOrder): EmailContent {
  const staff = isStaffEvent(event), item = order.item || 'set';
  if (!staff && !isCustomerEvent(event)) throw new NotificationSendError('UNKNOWN_EMAIL_EVENT', false);
  const copy = staff ? { ...STAFF_COPY[event], button: 'Open the order' } : customerCopy(itemWords(item))[event];
  const paragraphs = [...copy.body];
  if (copy.fitting) {
    if (order.appointmentAt) paragraphs.push(`${fittingTime(order.appointmentAt)} (Malaysia time)`);
    paragraphs.push(`${order.workshop.name}, ${order.workshop.address}`);
  }
  const link = staff ? `${order.origin}/admin/orders/${order.id}/` : copy.geran ? `${order.origin}/order/geran/?order=${order.id}#${order.geranToken}` : `${order.origin}/order/?order=${order.id}`;
  if (item !== 'set') paragraphs.push(`Order: ${itemTitle(item)}`);
  const plate = `Plate number: ${order.plate}`;
  const footer = staff ? 'Sent to the workshop by eplate.my.' : `eplate.my is an independent service by ${order.workshop.name}`;
  return {
    subject: `${copy.subject} (${order.plate})`,
    text: [...paragraphs, plate, `${copy.button}: ${link}`, footer].join('\n\n'),
    html: layout(copy.subject, [...paragraphs, plate], copy.button, link, footer)
  };
}

/** The sign-in link holds the token after #, so it never reaches server logs. */
export function signInEmail(link: string, minutes: number): EmailContent {
  const lines = [`Use this link to sign in to eplate.my. It expires in ${minutes} minutes.`, 'If you did not ask for it, you can ignore this email.'];
  return { subject: 'Your sign-in link for eplate.my', text: [lines[0], link, lines[1]].join('\n\n'), html: layout('Sign in to eplate.my', [lines[0]], 'Sign in', link, lines[1]) };
}

/** Sent when anyone types the plate, so it must make sense to an owner who did not ask. */
export function orderLinkEmail(link: string, plate: string, minutes: number): EmailContent {
  const lines = [`Here is the link to the order for plate number ${plate}. It expires in ${minutes} minutes.`, 'If you did not ask for it, you can ignore this email. Please do not forward the link.'];
  return { subject: `Your order link for ${plate}`, text: [lines[0], link, lines[1]].join('\n\n'), html: layout('Open your order', [lines[0]], 'Open my order', link, lines[1]) };
}

/** Tells the workshop to look. Like the order alerts, it holds no names or contacts. */
export function partnerEmail(link: string, area: string): EmailContent {
  const lines = [`A workshop in ${area} has applied to be a partner.`], footer = 'Sent to the workshop by eplate.my.';
  return { subject: `New partner application (${area})`, text: [lines[0], `See the application: ${link}`, footer].join('\n\n'), html: layout('New partner application', lines, 'See the application', link, footer) };
}

/** Sends through Resend. `id` is the outbox UUID, reused on every retry so that Resend drops duplicates for 24 hours. */
export async function sendEmail(input: { id: string; to: string; content: EmailContent }, env: Env = process.env): Promise<string> {
  if (env.EMAIL_PROVIDER_MODE === 'fake') {
    if (env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production' || env.ALLOW_LOCAL_FAKE_PROVIDERS !== 'true') throw new NotificationSendError('FAKE_FORBIDDEN', false);
    return `local_${input.id}`;
  }
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new NotificationSendError('PROVIDER_CONFIG', false);
  if (!/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(input.to)) throw new NotificationSendError('INVALID_EMAIL', false);
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': input.id },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [input.to], ...(env.EMAIL_REPLY_TO ? { reply_to: env.EMAIL_REPLY_TO } : {}), ...input.content })
    });
  } catch { throw new NotificationSendError('NETWORK', true); }
  const body: unknown = await response.json().catch(() => null);
  const field = (name: string) => body && typeof body === 'object' && name in body ? (body as Record<string, unknown>)[name] : null;
  // The same key was accepted earlier with other wording, so the customer may already have this email.
  if (response.status === 409 && field('name') !== 'concurrent_idempotent_requests') throw new NotificationSendError('POSSIBLE_DUPLICATE', false);
  if (!response.ok) throw new NotificationSendError(`HTTP_${response.status}`, response.status === 409 || response.status === 429 || response.status >= 500);
  const id = field('id');
  if (typeof id !== 'string') throw new NotificationSendError('INVALID_RESPONSE', true);
  return id;
}
