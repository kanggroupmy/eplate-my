# eplate-data-api

A private Worker that lets the eplate.my site on Vercel use Cloudflare D1. It runs SQL sent by the site server, so `DATA_API_SECRET` gives full access to every order. The rules themselves are in `website/lib/orders.ts`.

`POST /batch` runs statements as one transaction. `PUT` and `GET /geran/<order>/<file>` store and read geran files. A five-minute schedule clears expired sign-ins and asks the site to send waiting emails. Once a day it empties old IC and SSM numbers and deletes geran files that no order needs, so after restoring an old database copy, check it before 3 am Malaysia time.

## Deploy

The D1 database `eplate-orders` and the private R2 bucket `eplate-geran` exist since 22 December 2026.

```sh
npx wrangler d1 migrations apply eplate-orders --remote
npx wrangler deploy
npx wrangler secret put DATA_API_SECRET                # same value as on Vercel
npx wrangler secret put CRON_SECRET                    # same value as on Vercel
```

Then set `DATA_API_URL` on Vercel to the Worker's address. Use a separate database and Worker for testing. Never edit a migration that has been applied; add a new one.

The old `eplate-prod` database and `eplate-order` Worker belong to the retired system in `apps/order`. Do not reuse them.
