# SkyCall

A responsive, installable web app (PWA) for a private shared wishlist. Designed with warm cream/beige colours and minimalist DM Sans / Manrope typography. Product prices are formatted in Indian rupees.

## 1. Supabase setup
1. Open your Supabase project: https://supabase.com/dashboard/project/cfntqffrwsjzbfbrbluv
2. Open **SQL Editor** → **New query**.
3. Open `supabase_setup.sql` from this folder, copy all its contents into the SQL editor and click **Run**.
4. In **Authentication → URL Configuration**, set the Site URL to the deployed app URL and add it to Redirect URLs.

The SQL creates the required tables if they do not already exist, enables row-level security, adds the app policies, and creates invite-code functions. It does not migrate or repair a differently structured table. Review any pre-existing policies/tables before running this in a project with important data. It does not delete existing rows.

## 2. Add Supabase connection settings
1. Make a copy of `.env.example` and name the copy `.env` (same folder as `package.json`).
2. Set `VITE_SUPABASE_URL` to your project URL and `VITE_SUPABASE_ANON_KEY` to your **publishable** key.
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

## 5. Deploy to GitHub Pages
GitHub Actions builds and publishes the app at `https://michaeladendorff9541-a11y.github.io/SkyCall/`.

1. Add repository Actions variable `VITE_SUPABASE_URL` with your Supabase project URL.
2. Add repository Actions secret `VITE_SUPABASE_ANON_KEY` with the Supabase publishable/anon key.
3. In Supabase **Authentication → URL Configuration**, set the Site URL to the published app URL and add it to Redirect URLs.

Pushing to `main` triggers a new deployment. The `.env` file is ignored by Git and must never be committed.

## Current scope / honest limitations
- This is a web app/PWA, not a native App Store or Google Play application.
- Product images are currently added by image URL; direct photo uploads/storage buckets can be added later.
- Store/location is a text field; automatic distance and nearby-store lookup are not yet implemented.
- Run the SQL and configure environment variables before the app can connect to your database.

## Deploy to GitHub Pages

The GitHub Actions workflow builds and publishes the app at `https://michaeladendorff9541-a11y.github.io/skycall/`.

1. In the repository settings, enable **Pages** with **GitHub Actions** as the build and deployment source.
2. Add the repository Actions secret `VITE_SUPABASE_ANON_KEY` with the Supabase publishable/anon key.
3. Add the repository Actions variable `VITE_SUPABASE_URL` with the Supabase project URL.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to the published app URL and add that URL to Redirect URLs.

Pushing to `main` triggers a new deployment. The `.env` file is ignored by Git and must never be committed.
