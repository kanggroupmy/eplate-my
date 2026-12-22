import { suggestEmail } from '../lib/email-address.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkIdNumber, checkPlate, geranType } from '../lib/details.ts';

test('plate slips are caught and real plates pass', () => {
  for (const plate of ['JB 1234', 'w 1 a', 'VAB1234', 'QAA 1234 A', 'PUTRAJAYA 1', 'G1M 88']) assert.equal(checkPlate(plate), '', plate);
  for (const plate of ['', 'JBC', '1234', 'JB 12345', 'JB-1234']) assert.notEqual(checkPlate(plate), '', plate);
});
test('IC and SSM slips are caught and real formats pass', () => {
  for (const id of ['901010-10-1010', '000229011234', '202001012345', '198501001234', '123456-X', 'JM0123456-X', '001234567-A']) assert.equal(checkIdNumber(id), '', id);
  for (const id of ['', '90101010101', '9010101010101', '901310101010', '900230101010', '90101O101010']) assert.notEqual(checkIdNumber(id), '', id);
});
test('a geran file is judged by its contents', () => {
  assert.equal(geranType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(geranType(new TextEncoder().encode('%PDF-1.7')), 'application/pdf');
  assert.equal(geranType(new TextEncoder().encode('<html><script>')), null);
  assert.equal(geranType(new Uint8Array()), null);
});
test('mistyped email addresses get a suggestion, and real ones do not', () => {
  for (const [typed, meant] of [['siti@gmail.con', 'siti@gmail.com'], ['Siti@gmial.com', 'siti@gmail.com'], ['a@gmail.co', 'a@gmail.com'], ['a@hotmial.com', 'a@hotmail.com'], ['a@yaho.com.my', 'a@yahoo.com.my'], ['a@workshop.con', 'a@workshop.com'], ['a@iclod.com', 'a@icloud.com']]) assert.equal(suggestEmail(typed), meant, typed);
  for (const fine of ['siti@gmail.com', 'a@ymail.com', 'a@mail.com', 'a@yahoo.com.my', 'a@petronas.com.my', 'a@utm.my', 'a@maybank.com', 'not an email', 'a@live.my', 'a@proton.me']) assert.equal(suggestEmail(fine), '', fine);
});
