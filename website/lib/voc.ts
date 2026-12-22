import { checkIdNumber, checkPlate, cleanId, cleanPlate } from './details.ts';
import { VEHICLE_BRANDS } from './order-options.ts';

/* Finds the details we need in the words read from a VOC (geran). The words come from the customer's own phone and are
 * never sent anywhere. Anything unsure is left out, so the customer types it: a blank costs less than a wrong number. */
export type Word = { text: string; confidence: number; x0: number; y0: number; x1: number; y1: number };
type Box = Pick<Word, 'x0' | 'y0' | 'x1' | 'y1'>;
/** What we read, and where on the page, so the customer can be shown that spot. */
export type Read = { value: string; box: Box };
export type VocDetails = Partial<Record<'vehicle_registration' | 'vehicle_brand' | 'registration_date' | 'owner_name' | 'owner_id_number', Read>>;
/** Where our own copy of the reader is served from (scripts/reader.mjs). Browsers keep it for a year, so raise the number when any of it changes. */
export const READER = '/reader/1';
type Piece = Word & { words: Word[] };

/* A plate and a date have a strict shape and their own label, so a less certain reading of them is still worth showing. */
const SURE = 70, SHAPED = 30;
/** Words that stand close together on one line. A wide gap starts a new piece, so columns stay apart. */
function pieces(words: Word[]): Piece[] {
  const rows: Word[][] = [];
  for (const word of [...words].filter(({ text }) => text.trim()).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) {
    const middle = (word.y0 + word.y1) / 2;
    const row = rows.find(([first, ...rest]) => { const last = rest.at(-1) || first; return middle > last.y0 && middle < last.y1; });
    if (row) row.push(word); else rows.push([word]);
  }
  return rows.flatMap((row) => {
    const parts: Word[][] = [];
    for (const word of row.sort((a, b) => a.x0 - b.x0)) {
      const last = parts.at(-1)?.at(-1);
      if (last && word.x0 - last.x1 < 1.3 * Math.max(word.y1 - word.y0, last.y1 - last.y0)) parts.at(-1)!.push(word); else parts.push([word]);
    }
    return parts.map(join);
  });
}
const join = (words: Word[]): Piece => ({ words, text: words.map(({ text }) => text).join(' '), confidence: Math.min(...words.map(({ confidence }) => confidence)), x0: Math.min(...words.map(({ x0 }) => x0)), y0: Math.min(...words.map(({ y0 }) => y0)), x1: Math.max(...words.map(({ x1 }) => x1)), y1: Math.max(...words.map(({ y1 }) => y1)) });

/** What stands after a label: on the same line, to its right, or just under it. */
function* after(all: Piece[], label: RegExp): Generator<Piece> {
  for (const piece of all) {
    const found = label.exec(piece.text);
    if (!found) continue;
    let at = 0;
    const rest = piece.words.filter(({ text }) => { const start = at; at += text.length + 1; return start >= found.index + found[0].length && /[\p{L}\d]/u.test(text); });
    if (rest.length) yield join(rest);
    const height = piece.y1 - piece.y0, middle = (piece.y0 + piece.y1) / 2;
    yield* all.filter((other) => other.x0 >= piece.x1 && other.y0 < middle && other.y1 > middle).sort((a, b) => a.x0 - b.x0).slice(0, 2);
    yield* all.filter((other) => other.y0 >= middle && other.y0 - piece.y1 < 2 * height && other.x0 < piece.x1 && other.x1 > piece.x0 && Math.abs(other.x0 - piece.x0) < 3 * height).sort((a, b) => a.y0 - b.y0).slice(0, 1);
  }
}
const read = ({ x0, y0, x1, y1 }: Piece, value: string): Read => ({ value, box: { x0, y0, x1, y1 } });
function first(found: Iterable<Piece>, find: (piece: Piece) => string | null): Read | undefined {
  for (const piece of found) { const value = find(piece); if (value) return read(piece, value); }
}

const digits = (text: string) => text.replace(/[OoQD]/g, '0').replace(/[Il|]/g, '1');
/** Letters first, then up to four digits, then sometimes a letter. Only the digits may be misread letters. */
function plateIn({ words }: Piece): string | null {
  for (let start = 0; start < Math.min(words.length, 3); start++) for (let end = Math.min(words.length, start + 3); end > start; end--) {
    const part = join(words.slice(start, end)), text = cleanPlate(part.text).replace(/^[^A-Z]+|[^A-Z0-9]+$/g, '');
    const found = /^([A-Z]{1,3})([0-9]{1,4})([A-Z]?)$/.exec(text);
    if (found && part.confidence >= SHAPED && !checkPlate(text)) return `${found[1]} ${found[2]}${found[3] ? ` ${found[3]}` : ''}`;
  }
  return null;
}
function idIn({ words }: Piece): string | null {
  for (const word of [...words, join(words.slice(0, 3))]) {
    const text = cleanId(word.text).replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, ''), id = /^[\dOQDIL|]{12}$/.test(text) ? digits(text.replace(/L/g, '1')) : text;
    if (word.confidence >= SURE && !checkIdNumber(id)) return id;
  }
  return null;
}
const MONTHS = ['JAN', 'FEB', 'MA[RC]', 'APR', 'ME[IY]|MAY', 'JUN', 'JUL', 'AUG|OGO', 'SEP', 'O[CK]T', 'NOV', 'DE[CS]|DIS'].map((month) => new RegExp(`^(${month})`));
function dateIn({ text, confidence }: Piece): string | null {
  const found = /(\d{1,2})\s?[/.\- ]\s?(\d{1,2}|[A-Z]{3,9})\s?[/.\- ]\s?(\d{4})/.exec(text.toUpperCase());
  if (!found || confidence < SHAPED) return null;
  const month = /\d/.test(found[2]) ? Number(found[2]) : MONTHS.findIndex((name) => name.test(found[2])) + 1, day = Number(found[1]);
  const date = `${found[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, time = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(time.getTime()) && time.toISOString().slice(0, 10) === date && date >= '1990' && time.getTime() < Date.now() ? date : null;
}
function nameIn({ words }: Piece): string | null {
  const kept = words.slice(words.findIndex(({ text }) => /[\p{L}\d]/u.test(text)));
  const stop = kept.findIndex(({ text }) => /\d{2}/.test(text) || !/^[\p{Lu}@'’./&()-]+$/u.test(text)), used = join(stop < 0 ? kept : kept.slice(0, stop));
  return used.words.length > 1 && used.confidence >= SURE && used.text.length <= 150 && !/PEMILIK|PEMUNYA|ALAMAT|PENDAFTARAN|JALAN/.test(used.text) ? used.text : null;
}
const plain = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, '');
function brandIn({ text }: Piece): string | null {
  const start = plain(text);
  return [...VEHICLE_BRANDS].sort((a, b) => b.length - a.length).find((brand) => plain(brand) && start.startsWith(plain(brand))) || null;
}

/* Old and new certificates word their labels differently, so each has a few forms. Letters that are easily misread are left loose. */
const LABELS = {
  plate: /N[O0]\.?\s*PENDAFTARAN|REGISTRATION N[O0]/i,
  date: /TARIKH (PENDAFTARAN|DAFTAR)|REGISTRATION DATE|DATE OF REGISTRATION/i,
  name: /NAMA (PEMILIK|PEMUNYA)( BERDAFTAR)?( ?\/? ?OWNER.?S? NAME)?|OWNER.?S? NAME/i,
  id: /N[O0]\.?\s*(ID|PENGENALAN|KAD PENGENALAN|K\/?P|SYARIKAT|PENDAFTARAN SYARIKAT)\b|OWNER.?S? ID( N[O0])?/i,
  brand: /BUATAN(\s*\/?\s*(NAMA )?MODEL)?|\bMAKE\b/i
};
export function readVocWords(words: Word[]): VocDetails {
  const all = pieces(words), found: VocDetails = {
    vehicle_registration: first(after(all, LABELS.plate), plateIn), registration_date: first(after(all, LABELS.date), dateIn),
    owner_name: first(after(all, LABELS.name), nameIn), owner_id_number: first(after(all, LABELS.id), idIn),
    vehicle_brand: first(after(all, LABELS.brand), brandIn)
  };
  /* When a label could not be read, take a value only if exactly one thing on the page looks like it. */
  const only = (find: (piece: Piece) => string | null) => {
    const hits = all.flatMap((piece) => { const value = find(piece); return value ? [read(piece, value)] : []; });
    return hits.length && hits.every(({ value }) => value === hits[0].value) ? hits[0] : undefined;
  };
  found.owner_id_number ||= only((piece) => { const id = idIn(piece); return id && /^\d{12}$/.test(id) ? id : null; });
  found.vehicle_registration ||= only((piece) => /^[A-Z]{1,3} ?\d{2,4}( ?[A-Z])?$/.test(piece.text) && !/^NO/.test(piece.text) ? plateIn(piece) : null);
  found.vehicle_brand ||= only((piece) => piece.words[0].confidence >= SURE && /^[A-Z]/.test(piece.text) ? brandIn(piece) : null);
  found.owner_name ||= only((piece) => /\b(BIN|BINTI|A\/L|A\/P|BHD)\b/.test(piece.text) ? nameIn(piece) : null);
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value)) as VocDetails;
}
