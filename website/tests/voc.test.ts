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
test('reads the certificates JPJ has printed over the years', () => {
  /* The MyJPJ app and the printed "Sijil Pemilikan Kenderaan". */
  assert.deepEqual(values(page(['SIJIL PEMILIKAN KENDERAAN', 300, 0], ['No. Pendaftaran', 20, 1], [': JTU1153', 500, 1], ['No. ID', 20, 2], [': 910318016957', 500, 2], ['Nama Pemunya Berdaftar', 20, 3], [': KUMAR A/L CONTOH RAJ', 500, 3], ['Alamat', 20, 4], [': 12A JALAN CONTOH 1', 500, 4], ['No. Chasis/No. Enjin', 20, 5], [': LBP0KBWFT0 / TZ200', 500, 5], ['Buatan/Nama Model', 20, 6], [': BYD / ATTO 3', 500, 6], ['Jenis Badan/Tahun Dibuat', 20, 7], [': MOTOKAR / 2026', 500, 7], ['Tarikh Pendaftaran', 20, 8], [': 05/07/2026', 500, 8], ['Syarat Pendaftaran 1', 20, 9], [': -', 500, 9])), whole);
  /* The older "Perakuan Pendaftaran Kenderaan": the owner's number stands alone at the end of the name line. */
  assert.deepEqual(values(page(['PERAKUAN PENDAFTARAN KENDERAAN', 300, 0], ['NO. PENDAFTARAN:', 200, 1], ['JQU 1153', 500, 1], ['No. Siri A', 900, 1], ['9990001', 1060, 1], ['Nama Pemunya', 20, 3], [': CONTOH MAJU SDN. BHD.', 300, 3], ['123456-X', 900, 3], ['Berdaftar', 20, 4], ['[SKT]', 900, 4], ['Alamat', 20, 5], [': NO 12A JALAN CONTOH 1', 300, 5], ['No. Enjin', 20, 6], [': 4G15-000000', 300, 6], ['B.G.1', 900, 6], [': 6000', 1060, 6], ['Buatan', 20, 7], [': MAZDA', 300, 7], ['B.G.10', 900, 7], ['Tahun Dibuat', 20, 8], [': 2008', 300, 8], ['Tarikh Pendaftaran', 20, 9], [': 18/11/2008', 300, 9])),
    { vehicle_registration: 'JQU 1153', registration_date: '2008-11-18', owner_name: 'CONTOH MAJU SDN. BHD.', owner_id_number: '123456X', vehicle_brand: 'Mazda' });
});
test('reads a faint copy where some letters come out wrong', () => {
  assert.deepEqual(values(page(['Mo. Pendsftaran', 20, 1], [': JOU1153', 500, 1], ['Nema Pemynya Berdaftar', 20, 2], [': CONTOH MAJU SON. BHD,', 500, 2], ['ikh Pendaftaran', 60, 3], [': 05/07/2026', 500, 3], ['Syarat Pendaftaran 1', 20, 4])), { vehicle_registration: 'JQU 1153', owner_name: 'CONTOH MAJU SDN. BHD.', registration_date: '2026-07-05' });
  assert.deepEqual(values(page(['B.G. 11', 20, 1], ['BG 110', 500, 1], ['EX 30', 20, 2])), {}, 'weights and models are not plates');
});
test('leaves out what it is not sure of', () => {
  assert.deepEqual(values(page(['No. Pendaftaran', 20, 1], ['JTU1153', 500, 1, 10], ['Nama Pemilik', 20, 2], ['KUMAR A/L CONTOH', 500, 2, 40], ['Tarikh Pendaftaran', 20, 3], ['35/07/2026', 500, 3], ['No. Pengenalan', 20, 4], ['919918016957', 500, 4])), {});
  assert.deepEqual(values(page(['Tarikh Cetakan', 20, 1], ['14/11/2026', 500, 1], ['NO 12, JALAN CONTOH 3/4', 20, 2])), {}, 'a printing date or an address is never used');
  assert.deepEqual(values(page(['910318016957', 20, 1], ['920418016957', 20, 2])), {}, 'two possible IC numbers and no label');
});
test('says where on the page each detail was read', () => {
  assert.deepEqual(readVocWords(page(['No. Pendaftaran', 20, 1], ['JTU1153', 500, 1])).vehicle_registration, { value: 'JTU 1153', box: { x0: 500, y0: 40, x1: 584, y1: 64 } });
});
