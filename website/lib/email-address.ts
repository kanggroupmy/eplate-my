/* Checks used both while the customer types and again on the server. */
export const cleanEmail = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';
export const isEmail = (email: string) => email.length <= 254 && /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(email);

const COMMON = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'live.com', 'yahoo.com.my', 'live.com.my'];
/** Real services that look like a slip of a common one. */
const REAL = new Set([...COMMON, 'ymail.com', 'mail.com', 'email.com', 'googlemail.com', 'hotmail.my', 'outlook.my', 'me.com', 'mac.com', 'msn.com', 'aol.com', 'gmx.com', 'yahoo.co', 'live.my']);

/** How many letters to add, drop, change or swap to get from one word to the other. */
function slips(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? j ? 0 : i : j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
  }
  return rows[a.length][b.length];
}

/** The address they probably meant, such as gmail.com for gmail.con, or "" when it looks right. */
export function suggestEmail(value: string): string {
  const email = cleanEmail(value), at = email.lastIndexOf('@'), domain = email.slice(at + 1);
  if (!isEmail(email) || REAL.has(domain)) return '';
  const close = COMMON.map(common => ({ common, distance: slips(domain, common) })).sort((a, b) => a.distance - b.distance)[0];
  const meant = close.distance <= 2 ? close.common : domain.replace(/\.(con|cim|cmo|ocm|vom|xom|comm|coom)$/, '.com');
  return meant === domain ? '' : `${email.slice(0, at + 1)}${meant}`;
}
