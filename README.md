# ZapsPro Commerce Platforms

Monorepo source for two separately hosted services:

- `web/`: Next.js commerce operations dashboard. Connect this directory as the Vercel project root; Git deployments will update on pushes to the production branch.
- `chatbot/`: Streamlit staff inbox and Supabase Edge Function sources for the Godomall chatbot. Streamlit Community Cloud can watch `chatbot/zapspro_chat.py` for GitHub updates after the initial app is linked.

## Configuration

Never commit credentials, customer/order exports, local databases, or `web/private` contents. Configure runtime values in each hosting provider’s secret settings. `web/.env.example` contains placeholders only. For the chatbot, provide `ZAPSPRO_ADMIN_EMAIL` if a prefilled admin email is desired; staff can also type the email at sign-in.

The Supabase function currently runs in the existing Supabase project. Updating its deployed function automatically requires a Supabase deployment credential stored as a private CI secret; this repository intentionally contains no such credential.
