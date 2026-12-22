import { newId, nowIso, sql, type Db } from './db.ts';
import { checkSsm, cleanId } from './details.ts';
import { cleanEmail, isEmail } from './email-address.ts';
import { normalizeMalaysianPhone } from './format.ts';

/* Applications from workshops in other areas. Used by the form while it is filled in and again on the server. */
export const STATES = ['Johor (outside Johor Bahru)', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu'] as const;
export const WEEKLY = ['1 to 5', '6 to 10', '11 to 20', 'More than 20'] as const;
/** The privacy page says the same. */
export const KEEP_MONTHS = 12;
/** We fit in Johor Bahru and the areas on our own area pages ourselves. */
const OURS = /johor\s*bah?ru|^j\.?b\.?$|permas|skudai|tebrau|pasir gudang|iskandar puteri/i;

export type Partner = { workshop: string; contact: string; phone: string; email: string; state: string; town: string; ssm: string; onJpjList: boolean; weekly: string };
export type Application = { id: string; workshop: string; contact: string; phone: string; email: string; state: string; town: string; ssm: string; on_jpj_list: number; weekly: string; created_at: string; contacted_at: string | null };
export type PartnerField = keyof Partner;
export type Checked = { partner: Partner } | { field: PartnerField; error: string };

/** One line of ordinary text. "" for anything too long, or that looks like a link. */
function line(value: unknown, most: number): string {
  const text = typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  return text.length > 1 && text.length <= most && !/[<>\p{Cc}]|https?:|www\./iu.test(text) ? text : '';
}

export function checkPartner(data: Record<string, unknown>): Checked {
  const bad = (field: PartnerField, error: string) => ({ field, error });
  const text = (field: PartnerField) => typeof data[field] === 'string' ? data[field] as string : '';
  const workshop = line(data.workshop, 100), contact = line(data.contact, 80), town = line(data.town, 80), email = cleanEmail(data.email), state = text('state'), weekly = text('weekly');
  if (!workshop) return bad('workshop', 'Enter your workshop’s name.');
  if (!STATES.some(item => item === state)) return bad('state', 'Choose your state.');
  if (!town) return bad('town', 'Enter your town or city.');
  if (state === STATES[0] && OURS.test(town)) return bad('town', 'We cover Johor Bahru ourselves. We’re looking for partners in other areas.');
  const ssm = checkSsm(text('ssm'));
  if (ssm) return bad('ssm', ssm);
  if (data.onJpjList !== 'yes' && data.onJpjList !== 'no') return bad('onJpjList', 'Tell us if you are on JPJ’s list.');
  if (!WEEKLY.some(item => item === weekly)) return bad('weekly', 'Choose how many cars you could fit.');
  if (!contact) return bad('contact', 'Enter your name.');
  let phone: string;
  try { phone = normalizeMalaysianPhone(data.phone); } catch { return bad('phone', 'Enter a valid Malaysian mobile number.'); }
  if (!isEmail(email)) return bad('email', 'Enter a valid email.');
  return { partner: { workshop, contact, phone, email, state, town, ssm: cleanId(text('ssm')), onJpjList: data.onJpjList === 'yes', weekly } };
}

const expired = () => { const date = new Date(); date.setUTCMonth(date.getUTCMonth() - KEEP_MONTHS); return sql('DELETE FROM partner_applications WHERE created_at<?', date.toISOString()); };

export async function saveApplication(db: Db, partner: Partner): Promise<string> {
  const id = newId();
  await db.batch([sql('INSERT INTO partner_applications(id,workshop,contact,phone,email,state,town,ssm,on_jpj_list,weekly,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    id, partner.workshop, partner.contact, partner.phone, partner.email, partner.state, partner.town, partner.ssm, partner.onJpjList ? 1 : 0, partner.weekly, nowIso())]);
  return id;
}
/** Newest first. Old ones are deleted here, each time staff open their pages. */
export async function listApplications(db: Db): Promise<Application[]> {
  const [, rows] = await db.batch([expired(), sql('SELECT * FROM partner_applications ORDER BY created_at DESC LIMIT 500')]);
  return rows as Application[];
}
export const markContacted = (db: Db, id: string, contacted: boolean) => db.batch([sql('UPDATE partner_applications SET contacted_at=? WHERE id=?', contacted ? nowIso() : null, id)]);
export const removeApplication = (db: Db, id: string) => db.batch([sql('DELETE FROM partner_applications WHERE id=?', id)]);
