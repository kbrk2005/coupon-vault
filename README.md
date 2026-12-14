# CouponVault
- `supabase/schema.sql`: database with per-user row-level security
- `web/`: landing page for Vercel (set Root Directory to `web`)
- `app/`: Expo Android app (copy `.env.example` to `.env` and fill in keys)

Never commit `.env`. Only the Supabase anon key goes in the app, never the service-role key.
