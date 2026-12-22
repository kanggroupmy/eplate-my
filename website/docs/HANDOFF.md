# Handoff — current update 11 September 2026

**Price, 22 December 2026:** RM168 per car, approved by the owner (was RM150). It is set once, as `PRICE_MYR` in `lib/domain.ts`; the FAQ shows the split, RM98 official plate plus RM70 service and fitting. The guide's address still ends in `rm150` so that old links and search results keep working. The retired root static pages still say RM150.

## Public site redesign — 16 December 2026

New design and logo approved by the owner. Public pages, guides and `/order/` were rebuilt; all public URLs are unchanged. Brand spelling on public pages is now `eplate.my`.

- `/order/` now collects car type, plate, brand, model and name, then opens WhatsApp with the message filled in. Nothing is sent to or stored by the site. It replaces the sign-in form only as the default view, because the production database is paused and `/api/health/` returns 503.
- `/order/` always opens online ordering. The WhatsApp form is gone, at the owner's request (22 December 2026). Sign-in now returns to `/order/?account=1`. Staff use `/admin/` and `/installer/` directly; the public footer no longer links to them.
- Plate pictures are drawn in the browser by `components/plate/relief.ts`. Security marks say SAMPLE and the QR code is not real; keep it that way.
- The hero photo `public/images/plate/hero-dusk.jpg` is a render of "Tesla White car" (aarajesh, Sketchfab, CC BY 4.0), repainted with badges removed. Keep the credit under "Look closer" and the "not affiliated" line in the footer. It is drawn to scale: 6.2 plates wide, plate centre at 50% / 61.54%.
- The hero turns as you scroll (`components/home/CarTurn.tsx`, drawn by `turn-gl.ts`). It is 120 rendered pictures plus a small motion map, `public/images/turn/field.png`, not live 3D: WebGL shifts and blends the two nearest pictures, so every position in between is drawn exactly and slow scrolling has no steps. Two cuts: `turn/w` (wide screens) and `turn/t` (tall screens), each with small copies in `lo/` that load for everyone, sharp pictures that load once the visitor scrolls, and a sharper `end.webp` for where the turn rests. The car follows the scroll through a spring with a top speed. Scrolling down by hand stops on the front view (`pause` in CarTurn, `html.pause`), at the owner's request: one flick always ends there and the next carries straight on, so the stop has no set length. Links and keys are not held up. On phones (979px and narrower) the turn is shorter (`--room`), so about one swipe takes the car round, and it follows the finger more tightly (`GLIDE`). The scroll curve (`frameAt`) lingers on the rear and front plates and sweeps past the side: the owner asked for this. `TOP` caps the speed at about 2.5 degrees a frame at 60 frames a second; above about 240 steps a second the car visibly skips. Small pictures load spread over the whole turn, so an early scroll already has something to show, and sharp ones are never uploaded while the car moves fast. Browsers keep everything in `public/images/turn` for a year: raise `VERSION` in `CarTurn.tsx` whenever a file there changes. Fast movement gets motion blur along the motion map (`SHUTTER`); the live plates lie on top and stay sharp. The canvas is never larger than the screen shows, and after a turn that stuttered it drops a step (`DETAIL`), going back if that did not help. The first 17 small pictures load right after the first paint, the rest after the page. `data/car-turn.json` holds where the rear plate, front plate and windscreen sticker sit (two steps per picture), so the visitor's own number is drawn on live. Picture 000 must match `hero-dusk.jpg`; change them together. Visitors with reduced motion, data saver or no WebGL get the still hero only.
- The ordinary black plate is a fixed long plate, 520 x 112 mm. Its letters follow JPJ (70 mm high, 40 mm wide), except that W and M keep their natural wider shape, at the owner's request.
- The official RM98 price appears in FAQs only, at the owner's request.
- Left out until the owner supplies them: proof for an "authorised installer" claim, real fitting photos, refund terms, privacy policy (retention periods and contact).
- No change to migrations, API routes, providers, DNS, Cloudflare Workers or the legacy `apps/order/` code. `eplate.my` still serves the old Cloudflare site.

Checks: lint, typecheck, 17 tests, database scenario, production build and `test:seo` with runtime routes passed. Browser walkthrough at 1280 and 375 px covered the order form, all internal links and the interactive home sections.

## Online ordering rebuilt on Cloudflare D1 — 22 December 2026 (branch only, not on the live site)

This replaces every older note below about Supabase, WhatsApp messages, document uploads and VIN. The owner chose Cloudflare D1 and ToyyibPay (online banking and DuitNow QR, no cards), wants customers to order without WhatsApp, and serves on-the-road cars only. Later the same day the owner asked for a geran upload, so staff can catch wrong details before paying RM5 for a JPJ check, and a RM10 fee when a check fails because of the customer.

How it fits together:

- The site stays on Vercel. It reaches D1 through a small private Worker, `apps/data-api`, with a shared secret. The Worker also keeps geran files in the private R2 bucket `eplate-geran`; keep its public access off.
- `lib/orders.ts` holds every order rule. `apps/data-api/migrations` holds the tables. Each change is one transaction, and the audit row's order number makes clashing changes start again instead of overwriting each other.
- The form asks for what the JPJePlate dealer portal asks: plate, brand, registration date, owner's name, mobile and IC or SSM number. Staff copy these into the portal by hand. Fitting proof is uploaded to the portal, not here. The portal's optional RM150 screw bit set is left out; the owner has not decided on it.
- The customer's screens share the look of the WhatsApp form, at the owner's request: `OrderShell` (progress, one short step, live plate and price), `CarType`, then the steps in `VehicleOrderForm`. `client.ts` holds what these and the staff pages share.
- `orders.item` says what an order is for: a new set or a replacement part. Names, prices and wording are `ITEMS` in `lib/domain.ts`. It can change only while the order is a draft. Replacement receipts show one line, because how the price splits is not confirmed as official. Apply migration 0005 before publishing this code.
- New customers order without opening an email. `POST /api/auth/guest/` makes a separate `users` row with `guest_email` set and a session for this browser, so typing an address opens nothing that belongs to it. Someone who proves the address with a link can follow the guest's order (`owns` in `lib/orders.ts`) but not see its IC number, phone or geran (`hidesPapers`), because the guest may have mistyped it. Opening the link in the guest's own browser moves the orders into the real account. Spam limits: `limitDaily`. Apply migration 0006 before publishing this code.
- `/check/` finds an order by plate: `POST /api/auth/find/` answers the same at once whether or not there is one, then emails sign-in links after the response (`linksForPlate`, limits beside it in `lib/accounts.ts`: per visitor, plate, account and site). A hidden form field catches simple robots. If it is ever abused, add Cloudflare Turnstile, which needs a widget, a Vercel secret and a line in the privacy policy.
- `users.name` is what the customer asked to be called, for the "Hey, …" greeting (`Hello` in `OrderShell`). It is not the car owner's name. Apply migration 0004 before publishing this code.
- Staff pages (`app/admin/StaffApp.tsx`, also used by `/installer/`): To do, Fittings by day, All orders, Settings. The address holds the open tab or order (`/admin/?order=…`), so the browser's Back button works.
- Staff sign in with the emailed link and a password (`lib/accounts.ts`, `StaffPassword`), at the owner's request. Apply migration 0003 before publishing this code: every sign-in reads its columns.
- Against wrong details: `lib/details.ts` checks plates and IC or SSM numbers as they are typed and again on the server; plate and IC are typed twice; the customer compares a summary with their geran and agrees to the recheck fee, and that a change of mind is never refunded after paying (owner's decision, 22 December 2026), before paying. Staff see the geran beside the details and must tick every line before an order can be marked submitted. A second open order for the same plate is refused.
- Recheck fee: `RECHECK_FEE_MYR` in `lib/domain.ts`. It is our own fee, never call it a JPJ charge. Staff add it when asking for a fix; the customer pays it online and the order returns to checking. Moving the order on waives it.
- Customers may pay before sending their geran ("I’ll upload it later", owner's decision, 22 December 2026). They give only plate and phone. `lacksPapers` in `lib/orders.ts` says what is missing: after payment such an order goes to `details_needed` with `geran_due`, and cannot move to checking or JPJePlate. The email holds a link to `/order/geran/` that works without signing in and can only add what is missing (`geranToken` in `lib/security.ts`, `sendPapers`). It stops working once the geran is in or the email address changes. Reminders after 1, 3 and 7 days are rows in `notification_outbox` with a later `next_attempt_at`, removed when the order moves on. Then staff call. After 30 days staff cancel and refund by hand. No migration was needed.
- The VOC is read in the customer's own browser to fill in plate, brand, registration date, owner and IC or SSM (owner's decision, 23 December 2026: never send it to an outside company to be read). `app/order/readVoc.ts` reads photos with Tesseract and PDFs with pdf.js; `lib/voc.ts` turns the words into details and leaves out anything unsure. `scripts/reader.mjs` copies the reader into `public/reader/` before every build, so it is served from eplate.my; raise `READER` in `lib/voc.ts` when any of it is updated. Each detail read is shown beside a picture of the spot it came from and must be ticked as matching; plate and IC are typed twice only when typed by hand. If reading fails, takes over 40 seconds or is skipped, the customer types as before. The owner sent real samples on 23 December 2026 (keep them out of this public repository). There are three layouts: the MyJPJ app and the printed "Sijil Pemilikan Kenderaan" share the same labels; the older "Perakuan Pendaftaran Kenderaan" splits "Nama Pemunya / Berdaftar" over two lines and prints the owner's number, unlabelled, at the end of the name line. The MyJPJ one was read fully, colour scans mostly, black-and-white copies mostly left blank, none wrong. Sole proprietors have numbers such as JM0123456-X. A page is turned until it reads, and read again closer when the certificate is small on it.
- Customer wording says only what the customer needs: price, terms, what to do next and by when. It never mentions limits, how links or checks work, or what the site does behind the scenes (owner's decision, 23 December 2026, because it read like an AI-made website). This covers pages, guides, messages and emails.
- The word customers and staff see is "VOC (Geran)", at the owner's request. Code and addresses keep `geran`.
- `regions` in `vercel.json` is Singapore, beside the D1 database. In the US default a real order took 11 seconds from Pay to a ToyyibPay bill. If the database ever moves, move this too.
- Geran files are let go 30 days after an order is fitted, cancelled or left unpaid, then deleted by the Worker's daily run (3 am Malaysia time). The owner approved the 30 days; the number is in `apps/data-api/src/index.ts`.
- `/partners/` takes applications from workshops in other areas (Johor Bahru stays the owner's). It collects interest only: no fees, earnings, order numbers or exclusive areas on the page, and nothing that suggests JPJ or Handal Ceria runs it. Rules are in `lib/partners.ts`; `POST /api/partners/` saves, then emails the workshop without names or contacts. Admins see them under Partners on the staff page, which loads them separately so that a fault there never hides orders. They are deleted after 24 months, the owner’s choice (`KEEP_MONTHS`, also on the privacy page) when staff open their pages. The page is left out of the sitemap because `test:seo` would then want a copy in the retired static pages. Apply migration 0007 before publishing this code.
- Steps: not finished, waiting for payment, paid and being checked, (details or geran needed), submitted, being made, ready to book, fitting booked, fitted.
- Sign-in is an emailed link that works once for 15 minutes. All email goes through Resend. Customers hear about each step; the workshop hears about paid orders, corrected details and booked fittings.
- Installers find orders by exact plate and never see IC numbers or contacts. Lists and CSV files leave IC numbers out.

Tested locally on 22 December 2026: 40 tests, and a full browser run (customer, admin, stranger, geran upload and deletion, recheck fee) against the real Worker code with a local D1 and R2. Not tested: hosted D1, real ToyyibPay, real email, the installer page in a browser.

### Launch steps

Each needs the owner's go-ahead.

1. Database `eplate-orders` and bucket `eplate-geran` were created on 22 December 2026 with the owner's approval. Deploy the Worker (`apps/data-api/README.md`).
2. Set the variables in `.env.example` on Vercel. Resend needs its own sending-only key.
3. ToyyibPay: live account, category code and secret key. Ask them to activate DuitNow QR, then set `TOYYIBPAY_DUITNOW_QR=true`.
4. Done 22 December 2026: the owner approved the privacy and refund facts in `data/policies.ts`. The pages are linked from the footer and the order form, and left out of the sitemap because `test:seo` would then want copies in the retired static pages. Still to do: have the wording checked against the PDPA, including a Malay version of the privacy notice.
5. Deploy the Worker again so that its daily run also empties IC and SSM numbers, 90 days after an order is fitted, cancelled or left unpaid. The owner approved the 90 days.
6. Merge `claude/online-ordering-text`. It removes the WhatsApp form and every WhatsApp link, and says orders are online. Publishing it is the switch: there is no `ONLINE_ORDERS_ENABLED` any more. Do it only after step 7 has passed. To undo it, revert the merge.
7. Sign in once as the owner, add the admin role (`docs/OPERATIONS.md`), open fitting times, and run one real order with a small payment and refund.

## ToyyibPay sandbox — 14 September 2026

Created isolated Supabase project `eplate-my-sandbox` (`zdnvidlckgewpyomebuj`) and applied all five migrations through `202609140001`. Created separate Vercel project `eplatemy/eplate-my-sandbox`, disconnected automatic Git deployment, and stored the user-authorized ToyyibPay sandbox credential/category only in its Preview environment. Stable test alias: https://eplate-my-sandbox-test.vercel.app. The deployment shows a prominent SANDBOX banner and points to the empty sandbox database. Production `eplate-my` and production Supabase remain separate.

Code now permits ToyyibPay sandbox in a Vercel Preview only when APP_ENV=sandbox and explicit sandbox/production database URLs prove isolation; it remains forbidden in Vercel Production. Seventeen tests, database scenario, lint, build and typecheck pass. Sandbox Auth site/callback URL is configured. Custom SMTP for the separate sandbox project is still required before `1automotoring@gmail.com` can receive a sandbox magic link; create a domain-restricted sending key and store it directly in sandbox Supabase, never Vercel/source/docs. Then test sign-in, synthetic VOC upload, sandbox bill creation, callback replay and reconciliation. The pasted sandbox ToyyibPay key is test-only but should be rotated after acceptance because it appeared in chat.

## Order form update — 14 September 2026

Customer form now offers only on-the-road vehicles, the user's exact 53-brand list, one fitment dropdown option (One Auto Motoring, 34 Jalan Permas 9/7), and inline private VOC upload after saving the draft. Screw-bit and delivery-method controls are absent. Existing VIN and eligibility requirements remain. Migration 202609140001 adds nullable legacy-compatible vehicle columns, validates new/resumed drafts and preserves brand on replacement orders; prior migrations are unchanged. Full tests, database scenario including invalid brand/usage/location cases, lint, build and typecheck passed. Local rendered form inspected with synthetic customer data; real document uploads were not used. Preserve the preceding sign-in setup notes.

## Sign-in configuration follow-up

User selected sender `noreply@eplate.my` (name ePlate.my), initial admin email `1automotoring@gmail.com`, and confirmed Resend/Supabase SMTP connected. Resend business account is digital@kang-group.com; eplate.my was verified. A new sending-only, domain-restricted key named `ePlate Supabase SMTP` was created; its value was not printed or written to files. Admin role must wait for verified sign-in.

The live sign-in failure was traced to zero Vercel environment variables. Added production NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (sensitive), NEXT_PUBLIC_SITE_URL, APP_URL and RATE_LIMIT_SECRET (sensitive). Keys were transferred through authenticated CLIs in memory without printing values. Site/Auth URLs now use https://eplate-my.vercel.app and exact allowed callback /auth/callback/. A production redeployment was requested to load the settings. This supersedes the no-environment-settings statement below. Payment/WhatsApp setup and real end-to-end acceptance remain outstanding; do not claim readiness from an HTTP 200 login acknowledgement alone.

## Current authoritative status (supersedes historical sections below)

- Published source: `kanggroupmy/eplate-my`, commit `15223e4`, canonical app under `website/`. Active checkout: `/Users/jkang/.cache/eplate-canonical-publish`. Preserve the original dirty Google Drive checkout; do not reset or publish it over this checkout.
- Vercel Git integration is connected to that repository, restricted to that one repository, with Root Directory `website`. Git-triggered production deployment `dpl_6Ee9CdjcyCbeuahpRZ14tL8NxDVC` is READY at https://eplate-38i09xzpi-eplatemy.vercel.app and https://eplate-my.vercel.app. Home and order routes return 200; health returns 503 because transactional configuration is absent. Do not reconnect the old repository or repeat account installation.
- Supabase CLI is authenticated through the selected business account and linked to `cyyhtcwbhtxpwrwkquru`. Before migration, direct database counts verified zero public tables, zero Auth users and zero Storage objects. The three baseline migrations were applied successfully and recorded remotely. All application tables have RLS enabled, all four buckets are private with 4 MiB limits, and browser roles have no execute grants on `eplate_*` business RPCs.
- Hosted security review identified mutable trigger search paths and anonymous access to boolean ownership helpers. Follow-up migration `202609110001_function_hardening.sql` fixes those issues while retaining signed-in helper execution required by RLS. The full local database scenario passed with all four migrations and new privilege assertions; the fourth migration was then successfully applied remotely. The remaining signed-in SECURITY DEFINER helper advisories are intentional: helpers return only current-user role/ownership booleans; they cannot change records.
- No Vercel environment secrets were added. This intentionally keeps customer ordering unavailable while SMTP, payment, notification and legacy-data acceptance remain incomplete. Do not activate a second writer before legacy reconciliation.
- The legacy baseline is present at `apps/order/migrations/0001_initial.sql`; follow `apps/order/RETIREMENT.md`. Root static pages and legacy source remain preserved; legacy package deployment is disabled locally. Existing remote Worker/D1/R2 contents and writer status are unverified. No DNS changes or legacy data imports were made.

### Next required account actions

1. Obtain access to the legacy Cloudflare Worker/D1/R2 inventory; back up, restore-test and reconcile any records before enabling the new writer. Do not assume the empty new Supabase project means the legacy system has no customers.
2. Configure SMTP and Auth callback allowlist for the chosen production host; securely populate Supabase/Vercel settings, rate-limit and scheduler secrets. Confirm the initial named staff identities after their first sign-in; never infer admin roles from email.
3. Supply ToyyibPay merchant/category access and Meta business phone/app/token plus approved transactional templates. Keep credentials in provider/Vercel secret settings, never conversation text or git. Complete provider acceptance and protected scheduler setup.
4. Confirm invoice business identity, pricing, retention, backup/recovery targets and operational ownership. Run real role, upload, invoice, payment and notification acceptance before DNS/traffic cutover.

### Release and rollback

Changes pushed to canonical main deploy automatically from `website/`. Use the full repository root for any CLI deployment with this Root Directory setting; the earlier flat `/Users/jkang/.cache/eplate-release` copy is unsuitable for new deployment. Preserve additive database migrations during app rollback. A verified compatible limited-release fallback is https://eplate-flb2jqqzk-eplatemy.vercel.app; never promote the failed June release or restart the legacy backend. No DNS rollback is currently needed.

The sections below are historical evidence only; their statements that source is unpublished, D1 schema is missing or migrations are unapplied are obsolete.

## Canonical repository publication

The Next.js application is now included under `website/` in the canonical Git checkout. Vercel must use Root Directory `website`. Root static pages and the newer `apps/order/` legacy files were preserved from remote main. Its normal deployment command is disabled. The D1 baseline previously reported missing was found at `apps/order/migrations/0001_initial.sql`; use `apps/order/RETIREMENT.md` as the current migration mapping. Older notes below describe earlier discovery and are superseded by this update.

Lint, all 16 unit/security tests plus the embedded database scenario, production build and standalone typecheck passed for this publication copy on Node 22. No environment files or customer data were copied. The original Google Drive worktree was left intact. Supabase's migration history page currently reports no migrations; this does not prove that no tables were created manually. Inspect schema and take backups before running migrations.

## Account and repository update — 11 September 2026

- User selected `digital@kang-group.com` through GitHub `kanggroupmy`. Dashboard sign-in succeeded. Use KANG Group organization `qyizbedqzbxafxacovwp`, project `eplate-my-production`, ref `cyyhtcwbhtxpwrwkquru`, Singapore region. Project was paused; resume completed and the dashboard reported Restoration complete. Verify database readiness before migrations or configuration.
- `kanggroupmy/eplate-my` is the sole authoritative repository. Local origin is correct and remote HEAD was reachable at `451ee72c993c3286dd896351a6dc2147ebff8513`. The obsolete repository URL redirects to this transferred repository; do not delete the destination repository.
- Removed the broken old Git connection from Vercel project `eplatemy/eplate-my`. User approved the Vercel GitHub app installation. Installation `160658188` exists on `kanggroupmy`; saved and verified Only select repositories with exactly `kanggroupmy/eplate-my`. The user repaired the Vercel GitHub sign-in link; the Authentication page now shows `kanggroupmy`. The subsequent CLI `vercel git connect https://github.com/kanggroupmy/eplate-my --yes --scope eplatemy` succeeded with Connected. Account/repository linkage is resolved; do not reinstall the app or request this permission again.
- Removed obsolete repository-name references from the three local handoff/ledger/verification documents. A focused scan of app, components, data, lib, public, docs, Supabase, tests, README, AGENTS, Git config and deployment config found no remaining matches. Historical Git authorship and provider-owned redirects are not changed.
- Remote main still contains the legacy static/Worker layout and does not contain this locally implemented Next.js app. Reconcile and publish the local application before triggering a Git-based production release. No commits, pushes, database migrations, provider activation or DNS cutover were performed in this account-cleanup step.

## Live deployment update — 7 September 2026

The user explicitly authorized deploying the incomplete release. Deployment succeeded on Vercel project `eplatemy/eplate-my` (project ID `prj_e6pHQvA0XqBjKA4syxVK1qTGM9HI`).

- Public URL: https://eplate-my.vercel.app
- Immutable release: https://eplate-flb2jqqzk-eplatemy.vercel.app
- Deployment: https://vercel.com/eplatemy/eplate-my/Dh97jeMn8c3piqXK2ioWATKXiL9Z (READY, production)
- Source uploaded from a fresh environment-free copy at `/Users/jkang/.cache/eplate-release`; this directory is linked to Vercel. No git commit/push was performed. The sole authoritative repository is `kanggroupmy/eplate-my`, confirmed by the user on 11 September 2026. The obsolete Vercel Git connection was removed; verify the replacement connection before enabling automatic releases.
- Added explicit Next.js framework/build/install configuration to vercel.json and .vercelignore to exclude environment files, tests and build outputs. Package engines select Node 22.
- Vercel production environment has NO configured variables. Supabase migrations, provider setup and remote Worker retirement were NOT performed. Ordering is unavailable, not activated against a legacy database.
- Vercel build, lint and type validation passed; remote npm install reported zero vulnerabilities. Build has the existing Supabase Edge process.version warning, so real authenticated middleware still needs account-backed verification.
- Live checks: home/blog/order/sitemap 200; health and private invoice 503; unsigned notification dispatch 401. Use trailing slashes for app/API routes; unslashed paths redirect 308. Browser confirmed ordering-unavailable text.
- eplate.my DNS/custom-domain cutover was NOT performed. The new release is served at the Vercel URL; existing Cloudflare site and remote backend were not changed.

Next agent: complete the account/data/provider dependencies below before enabling ordering. Continue using this Vercel project and source; do not overwrite it with the stale Git repository. Redeploy from website with CLI project link and `vercel deploy --prod --scope eplatemy` after checks. Never copy .env.local blindly.

Rollback: this project had no successful previous production release. If this limited release must be withdrawn, remove its production alias/deployment in Vercel; do not promote the failed June build or reactivate the legacy backend. No database/DNS changes need reverting. For subsequent compatible releases use the verified Vercel rollback target described in OPERATIONS.md.


## Current state
Local implementation is complete and checks pass. **Deployed as a limited public release; transactional services are not production-verified.** The user requested completion within remaining usage and live publishing if that was not possible. No callable Vercel connector, confirmed project linkage or verified deployment credential was available during the final check. Do not confuse local success with a live release.

Canonical stack: Next.js 15.5.24 in website, Supabase Auth/Postgres/private Storage, ToyyibPay, WhatsApp Cloud API; Vercel target and Cloudflare DNS/edge. Next 14 was upgraded for security; PostCSS is overridden to patched 8.5.28. Audit reports zero known vulnerabilities.

Implemented customer drafts/resumption, magic-link callback/session refresh, private validated uploads, real checkout adapters, payment reconciliation, history/rejection messages, booking, invoices/receipts and replacement orders. Admin/operator dashboard/search/filter/counts/pagination/CSV, document review, notes, corrections, appointment availability, invoice issuance and payment recovery exist. Installer gets a narrow projection and records matching/evidence/completion. SQL owns transitions, audit, payment idempotency, booking capacity and notification outbox. Meta callback HMAC and delivery receipts are implemented.

The Worker is locally disabled (410 entrypoint and refusing deploy script); useful source is retained. This does not disable any already deployed Worker. See ../../order-app/RETIREMENT.md.

## Checks completed
Lint, strict TypeScript and production builds passed. Node 22.23.2 also passed the tests and production build. Sixteen focused tests plus all three migrations and a substantive PostgreSQL security/lifecycle scenario pass. Added assertions cover exactly one invoice/payment-confirmation notification after callback replay and no retry of permanent notification failures. Customer/installer mobile and admin desktop UI were inspected with synthetic data, including no mobile overflow and no installer identity-document/payment controls. PDF rendered and inspected. Public bundles were checked for server credential identifiers. No real personal documents were used.

Details and limitations: VERIFICATION.md. SQL harness uses PGlite with Supabase auth/storage schema stubs; browser role data was a loopback fixture. Real hosted Supabase/SMTP/Storage/provider acceptance is still required.

## Required next actions
1. Verify target Supabase project, applied migration history, remote Worker and Vercel project; inspect credential availability without printing values.
2. Back up and restore-test Postgres, Storage and legacy D1/R2. The D1 baseline schema is absent; build a reviewed import only after obtaining real exports. Reconcile legacy mock/unsigned payments, identity mappings and file hashes.
3. Apply unapplied migrations in lexical order to isolated staging; September file is 202609060001_canonical_system.sql. Confirm RLS, role bootstrap and private Storage/signed URL expiry against real Supabase.
4. Populate .env.example variables securely, configure SMTP/Auth callback allowlist and abuse controls, ToyyibPay merchant/category, Meta phone/token/app secret/templates/subscription and CRON_SECRET-protected POST scheduler.
5. Run real account-backed acceptance. Confirm commercial invoice identity/numbering, pricing, retention, recovery targets and alert ownership.
6. Deploy website with Vercel root website and Node22. Freeze/import/reconcile legacy writes, switch approved routes/callbacks/DNS and explicitly disable the remote Worker. Exactly one backend may write production data.
7. Rollback only to a compatible secure website build using the same authoritative database; never re-enable the old insecure backend. Pause writes, preserve callback evidence and reconcile before replay.

OPERATIONS.md and PROVIDERS.md contain the full release/rollback/provider procedures. .env.local was not copied into the verification build. Do not assume credentials there are complete or safe for deployment.

## Repository preservation
The repository started with modified README/DNS/static index and almost all Next.js files untracked. They remain uncommitted; do not indiscriminately commit, discard or overwrite user work. The workspace parent and order-app are not Git repositories. Temporary test outputs live under ignored .verification or the local cache.
