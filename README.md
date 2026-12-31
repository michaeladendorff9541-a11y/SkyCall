# SkyCall

A responsive, installable web app (PWA) for a private shared wishlist. Designed with warm cream/beige colours and minimalist DM Sans / Manrope typography. Product prices are formatted in Indian rupees.

## 1. Supabase setup
1. Open your Supabase project: https://supabase.com/dashboard/project/cfntqffrwsjzbfbrbluv
2. Open **SQL Editor** → **New query**.
3. Open `supabase_setup.sql` from this folder, copy all its contents into the SQL editor and click **Run**.
4. In **Authentication → URL Configuration**, add the eventual deployed app URL to Site URL and Redirect URLs once deployed.

The SQL creates the required tables if they do not already exist, enables row-level security, adds the app policies, and creates invite-code functions. It does not migrate or repair a differently structured table. Review any pre-existing policies/tables before running this in a project with important data. It does not delete existing rows.

## 2. Add Supabase connection settings
1. Make a copy of `.env.example` and name the copy `.env` (same folder as `package.json`).
2. Set:
   - `VITE_SUPABASE_URL=https://cfntqffrwsjzbfbrbluv.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=` your **publishable** key.
3. Never put a `service_role` or secret key in this file. The publishable key is intended for client-side use; RLS is what protects the data.

## 3. Run locally
Install Node.js, then in this folder run:
```bash
npm install
npm run dev
```
Open the local URL shown by Vite.

## 4. Use
- Create an account with email and password.
- The first account automatically gets an `Our Wishlist`.
- Tap **Invite her** to create and share an invite code (valid for 30 days).
- Your girlfriend creates her own account and enters that code under **Already have an invite?**
- Both accounts can add, edit, mark purchased, and remove items.

## 5. Deploy
This is a web app/PWA, so it works in mobile browsers on iPhone and Android and can be added to the home screen. It includes an app icon, install manifest, and a small offline shell cache; signing in and syncing wishlist data still require an internet connection. Deploy the project folder to a static host such as Vercel or Netlify. Add the same two environment variables in the host's project settings, then add the deployed URL to Supabase Auth URL Configuration.

## Current scope / honest limitations
- This is a first working application codebase, not yet a live deployed app.
- Product images are currently added by image URL; direct photo uploads/storage buckets can be added later.
- Store/location is a text field; automatic distance and nearby-store lookup are not yet implemented.
- Run the SQL and configure environment variables before the app can connect to your database.
