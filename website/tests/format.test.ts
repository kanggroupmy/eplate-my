import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell } from '../lib/format.ts';
test('CSV neutralizes formulas, whitespace formula bypasses, quotes and delimiters',()=>{
 for(const value of ['=SUM(A1)','+601234','-1','@SUM(A1)','\t=1'])assert.ok(csvCell(value).startsWith('"\''));
 assert.equal(csvCell('Owner,"name"'),'"Owner,""name"""');
 assert.equal(csvCell(null),'""');
});

test('Malaysian phone input normalizes international and local presentation', async () => {
  const { normalizeMalaysianPhone } = await import('../lib/format.ts');
  assert.equal(normalizeMalaysianPhone('+60 12-345 6789'), '60123456789');
  assert.equal(normalizeMalaysianPhone('012-3456789'), '60123456789');
  assert.throws(() => normalizeMalaysianPhone('+44 1234567890'));
  assert.throws(() => normalizeMalaysianPhone('60123abc'));
});
