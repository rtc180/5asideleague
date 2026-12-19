# Deploy: Vercel + Supabase

1. **Supabase** → New project → SQL Editor: run `schema.sql` (then `seed.sql` for starter data), then:
   ```sql
   DO $$ DECLARE t text; BEGIN
     FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
       EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
     END LOOP; END $$;
   ```
2. Supabase → **Connect** → *Transaction pooler* string (port 6543) → this is `DATABASE_URL` (put your password in it).
3. Push this folder to GitHub (`.env` and `node_modules` are already git-ignored).
4. Vercel → New Project → import the repo. Add these Environment Variables:
   `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET` (any long random text).
5. Deploy, then open `https://<your-site>.vercel.app/#login`.

Local use: copy `.env.example` to `.env`, run `npm install`, `npm run db`, `npm start`.
