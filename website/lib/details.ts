/* Checks used both while the customer types and again on the server. Each returns what is wrong, or "". */
export const cleanId = (value: string) => value.toUpperCase().replace(/[\s-]/g, '');
export const cleanPlate = (value: string) => value.toUpperCase().replace(/\s/g, '');

export function checkPlate(value: string): string {
  const plate = cleanPlate(value);
  if (!plate) return 'Enter the plate number.';
  if (!/^[A-Z0-9]{2,15}$/.test(plate)) return 'Use only letters and numbers in the plate number.';
  if (!/[A-Z]/.test(plate) || !/\d/.test(plate)) return 'Check the plate number. It needs both letters and numbers, such as JB 1234.';
  if (/\d{5}/.test(plate)) return 'Check the plate number. It has too many digits.';
  return '';
}

/** Twelve digits starting with a year and type, or the older digits and a letter. */
const isSsm = (id: string) => /^(\d{5,7}|\d{9}|[A-Z]{2}\d{7})[A-Z]$/.test(id) || /^(19|20)\d{2}0[1-6]\d{6}$/.test(id);
export const checkSsm = (value: string) => !cleanId(value) ? 'Enter your SSM number.' : isSsm(cleanId(value)) ? '' : 'Check the SSM number. It looks like 202001012345 or 123456-X.';

/** MyKad: 12 digits starting with a birth date. SSM: 12 digits starting with a year and type, or the older digits and a letter. */
export function checkIdNumber(value: string): string {
  const id = cleanId(value);
  if (!id) return 'Enter the IC or SSM number.';
  if (isSsm(id)) return '';
  if (/^\d+$/.test(id) && id.length !== 12) return `An IC has 12 digits. You typed ${id.length}.`;
  if (!/^\d{12}$/.test(id)) return 'Check the IC or SSM number. An IC has 12 digits and no letters.';
  // Leap years repeat every four years, so either century gives the same answer for real birthdays.
  const [year, month, day] = [2000 + Number(id.slice(0, 2)), Number(id.slice(2, 4)), Number(id.slice(4, 6))];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day && month > 0 ? '' : 'Check the IC number. The first 6 digits must be a birth date (YYMMDD).';
}

export const MAX_GERAN_BYTES = 4 * 1024 * 1024;
/** Reads the first bytes, because a file's name and stated type can be wrong. */
export function geranType(bytes: Uint8Array): string | null {
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  return starts(0x25, 0x50, 0x44, 0x46, 0x2d) ? 'application/pdf' : null;
}
