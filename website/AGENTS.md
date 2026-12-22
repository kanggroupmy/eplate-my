# ePlate.my continuation

The sole authoritative GitHub repository is `kanggroupmy/eplate-my`. Orders live in Cloudflare D1, reached through the private Worker in `../apps/data-api`. Supabase is retired: do not reconnect it.

Read `docs/HANDOFF.md`, `docs/IMPLEMENTATION_LEDGER.md` and `docs/VERIFICATION.md` before changing the project.

`website/` is the canonical Next.js application. Do not reactivate the legacy `apps/order/` backend at repository root, write order data outside `lib/orders.ts`, rewrite applied migrations, expose IC numbers, or enable fake providers in production. Preserve the existing uncommitted user work in the original Google Drive checkout. The published checkout is `/Users/jkang/.cache/eplate-canonical-publish`. A limited public release is deployed on Vercel; see docs/HANDOFF.md. No transactional service has been production-verified.

Use Node 22 LTS. Run lint, typecheck, `npm test` (which runs the real D1 migrations on local SQLite) and build. Google Drive hydration can stall existing dependency reads; a clean verification copy excluding all `.env*` exists at `/Users/jkang/.cache/eplate-verification`. Do not assume its contents stay current: compare or refresh changed source files before checking.

Treat provider setup, live data reconciliation, backups, staging acceptance and cutover as explicit launch gates. Never print credentials or identity documents.
