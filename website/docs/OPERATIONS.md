# Running the order system

See `HANDOFF.md` for the design and launch steps, `PROVIDERS.md` for ToyyibPay and email, and `../../apps/data-api/README.md` for the database.

## Run it locally

1. In `apps/data-api`: `npm install`, write `DATA_API_SECRET` and `CRON_SECRET` (32 characters or more) to `.dev.vars`, then `npm run migrate:local` and `npm run dev`.
2. In `website`: set `.env.local` from `.env.example` with the same two secrets, `DATA_API_URL=http://127.0.0.1:8787`, both site addresses as `http://localhost:3000`, fake payment and email modes. Then `npm run dev`.

Fake checkout never marks an order paid.

## Add staff

The person signs in once at `/order/?account=1`. Then, with the owner's approval:

```sql
INSERT INTO staff(user_id, role) SELECT id, 'admin' FROM users WHERE email = 'person@example.com';
```

The person then opens `/admin/`, signs in with the emailed link and chooses a password (12 characters or more). Staff need both the link and the password, and are asked for the password again after 12 hours. Until it is entered they are an ordinary customer, and `/order/` always treats them as one, so staff can order for their own car.

Forgotten password: there is no reset by email, because someone inside the mailbox could then open the staff pages alone. With the owner's approval, clear it, then have the person choose a new one straight away:

```sql
UPDATE staff SET password_hash = NULL WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com');
```

The owner allows only one staff login (22 December 2026): 1automotoring@gmail.com. Add another only if they ask.

Roles are `admin`, `operator` (everything except corrections and bill recovery) and `installer`. Staff use `/admin/`, installers use `/installer/`. To remove someone, delete their `staff` and `sessions` rows.

## Daily work

1. An email says a new order is paid. Open it from the link and compare the geran with the details beside it. Do this before you open the JPJePlate portal: each check there costs RM5, even if it fails.
   If the email says it is waiting for the VOC (Geran), there is nothing to do yet. The staff page lists who still owes one. We remind them after 1, 3 and 7 days, then call them. After 30 days, cancel the order and refund it.
2. If a detail is wrong or the photo is unclear, open "Something is wrong" and say what. If every line matches, copy the details into the portal, tick the lines and mark it submitted. If the portal check fails because of the customer, ask for a fix and tick the RM10 recheck fee. If the mistake is ours, leave it unticked. Later, press "Plates have arrived".
3. The usual fitting times (every 30 minutes, one car, Monday to Friday 9 am to 5 pm, Saturday 9 am to 12 noon) open by themselves for the next 3 weeks. Close holidays under Fittings: open the day's "Free times", then "Close the whole day". Add or reopen a time under Settings. To change the usual times, edit `lib/fitting.ts`; times already open keep the old pattern until staff close them.
4. After fitting, mark the order fitted here and upload the fitting proof in the portal.

Cancelling a paid order does not send money back. Refund it separately and add a note.

## When something is wrong

- **Paid but still waiting for payment:** "Check with ToyyibPay". If the bill was never saved, an admin can enter its code from ToyyibPay.
- **Emails not arriving:** open "Emails" on the order. `failed` rows are not retried. After fixing the cause, set `status='pending', attempts=0` on them in D1.
- **Lost data:** D1 can be restored to any minute of the last 7 days (30 on the paid plan). Afterwards compare payments with ToyyibPay.
- **Site trouble:** revert the merge that removed WhatsApp ordering and publish, to bring back the WhatsApp form. Existing orders keep working.

Never log or paste IC numbers, secrets or sign-in links. The `/api/health/` page says only whether everything is set up.
