import test from 'node:test';
import assert from 'node:assert/strict';
import { invoicePdf } from '../lib/invoice-pdf.ts';
test('PDF escapes untrusted labels and has valid byte offsets', () => {
  const output = new TextDecoder().decode(invoicePdf({ number: 'EP(test)\\', orderId: '11111111-1111-4111-8111-111111111111', registration: 'ABC123', date:'06/09/2026', items:[['Official JPJePlate set','RM 98.00'],['Service and fitting','RM 70.00']], amount:'RM 168.00', paid:true, company:'Example Sdn. Bhd. 202001012345 (123456-X)', workshop:'Example workshop', address:'Example address' }));
  assert.ok(output.startsWith('%PDF-1.4'));
  assert.ok(output.includes('EP\\(test\\)\\\\'));
  for (const text of ['RM 98.00', 'RM 70.00', 'RM 168.00']) assert.ok(output.includes(text), text);
  assert.ok(output.includes('Example Sdn. Bhd. 202001012345 \\(123456-X\\)'));
  assert.ok(!output.includes('JavaScript'));
  const xref = Number(output.match(/startxref\n(\d+)/)?.[1]);
  assert.equal(output.slice(xref, xref+4), 'xref');
  const offsets = [...output.matchAll(/(\d{10}) 00000 n/g)].map(match => Number(match[1]));
  offsets.forEach((offset,index) => assert.ok(output.slice(offset).startsWith(`${index+1} 0 obj`)));
});
