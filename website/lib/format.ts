// Prefix spreadsheet formulas before escaping CSV delimiters.
export function csvCell(value: unknown): string {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
}
export function normalizeMalaysianPhone(value: unknown): string {
  if (typeof value !== 'string' || !/^[+\d\s()-]{8,24}$/.test(value)) throw new Error('Enter a valid Malaysian phone number.');
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0060')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '60' + digits.slice(1);
  if (!/^60\d{8,10}$/.test(digits)) throw new Error('Enter a valid Malaysian phone number.');
  return digits;
}
