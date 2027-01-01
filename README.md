# SkyCall

A responsive, installable web app (PWA) for a private shared wishlist. Designed with warm cream/beige colours and minimalist DM Sans / Manrope typography. Product prices are formatted in Indian rupees.

## 1. Supabase setup
1. Open your Supabase project: https://supabase.com/dashboard/project/cfntqffrwsjzbfbrbluv
2. Open **SQL Editor** → **New query**.
3. Open `supabase_setup.sql` from this folder, copy all its contents into the SQL editor and click **Run**.
4. In **Authentication → URL Configuration**, set the Site URL to the deployed app URL and add it to Redirect URLs.
5. In **Authentication → Email Templates → Magic Link**, make sure the email visibly includes the six-digit token using `{{ .Token }}`. You may keep the confirmation link as a fallback. SkyCall's installed-app sign-in screen asks users to enter this code.

If you already ran an older setup script, run the updated `supabase_setup.sql` again to add the new product fields and grants. The migration uses `IF NOT EXISTS` and preserves saved items.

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
- Sign in or create an account using a six-digit, one-time code sent to your email. SkyCall does not ask you to create or remember an account password.
- The first account automatically gets an `Our Wishlist`.
- Choose India (INR), Australia (AUD), or South Africa (ZAR) from the country selector. The selection is saved on that device and sets the default country and currency for new wishlist items; each saved item's prices remain in its recorded currency.
- Use **Find a product and save it** to take or choose a photo and search it with free Google Lens, or search the listed retailers for your country. Google Lens opens in a new tab and receives the photo you choose; retailer searches open their store. **Add to wishlist** quickly saves a typed product name and shop, and you can add a photo or budget later by editing the item.
- Add a product name and optionally an image URL, a minimum/maximum budget, and a sale percentage target. Product cards offer search links to established retailers in the chosen country (India: Amazon/Flipkart; Australia: Amazon/eBay/JB Hi-Fi; South Africa: Takealot/Makro).
- Retailer searches open their own sites; SkyCall does not automatically fetch listings, monitor prices, or send sale/push alerts in this free version.
- A short first-sign-in guide explains the app, followed by a one-time cozy welcome note. Reopen the guide anytime with **Guide** in the top bar.
- Tap **Invite her** to create and share an invite code (valid for 30 days).
- Your girlfriend creates her own account and enters that code under **Already have an invite?**
- Both accounts can add, edit, mark purchased, and remove items.

## 5. Deploy to GitHub Pages
GitHub Actions builds and publishes the app at `https://michaeladendorff9541-a11y.github.io/SkyCall/`.

1. Add repository Actions variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the Supabase project URL and publishable/anon key.
2. In Supabase **Authentication → URL Configuration**, set the Site URL to the published app URL and add it to Redirect URLs.

Pushing to `main` triggers a new deployment. The `.env` file is ignored by Git and must never be committed.

## Current scope / honest limitations
- This is a web app/PWA, not a native App Store or Google Play application.
- Product images are currently added by image URL; direct photo uploads/storage buckets can be added later.
- Store/location is a text field; automatic distance and nearby-store lookup are not yet implemented.
- Run the SQL and configure environment variables before the app can connect to your database.
