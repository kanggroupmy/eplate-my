# eplate-data-api

A private Worker that lets the eplate.my site on Vercel use Cloudflare D1. It runs SQL sent by the site server, so `DATA_API_SECRET` gives full access to every order. The rules themselves are in `website/lib/orders.ts`.

It has two jobs: `POST /batch` runs statements as one transaction, and a five-minute schedule clears expired sign-ins and asks the site to send waiting emails.

## Create it (needs the owner's approval)

```sh
npx wrangler d1 create eplate-orders --location apac   # put the id in wrangler.toml
npx wrangler d1 migrations apply eplate-orders --remote
npx wrangler secret put DATA_API_SECRET                # same value as on Vercel
npx wrangler secret put CRON_SECRET                    # same value as on Vercel
npx wrangler deploy
```

Then set `DATA_API_URL` on Vercel to the Worker's address. Use a separate database and Worker for testing. Never edit a migration that has been applied; add a new one.

The old `eplate-prod` database and `eplate-order` Worker belong to the retired system in `apps/order`. Do not reuse them.
