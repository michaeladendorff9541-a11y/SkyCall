# SkyCall sign-in and security design

## Current sign-in method

SkyCall uses Supabase Auth email one-time passwords (OTP). Users enter their email address, receive a six-digit code, and enter that code in the app. New users can be created through the same flow. This avoids asking users to create or reuse a password and keeps the flow inside the installed PWA on both Android and iPhone.

Supabase's **Authentication → Email Templates → Magic Link** template must include the OTP token using `{{ .Token }}`. Keep the template's existing confirmation link if desired, but make the six-digit token visible in the email. The app verifies the code with Supabase Auth using the `email` OTP type.

## Important limits

- Email OTP is passwordless authentication, not end-to-end encryption. Anyone who can access the user's email inbox may be able to request and use a sign-in code.
- Existing accounts may still have an old password credential stored by Supabase. This UI change stops SkyCall from using passwords; it does not erase old credentials from Supabase.
- Supabase Auth still issues a session token to the app so the server can identify the user and enforce Row Level Security. Do not put session tokens, service-role keys, VAPID private keys, or other server secrets in a recovery document.
- Browser/PWA storage is not a secure vault. Device lock, OS updates, current browser security, HTTPS, strict access controls, and protection against cross-site scripting remain important.
- A local file cannot replace server-side identity verification for a multi-device, cloud-synced app.

## Offline recovery vault: planned, not yet implemented

Do not create a plaintext document containing passwords, access tokens, private keys, or raw encryption keys. SkyCall does not currently have end-to-end encrypted chat or a user-held data-encryption key to back up, so exporting a so-called recovery vault today would create a false sense of security.

When end-to-end encryption is designed, implement a versioned recovery file that contains only encrypted key material and the parameters needed to derive its unlock key. Use Web Crypto, a modern password-based key derivation function with a unique random salt, authenticated encryption (AES-GCM), fresh random nonces, and strict format/version validation. The recovery phrase/key must be generated locally and shown only once; never transmit it to Supabase. Provide a clear warning that losing both the device and recovery key means encrypted content cannot be recovered. Test restore on a second device before calling the feature complete.

## Passkeys: future option

Passkeys are a promising future alternative to email codes, but Supabase currently labels its JavaScript passkey API experimental. SkyCall is hosted on a GitHub Pages project subdomain, which needs a carefully verified WebAuthn relying-party domain configuration before passkeys can be adopted. Revisit passkeys after a stable custom domain and supported client API are available.
