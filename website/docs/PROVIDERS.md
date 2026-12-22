# Provider setup and reconciliation

No account settings, real bills, messages or production data were changed during local implementation. Production acceptance requires accounts controlled by the business.

## ToyyibPay

Set server-only `TOYYIBPAY_SECRET_KEY`, `TOYYIBPAY_CATEGORY_CODE`, `PAYMENT_PROVIDER_MODE=live`, and matching HTTPS `APP_URL` / `NEXT_PUBLIC_SITE_URL`. Never give these a `NEXT_PUBLIC_` name. Checkout offers online banking (FPX), and DuitNow QR when `TOYYIBPAY_DUITNOW_QR=true`, which needs ToyyibPay to activate it on the account first. Cards are never offered. The workshop pays the fees, so the customer pays the stored order amount. Confirm merchant fee settings before launch.

The authenticated payment endpoint reserves a single pending payment before contacting the provider. It sends the database amount in sen and the order UUID as the external reference. It stores the returned bill identifier before exposing checkout. A timed-out create request remains reserved for manual investigation; blindly retrying could create duplicate payable bills. Operators must inspect ToyyibPay and the order audit before resolving an uncertain reservation. A bill returned but not stored is retained as a safe identifier in the audit when the database is available.

Callback URL: `https://<canonical-host>/api/webhooks/toyyibpay/`. Browser return URL opens `/order/?order=<uuid>` and never confirms payment. Callback requests must be form-encoded and pass the provider's documented MD5 signature. Server reconciliation independently checks `getBillTransactions` for successful state, the external order reference, exact amount and a valid transaction reference. Currency is fixed to MYR in application and database; the provider response does not expose an independent currency field. Payment confirmation is transactional and has unique bill and transaction references. Repeated or late callbacks cannot regress a paid order. Staff can use payment reconciliation in the order interface to recover a missing callback.

Sandbox requires a separate sandbox account and `PAYMENT_PROVIDER_MODE=sandbox` in a nonproduction runtime. Fake checkout additionally requires `ALLOW_LOCAL_FAKE_PROVIDERS=true`; it does not mark any order paid. Both modes fail closed under production runtime or Vercel production environment. Use a local development server for fake mode; production builds intentionally reject fake providers.

Acceptance: create a sandbox bill, complete simulated successful/failed payments, verify wrong signature and wrong amount rejection, replay successful callbacks concurrently, send late failure callbacks, and check one payment, history entry and email. Then perform an explicitly approved low-value live merchant checkout and refund according to the merchant's procedure. Local tests are not evidence of live merchant acceptance.

Reference checked September 2026: [ToyyibPay API reference](https://toyyibpay.com/apireference/), especially callback hashing and transaction lookup.

## Email (Resend)

Set `RESEND_API_KEY` (a sending-only key limited to `eplate.my`), `EMAIL_FROM` (a verified sender), `STAFF_ALERT_EMAIL`, and optionally `EMAIL_REPLY_TO`. This sends sign-in links and order updates.

Order emails contain the plate number, fitting time and a link to the signed-in order page. They never contain names, phone numbers, IC or SSM numbers, payment details or the reason a detail needs fixing. The message id is sent as Resend's `Idempotency-Key`, which it keeps for 24 hours. All eight attempts fit inside that time, so a retry after a timeout does not send twice. `POSSIBLE_DUPLICATE` means the wording changed between attempts and the first may have arrived: check Resend first.

Emails go out right after the action that caused them. The Worker's five-minute schedule calls `/api/notifications/dispatch/` with `CRON_SECRET` to send anything still waiting.

For local use set `EMAIL_PROVIDER_MODE=fake` and `ALLOW_LOCAL_FAKE_PROVIDERS=true`; the sign-in link is printed by `next dev`.

Acceptance: receive every email in a real inbox, check spam placement, and confirm a retry after a forced failure.
