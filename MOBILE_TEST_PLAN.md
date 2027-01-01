# SkyCall mobile test plan

This checklist covers the installed Progressive Web App (PWA). A successful production build is not a substitute for testing on real devices.

## Automated checks
- [ ] GitHub Actions installs dependencies, completes `npm run test:retailers`, `npm run test:interaction`, and `npm run build`.
- [ ] Confirm the deployed app reports the expected version in About/footer.
- [ ] Confirm the service worker activates the latest shell cache after an update.

## Android — installed PWA (Chrome)
- [ ] Install from Chrome using **Install app** / **Add to Home screen**.
- [ ] Launch from the home-screen icon; confirm it opens standalone.
- [ ] At 320px, 360px, 384px, and 430px CSS viewport widths, confirm no horizontal scrolling or clipped top navigation.
- [ ] Confirm chat, guide, country selector, update, profile, and sign-out controls remain reachable and tappable.
- [ ] Open and close profile, guide, chat, invite, and product dialogs; confirm they fit and can scroll.
- [ ] Test text inputs, keyboard appearance, photo selection/camera, and form submission.
- [ ] Background and resume the app; reload; confirm the signed-in session and data restore.
- [ ] Confirm app update refreshes the installed shell without leaving a stale layout.

## iPhone — installed PWA (Safari)
- [ ] Open the deployed app in Safari and use Share → Add to Home Screen.
- [ ] Launch from the Home Screen; confirm standalone mode is detected.
- [ ] Repeat the width, navigation, dialog, keyboard, input, and photo tests above.
- [ ] Check top/bottom safe areas around the notch/Dynamic Island and home indicator.
- [ ] Test app background/resume and service-worker update behaviour.
- [ ] Verify touch controls do not depend on hover.

## Functional smoke tests (both platforms)
- [ ] Sign in and sign out with test accounts.
- [ ] Open the profile and save a test display name/status.
- [ ] Open chat and test navigation; only use non-sensitive test messages because end-to-end encryption is not enabled.
- [ ] Create an invite and verify a second test account can join the intended shared wishlist.
- [ ] Add, edit, and remove a disposable wishlist item.
- [ ] Confirm country/currency selection persists after closing and reopening the app.
- [ ] Confirm the intro sound plays only in the introduction sequence and does not unexpectedly replay during normal navigation.

## Evidence to record
For each device, record model, OS version, browser version, viewport width, app version, pass/fail, and screenshots for any failure. Do not record passwords, private messages, or personal account details.


## Push notifications — Android and iPhone
- [ ] Enable notifications from App & updates after signing in.
- [ ] Confirm permission is requested only after tapping Enable notifications.
- [ ] Send a test direct message from a second account; confirm a generic notification appears while SkyCall is closed.
- [ ] Send a test group message; confirm each other opted-in member receives one notification.
- [ ] Send a connection request and a SkyCall Heart; confirm the intended recipient is notified.
- [ ] Confirm notification text does not reveal message contents.
- [ ] Tap a notification; confirm SkyCall opens to its app start page.
- [ ] Turn notifications off on one device; confirm that device stops receiving pushes.
- [ ] On iPhone, repeat from the installed Home Screen app on iOS 16.4 or later; browser-tab permission is not a substitute for installed-app testing.


## Interaction regression coverage
- Wishlist search normalises extra spaces and Unicode-compatible text while remaining local and immediate.
- Realtime chat events are merged by persisted message ID, so an event received during the initial history request cannot create a duplicate bubble.
- Realtime message bursts coalesce friendship-data refreshes rather than triggering a full refresh for every event.
- Automated tests do not replace real-device checks for keyboard, safe-area, realtime network interruption, or app resume behaviour.
