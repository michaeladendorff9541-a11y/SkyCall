# SkyCall E2EE: zero-additional-cost decision

## Goal

Provide genuine end-to-end encryption for direct and group chats without introducing a paid messaging vendor, paid encryption API, or additional hosted service.

"Free" means no new paid service or subscription. GitHub Pages and Supabase remain subject to their existing free-plan quotas and terms; no one should promise unlimited or permanently free hosting.

## Security truth

There is no non-encryption substitute that provides the same confidentiality guarantee as end-to-end encryption. Hiding message bodies, splitting plaintext across files, storing a document offline, or relying only on database Row Level Security does not stop the service operator or a database compromise from reading plaintext.

The required property is: message content is encrypted on the sender's device and decrypted only on an authorised recipient device. The server receives ciphertext and may still see metadata such as account identifiers, membership, timestamps, message sizes, and delivery patterns.

## Cost-constrained architecture decision

Keep the existing GitHub Pages frontend and Supabase project as the product identity, membership, and (if suitable after review) ciphertext transport layer. Do not add a paid hosted Matrix provider or a paid encryption API.

The current Matrix plan uses the open-source Matrix client SDK and Rust/WASM crypto, which is a sound direction for protocol-level encryption, but it also requires a reliable Matrix homeserver. A public homeserver is not an appropriate default for a private product because availability, account policies, data location, retention, and operator trust are outside SkyCall's control. Running a private homeserver is software-free but still requires dependable hosting, backups, patching, abuse controls, and administration; "free software" does not make that infrastructure free.

Therefore, do not deploy Matrix until a genuinely no-additional-cost, reliable homeserver option has been verified. Do not quietly switch to a public server or put Matrix administrator credentials in the browser.

## Recommended next technical investigation

Before choosing a transport or writing cryptographic code, run a small, non-production evaluation of maintained, independently reviewed browser-capable E2EE implementations. Evaluate:

- Direct messages and group messages, including membership changes.
- Multi-device identity, device verification, device revocation, and recovery.
- Forward secrecy and post-compromise security where supported.
- Browser support on Android Chrome/PWA and iOS Safari/Home Screen PWA.
- Offline message delivery, reconnect, duplicate events, and out-of-order delivery.
- Whether the implementation can use Supabase only as an untrusted ciphertext relay without custom cryptographic protocol design.
- License, maintenance activity, security advisories, bundle size, and compatibility with the current Vite/React application.
- Whether any server component is required and whether it can genuinely run within existing free infrastructure.

Do not invent a new encryption protocol. Do not use raw AES encryption alone as a replacement for a complete messaging protocol: key agreement, identity binding, ratcheting, replay protection, group membership, device changes, and recovery all matter.

## Delivery phases

1. **Safe holding state:** keep the current temporary chat clearly labelled as plaintext and unsuitable for sensitive information. Do not represent it as private or E2EE. Keep legacy plaintext rows inaccessible to ordinary clients.
2. **Protocol evaluation:** compare maintained implementations and verify a zero-additional-cost hosting/transport design. No production chat changes in this phase.
3. **Cryptographic prototype:** build isolated tests with two accounts and multiple devices. Verify ciphertext on the wire and confirm that server/database access alone cannot decrypt messages.
4. **Recovery and device trust:** add a locally generated recovery mechanism, device verification, new-device warnings, and device revocation. Never export Supabase sessions, service-role keys, VAPID secrets, or plaintext private keys.
5. **Release gate:** independent security review; Android and iPhone PWA testing; direct and group tests; offline/reconnect; membership changes; account deletion; no plaintext fallback; and documented limitations. Only then consider enabling encrypted chat.

## Explicit non-goals

- Do not claim "zero knowledge" for the whole app. Profiles, wishlist data, connection records, and some metadata are not automatically encrypted by chat E2EE.
- Do not claim that E2EE hides metadata.
- Do not claim that encryption prevents screenshots, compromised devices, malicious recipients, or malware from exposing content.
- Do not create an offline recovery file containing plaintext secrets.
- Do not ship a home-grown cryptographic protocol merely to avoid hosting costs.

## Current status

**E2EE is not implemented.** The existing temporary tester chat is plaintext. This document is a design and cost decision only; it does not change message storage, add encryption, or alter the production app.
