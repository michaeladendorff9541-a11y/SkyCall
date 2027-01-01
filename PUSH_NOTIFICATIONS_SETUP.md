# SkyCall push notification setup

SkyCall uses standard Web Push with VAPID keys and a Supabase Edge Function. The private VAPID key must remain in Supabase Edge Function secrets and must never be committed to GitHub or placed in browser code.

## One-time server setup

1. Generate a VAPID key pair on a trusted computer using the web-push package:
   npx --yes web-push generate-vapid-keys
2. Open the Supabase project dashboard for SkyCall.
3. Go to **Edge Functions → Secrets**.
4. Add these secrets using the values generated in step 1:
   - VAPID_PUBLIC_KEY
   - VAPID_PRIVATE_KEY
5. VAPID_SUBJECT is optional. If omitted, the function uses the SkyCall website URL as its VAPID contact subject.
6. Never paste the private key into GitHub, frontend files, or public messages.

The database subscription table is created by the skycall_web_push_subscriptions migration. The skycall-push Edge Function must be deployed with JWT verification enabled.

## User experience

- Users opt in from **App & updates → Notifications**.
- The browser permission prompt appears only after the user taps **Enable notifications**.
- Users can disable the current device from the same screen.
- Alerts are sent for new chat messages, incoming connection requests, and SkyCall Heart gifts.
- Notification text is deliberately generic; chat message contents are never included.
- iPhone users must install SkyCall from Safari using **Share → Add to Home Screen**. Web Push for Home Screen web apps is supported on iOS/iPadOS 16.4 and later.

## Verification

Use two test accounts and two opted-in devices. Test direct messages, group messages, connection requests, and Heart gifts while the recipient app is closed. Also test opt-out and notification taps on Android Chrome and iPhone Safari-installed PWA.
