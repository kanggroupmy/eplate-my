import assert from 'node:assert/strict';
import test from 'node:test';
import { readVocWords, type Word } from '../lib/voc.ts';

/** Lays text out as words on a page: each entry is what is printed, then its left edge and line. */
const page = (...lines: [string, number, number, number?][]): Word[] => lines.flatMap(([text, x, line, confidence = 92]) => {
  let left = x;
  return text.split(' ').map((word) => { const x0 = left, x1 = x0 + word.length * 12; left = x1 + 10; return { text: word, confidence, x0, x1, y0: line * 40, y1: line * 40 + 24 }; });
});
const values = (words: Word[]) => Object.fromEntries(Object.entries(readVocWords(words)).map(([name, read]) => [name, read.value]));
const whole = { vehicle_registration: 'JTU 1153', registration_date: '2026-07-05', owner_name: 'KUMAR A/L CONTOH RAJ', owner_id_number: '910318016957', vehicle_brand: 'BYD' };

test('reads details beside, after or under their labels', () => {
  assert.deepEqual(values(page(['No. Pendaftaran', 20, 1], [': JTU1153', 500, 1], ['Nama Pemilik', 20, 2], [': KUMAR A/L CONTOH RAJ', 500, 2], ['No. Pengenalan', 20, 3], [': 910318016957', 500, 3], ['Buatan / Nama Model', 20, 4], [': BYD / ATTO 3', 500, 4], ['No. Enjin', 20, 5], [': LBP0KBWFT0', 500, 5], ['Tarikh Pendaftaran', 20, 6], [': 05/07/2026', 500, 6], ['Tarikh Cetakan', 20, 7], [': 14/11/2026', 500, 7])), whole);
  assert.deepEqual(values(page(['No. Pendaftaran / Registration No.', 20, 1], ['Tarikh Pendaftaran / Registration Date', 800, 1], ['JTU 1153', 20, 2], ['05/07/2026', 800, 2], ['Nama Pemilik / Owner Name', 20, 4], ['No. ID Pemilik / Owner ID No.', 800, 4], ['KUMAR A/L CONTOH RAJ', 20, 5], ['910318-01-6957', 800, 5], ['Buatan / Make', 20, 7], ['BYD', 20, 8])), whole);
  assert.deepEqual(values(page(['NO. PENDAFTARAN : JTU1153', 20, 1], ['TARIKH PENDAFTARAN : 05/07/2026', 800, 1], ['BUATAN/NAMA MODEL : BYD / ATTO 3', 20, 2], ['NAMA PEMUNYA BERDAFTAR : KUMAR A/L CONTOH RAJ', 20, 3], ['NO. K/P / NO. SYARIKAT : 910318016957', 20, 4])), whole);
});
test('leaves out what it is not sure of', () => {
  assert.deepEqual(values(page(['No. Pendaftaran', 20, 1], ['JTU1153', 500, 1, 10], ['Nama Pemilik', 20, 2], ['KUMAR A/L CONTOH', 500, 2, 40], ['Tarikh Pendaftaran', 20, 3], ['35/07/2026', 500, 3], ['No. Pengenalan', 20, 4], ['919918016957', 500, 4])), {});
  assert.deepEqual(values(page(['Tarikh Cetakan', 20, 1], ['14/11/2026', 500, 1], ['NO 12, JALAN CONTOH 3/4', 20, 2])), {}, 'a printing date or an address is never used');
  assert.deepEqual(values(page(['910318016957', 20, 1], ['920418016957', 20, 2])), {}, 'two possible IC numbers and no label');
});
test('says where on the page each detail was read', () => {
  assert.deepEqual(readVocWords(page(['No. Pendaftaran', 20, 1], ['JTU1153', 500, 1])).vehicle_registration, { value: 'JTU 1153', box: { x0: 500, y0: 40, x1: 584, y1: 64 } });
});
