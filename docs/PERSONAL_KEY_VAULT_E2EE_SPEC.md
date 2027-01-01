# SkyCall Personal Key Vault — E2EE Design and Release Specification

**Status:** Design specification only; no cryptographic implementation is enabled.
**Branch:** `security/privacy-shield`
**Production impact:** None.
**Cost constraint:** No new paid services, subscriptions, or infrastructure without explicit approval. Free-tier limits and provider terms still apply.

## 1. Objective

Design a user-controlled recovery vault that supports a future end-to-end encrypted messaging system. Each user has an independently protected recovery file. Conversation cryptographic material remains separate per conversation and is managed by a maintained, reviewed protocol implementation.

The vault is not itself E2EE, and hiding a key behind a conversation screen is not a security boundary. The cryptographic protocol must protect messages before they leave the sender's device.

## 2. Security claims we may and may not make

### Potentially supportable after implementation and review

- Message bodies are encrypted on the sender's device before transmission.
- The service stores and relays ciphertext and required metadata.
- Only authorised, correctly provisioned participant devices can decrypt messages.
- Each user's recovery export is encrypted locally and is not uploaded to SkyCall by default.

### Claims we must not make

- That no possible attacker can ever access messages.
- That encryption hides all metadata, timing, membership, IP addresses, or traffic patterns.
- That screenshots, copying, malicious recipients, compromised devices, malware, browser extensions, or unlocked devices are prevented.
- That a lost recovery file can always be recovered.
- That old plaintext messages, backups, exports, or screenshots become encrypted retroactively.
- That a browser/PWA has the same hardware-backed guarantees as a dedicated native secure enclave.

## 3. Proposed architecture

### 3.1 Protocol first; no home-grown messaging cryptography

Before writing message-encryption code, compare maintained, independently reviewed protocol implementations that support browser/PWA clients and the required security properties. Do not invent a protocol, roll our own ratchet, or treat a single AES encryption call as a complete messaging system.

The protocol decision must document:
- Library and protocol name, maintainers, release health, licence, security advisories, and independent audits.
- Browser support and compatibility with current Android Chrome and iOS Safari/installed PWA.
- Direct and group conversations, multi-device identity, device verification, device addition/removal, membership changes, offline queues, and recovery.
- Forward secrecy and post-compromise security properties, including what is and is not supported.
- Server-side requirements, operational burden, free-tier feasibility, and realistic ongoing costs.

If no suitable implementation meets the constraints, stop and document the blocker rather than shipping a weaker substitute.

### 3.2 User identity and devices

Each device/user identity must be created using cryptographically secure randomness through the chosen protocol implementation. Private identity material must never be sent to Supabase, GitHub, analytics, logs, push notifications, or support channels.

Public identity/device data may be published only as required by the protocol. Users need a way to verify a contact/device identity and to detect identity changes. Device revocation must be enforced by the protocol and tested; deleting a UI entry alone is not revocation.

### 3.3 Conversation isolation

Every conversation must have protocol-managed cryptographic state distinct from other conversations. Do not reuse one static password or one global message key across the app. Each participant retains their own private identity material; the protocol establishes and evolves the appropriate session/message keys.

Group membership changes and new devices require protocol-defined key updates. Removed members must not receive future message keys. The exact guarantees for previously received messages must be documented.

### 3.4 Personal encrypted recovery vault

Each user may export one personal recovery document containing only the protocol-approved backup material needed to restore that user's identity and conversation access. It must not be a plaintext file of keys.

Requirements:
- Generate a versioned, integrity-protected encrypted backup format.
- Encrypt locally before offering the file for saving; never upload it automatically.
- Protect it with a separate, user-controlled recovery secret, not the account password or a conversation passcode.
- Use a vetted key-derivation and authenticated-encryption design selected with the protocol/library review. Never invent KDF parameters or cryptographic formats.
- Include format version, algorithm identifiers, salt, nonce/IV, KDF parameters, and authenticated ciphertext as required by the reviewed format. Do not include secrets in filenames or metadata.
- Validate the complete file before accepting it; reject malformed, truncated, unsupported-version, tampered, or wrong-secret imports with safe, understandable errors.
- Never overwrite an existing vault or active keys silently. Show a clear confirmation and preserve a recoverable backup before any replacement.
- Make the consequences of losing both the device and recovery secret explicit: recovery may be impossible.
- Never claim the recovery document can restore messages that were never backed up or data unavailable from the server.
- Provide a safe export/import flow that works on Android and iPhone, including iOS file-picker/share-sheet limitations.
- Do not keep the recovery secret in localStorage, sessionStorage, URLs, logs, clipboard by default, or the same unencrypted file.

A single user vault is easier to manage than one file per conversation, while conversation key material remains logically isolated inside the protocol's backup format. The exact contents must be determined by the selected protocol; do not manually extract or serialize undocumented internal keys.

### 3.5 Unlocking and conversation entry

Opening a conversation may prompt the app to unlock the local crypto store or load the required session state. This is a user-experience gate, not the encryption boundary. A conversation must already be encrypted before sending, regardless of which screen is open.

Locking the app should clear in-memory secrets where practical, while acknowledging JavaScript memory cannot be guaranteed to be securely erased. Backgrounding, device lock, reload, browser crash, and session expiry behaviour must be tested.

### 3.6 Server and data model

Supabase may remain the identity/membership and ciphertext transport/storage layer if the selected protocol supports that architecture. It must never receive private identity keys or recovery secrets. Database policies must continue to enforce conversation membership and sender identity. Push notifications must remain generic and must not contain plaintext message bodies.

The service will still see some metadata necessary for delivery, such as account identifiers, conversation routing, timestamps, and potentially device information. Document precisely what is visible.

No private chat API response or decrypted message body may be added to service-worker Cache Storage. Do not store plaintext messages in browser persistence unless a separately reviewed local encrypted-storage design explicitly requires it.

## 4. Threat model

The design should reduce exposure to:
- A database read or backup leak.
- A curious or compromised service operator attempting to read message bodies.
- An unauthorised account attempting to read another conversation.
- A lost or replaced phone, where a valid recovery vault exists.
- Accidental key reuse or conversation-key mix-ups.
- Malformed, tampered, replayed, duplicated, or out-of-order message payloads, to the extent handled by the selected protocol.

It cannot fully protect against:
- A compromised participant device or operating system.
- A participant deliberately sharing decrypted content.
- Phishing or coercion that obtains the recovery secret.
- Screenshots, external cameras, or copied content.
- Traffic analysis and all metadata exposure.
- A malicious app update delivered to the client that changes code before decryption.
- Data not included in the backup, deleted server-side, or lost before recovery.

## 5. Failure behaviour — fail closed

The app must never silently downgrade to plaintext. If encryption is unavailable, keys are missing, a device is unverified, membership state is stale, decryption fails, or the protocol reports an error:
- Block sending in encrypted mode.
- Do not send plaintext as a fallback.
- Do not display corrupted ciphertext as if it were a valid message.
- Preserve encrypted data for retry where safe.
- Show a clear, non-sensitive error and recovery path.
- Do not leak keys, tokens, message bodies, or cryptographic internals in logs or telemetry.

Legacy temporary plaintext chat must remain visibly separate and explicitly labelled until it is retired. It must never be presented as encrypted.

## 6. Required test programme

No release based only on a successful build. Tests must run on the exact proposed commit and results must be recorded.

### Cryptographic and protocol tests
- Known-answer/interoperability vectors supplied by the selected implementation.
- Independent participants derive matching session state without sharing private keys.
- Distinct conversations do not decrypt each other's payloads.
- Ciphertext tampering, wrong keys, malformed payloads, replay, duplicates, and out-of-order delivery.
- Device addition, removal, identity change, verification, and revocation.
- Group joins, leaves, and membership changes.
- Forward secrecy/post-compromise behaviour as supported by the chosen protocol.
- No plaintext fallback under any error condition.

### Recovery tests
- Correct recovery secret restores only the intended user's supported backup state.
- Wrong secret, damaged file, truncation, bit flips, unsupported version, and maliciously oversized input fail safely.
- Export/import across Android and iPhone.
- Lost device with valid vault; lost vault; lost recovery secret; stale backup; backup replacement; interrupted export/import.
- Confirm recovery does not silently replace a newer identity or roll back security state.

### Application and server tests
- RLS denies non-members and unauthorised devices.
- Sender spoofing is rejected.
- Service-role and private keys never appear in client bundles, network requests, logs, or repository.
- Service worker never caches private API responses.
- Notifications contain no message body or key material.
- Offline/reconnect, refresh, crash, expired session, simultaneous devices, and clock/network changes.
- Android Chrome and installed PWA; iPhone Safari and installed PWA.
- Accessibility, recovery UX, and understandable error states.

### Release gates
1. Threat model and protocol selection reviewed.
2. Disposable local integration environment is reproducible.
3. Unit, protocol, recovery, database, and source-secret checks pass.
4. Android and iPhone test matrix passes on real devices where possible.
5. No critical/high unresolved security findings.
6. Independent cryptographic/security review completed by a qualified reviewer.
7. User-facing privacy notice updated to match verified behaviour.
8. Explicit approval before merge and production deployment.

## 7. Implementation sequence

1. Finish repeatable local Supabase/security test infrastructure.
2. Complete protocol/library comparison and publish a decision record.
3. Implement a non-production local vault format prototype using the selected reviewed primitives.
4. Test export/import and failure cases before connecting it to chat.
5. Implement protocol identity, device verification, and conversation setup.
6. Integrate encrypted message transport with strict no-plaintext fallback.
7. Test group/device changes, recovery, offline behaviour, Android and iPhone.
8. Obtain independent review, fix findings, and only then consider a controlled release.

## 8. Current status

This document is a design and test specification only. No vault, key generation, key exchange, message encryption, or E2EE functionality has been implemented by this document. Current SkyCall temporary chat still stores plaintext message bodies. Existing privacy notices must remain in place until a separately reviewed implementation passes all release gates.
