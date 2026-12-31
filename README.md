# ZapsPro Commerce Platforms

Monorepo source for two separately hosted services:

- `web/`: Next.js commerce operations dashboard. Connect this directory as the Vercel project root; Git deployments will update on pushes to the production branch.
- `chatbot/`: Streamlit staff inbox and Supabase Edge Function sources for the Godomall chatbot. Streamlit Community Cloud can watch `chatbot/zapspro_chat.py` for GitHub updates after the initial app is linked.

## Configuration

Never commit credentials, customer/order exports, local databases, or `web/private` contents. Configure runtime values in each hosting provider’s secret settings. `web/.env.example` contains placeholders only. For the chatbot, provide `ZAPSPRO_ADMIN_EMAIL` if a prefilled admin email is desired; staff can also type the email at sign-in.

The Supabase function currently runs in the existing Supabase project. Updating its deployed function automatically requires a Supabase deployment credential stored as a private CI secret; this repository intentionally contains no such credential.

## Sunny personal assistant

Apply `scripts/sunny-private.sql` to the application's private Postgres database before enabling Sunny. Set `SUNNY_OWNER_USERNAME` to the same master account on Vercel and the Windows worker. The worker runs as the Windows user already signed into Codex CLI. From `web/`, use `node scripts/sunny-worker.mjs --probe` to verify the CLI, then `node scripts/sunny-worker.mjs` to run the worker. Set its `DATABASE_URL` and, if needed, `SUNNY_CODEX_PATH` in the worker's private environment. Chat prompts are cleared when each request finishes and its response is kept briefly so the browser can receive it.

For Web Push, generate a VAPID key pair with the `web-push` library. Set `SUNNY_VAPID_PUBLIC_KEY` in both environments. Keep `SUNNY_VAPID_PRIVATE_KEY` and `SUNNY_VAPID_CONTACT` on the worker. Open Sunny on each device, turn on notifications, and request a test notification. The worker polls public Google News headlines, sets a baseline on first subscription, and batches new headlines into one generic notification per device per 30 minutes. Keep the Windows worker running for replies and notifications.

To run Web Push independently of the PC, provision Vault secrets `pharmcle_sunny_vapid_private` (the same key used by existing subscriptions) and `pharmcle_sunny_cron_token` (32 random bytes encoded as lowercase hex) in the same Supabase project. Apply `scripts/sunny-cloud-cron.sql` after deploying the authenticated dispatch endpoint. Verify the scheduled HTTP response and a closed-tab device test, then stop supplying the push private key to the Windows launcher so that only the cloud sends alerts. The Windows worker still handles Codex CLI replies. Cloud test notifications are sent only to the requesting device, after a 15-second window to close the site.
