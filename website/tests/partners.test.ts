import test from 'node:test';
import assert from 'node:assert/strict';
import { testDb } from './sqlite.ts';
import { checkPartner, KEEP_MONTHS, listApplications, markContacted, removeApplication, saveApplication, STATES } from '../lib/partners.ts';
import { partnerEmail } from '../lib/providers/email.ts';

const form = { workshop: '  Kedai  Tayar Ali ', contact: 'Ali bin Abu', phone: '012-345 6789', email: 'Ali@Example.test', state: 'Penang', town: 'Butterworth', ssm: '123456-x', onJpjList: 'yes', weekly: '6 to 10' };
const field = (change: Record<string, unknown>) => { const checked = checkPartner({ ...form, ...change }); return 'field' in checked ? checked.field : ''; };

test('an application is tidied, and each wrong answer is named', () => {
  assert.deepEqual(checkPartner(form), { partner: { ...form, workshop: 'Kedai Tayar Ali', phone: '60123456789', email: 'ali@example.test', ssm: '123456X', onJpjList: true } });
  for (const [name, values] of Object.entries({ workshop: ['', 'see www.spam.test', 'https://spam.test', '<b>x</b>', 'x'.repeat(101), 5], contact: [''], phone: ['', '123', 'abc'], email: ['', 'ali'], state: ['', 'Johor', 'Singapore'], town: [''], ssm: ['', '901010101010', '12'], onJpjList: [undefined, true, 'maybe'], weekly: ['', '7'] }))
    for (const value of values) assert.equal(field({ [name]: value }), name, `${name}: ${value}`);
});
test('Johor Bahru stays ours, the rest of Johor can apply', () => {
  for (const town of ['Johor Bahru', 'johor baru', 'JB', 'Taman Permas Jaya', 'Skudai', 'Pasir Gudang']) assert.equal(field({ state: STATES[0], town }), 'town', town);
  for (const town of ['Batu Pahat', 'Muar', 'Kluang']) assert.equal(field({ state: STATES[0], town }), '', town);
});
test('applications are listed, marked, removed, and deleted when old', async () => {
  const db = testDb(), checked = checkPartner(form);
  assert.ok('partner' in checked);
  const first = await saveApplication(db, checked.partner), second = await saveApplication(db, checked.partner);
  await markContacted(db, first, true);
  assert.deepEqual((await listApplications(db)).filter(item => item.contacted_at).map(item => item.id), [first]);
  await markContacted(db, first, false);
  assert.ok((await listApplications(db)).every(item => !item.contacted_at));
  await removeApplication(db, second);
  assert.deepEqual((await listApplications(db)).map(item => item.id), [first]);
  const old = new Date(); old.setUTCMonth(old.getUTCMonth() - KEEP_MONTHS); old.setUTCDate(old.getUTCDate() - 1);
  db.raw.prepare('UPDATE partner_applications SET created_at=?').run(old.toISOString());
  assert.deepEqual(await listApplications(db), []);
});
test('the alert says where, and never who', () => {
  const email = partnerEmail('https://eplate.my/admin/?tab=partners', 'Penang');
  assert.match(email.subject, /Penang/);
  assert.match(email.html, /tab=partners/);
});
