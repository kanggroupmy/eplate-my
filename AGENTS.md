# ePlate.my repository

Use `website/` as the canonical application. Read `website/AGENTS.md` and the handoff, ledger and verification documents there before working. Use only `kanggroupmy/eplate-my`. `apps/data-api/` is the private Worker in front of the Cloudflare D1 order database.

Preserve the root static pages and `apps/order/` history until external data migration and domain cutover are verified. Do not deploy the legacy Worker or enable mock payments in production. The production application is Next.js on Vercel with Cloudflare D1.
