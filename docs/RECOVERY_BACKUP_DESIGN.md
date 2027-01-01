# SkyCall Recovery and Backup Design

**Status:** Design and acceptance criteria only. No recovery vault or E2EE is implemented.
**Branch:** `security/privacy-shield`
**Production impact:** None.
**Cost:** No paid service or new hosted backup. User-controlled local/offline copies only.

## 1. Recovery objectives

The recovery system must cover distinct failure cases rather than treating one file as a universal backup:

1. The app closes, reloads, or the phone restarts: the same phone can unlock its locally stored encrypted vault.
2. The phone is lost, damaged, reset, or replaced: the user can restore from a separately exported recovery package.
3. The local vault becomes corrupted: restore from a previously verified recovery package.
4. An export is truncated, modified, wrong-version, or opened with the wrong recovery secret: reject it safely without changing the current vault.
5. A restore is interrupted: retain the pre-restore state and allow a safe retry.
6. A backup is old: show its creation/version information and warn that later messages or key changes may not be recoverable from it.

No system can guarantee recovery if every copy and the required recovery secret are lost. The app must state this before users rely on it.

## 2. Two independent recovery layers

### Layer A — on-phone encrypted vault

- Store only encrypted protocol-approved backup/state data in IndexedDB; do not store plaintext message bodies or recovery secrets there.
- Use the selected protocol's supported crypto-store and backup APIs wherever possible. Do not serialize undocumented internal protocol keys.
- If a separate local wrapping mechanism is genuinely required, use a reviewed cryptographic design and vetted implementation; do not invent algorithms or KDF parameters.
- A non-extractable Web Crypto key in IndexedDB may reduce accidental key export, but it is not hardware-backed protection and does not prevent malicious same-origin script from asking the browser to use it. Browser storage may be cleared, copied, or lost.
- Do not claim that PWA storage is equivalent to iOS Keychain, Android Keystore, Secure Enclave, or a native secure element.
- Locking the app should clear in-memory references where practical. Test backgrounding, device lock, reload, browser eviction, storage quota, and private-browsing behaviour.
- If local storage is missing or unreadable, do not silently generate a replacement identity. Enter an explicit recovery state.

### Layer B — user-controlled offline recovery package

- Provide an explicit export action after the protocol has created supported backup material.
- Encrypt the package on-device before writing it to a user-selected file. Never upload it automatically.
- Protect it with a dedicated recovery secret, distinct from the account password and any local app-unlock secret.
- Do not save the recovery secret in the export file, app storage, logs, analytics, URL, clipboard, or the same folder as an unprotected note.
- Use only the selected protocol's documented backup format or a separately reviewed, versioned authenticated-encryption container. Cryptographic algorithms and KDF parameters must be selected by security review, not guessed in feature code.
- Include only non-secret format metadata needed for compatibility: format version, creation time, protocol/library version, algorithm/KDF identifiers, salt/nonce and authenticated ciphertext as applicable. Never put secret values in filenames.
- The export UI must clearly say that losing both the package and its recovery secret can make recovery impossible.
- On iPhone and Android, use the platform file picker/share sheet where supported. Explain that the user must choose a location they control. Do not imply that a browser download is automatically backed up to iCloud or Google Drive.
- Encourage a second user-managed copy in a separate safe location, but do not create or upload it automatically. The user must understand that extra copies increase the number of places the file could be exposed.

## 3. Backup freshness and integrity

- Show the last successful export date and the state/version it covers.
- Warn when a backup is stale after identity/device changes or protocol backup-state changes.
- Do not claim a backup is current merely because a file exists.
- Authenticate the complete package before importing any content.
- Reject invalid authentication tags, wrong secrets, malformed structure, truncated files, unsupported versions, unexpected algorithms, and unreasonable file sizes.
- Never partially import a failed package.
- Do not overwrite newer local state silently. Show a clear comparison and require explicit confirmation.
- Preserve the pre-restore local state until the restored state has passed validation and a post-restore health check.
- Keep an audit of backup events limited to non-sensitive status/time/version metadata; never log keys, secrets, ciphertext contents, or message bodies.

## 4. Recovery UX

### First-time setup
1. Explain what the local vault protects and what it does not.
2. Create the protocol identity using the selected protocol implementation.
3. Confirm that local encrypted state persists across app restart.
4. Offer creation of the offline recovery package.
5. Ask the user to confirm they have saved it; never display or store the recovery secret again unnecessarily.
6. Explain that a recovery package must be refreshed after supported key/device changes.

### Normal phone use
1. Unlock the local vault when needed.
2. Open conversations only after protocol state is ready.
3. If the local vault cannot be opened, pause encrypted messaging and offer recovery; do not create a replacement identity in the background.

### New or replacement phone
1. Install/open SkyCall and authenticate the account.
2. Select Restore from recovery package.
3. Choose the file using the device file picker.
4. Enter the separate recovery secret locally.
5. Validate format and authentication before changing any local state.
6. Restore only the protocol-supported state and verify identity continuity/device status.
7. If the protocol requires device verification or a new-device approval, enforce that flow.
8. Run a post-restore test and show which history/state was and was not recovered.
9. Keep the imported package intact; never delete it automatically.

### Lost recovery secret or package
- Do not offer a fake password reset that bypasses encryption.
- If the protocol has a documented secure recovery mechanism, explain its exact trust assumptions.
- Otherwise explain that encrypted history may be unrecoverable. Account access alone must not be represented as sufficient to decrypt old messages.

## 5. Required recovery test matrix

Run against disposable test identities and the exact release candidate. No production user accounts or production message data.

| Scenario | Expected result |
|---|---|
| Close/reopen app on same phone | Local vault unlocks and state remains consistent |
| Restart phone | Local vault remains usable after re-authentication/unlock |
| Clear site data / browser storage | Local copy is treated as lost; restore flow is offered |
| Lost phone + valid recovery package | Restore on a second device, then verify identity/device state |
| Wrong recovery secret | Authentication fails; no state is imported or overwritten |
| One-bit corruption / tampering | Integrity validation fails; no partial import |
| Truncated or empty file | Clear validation error; existing vault unchanged |
| Unsupported future/old format version | Safe rejection or documented migration; no destructive fallback |
| Oversized/malformed input | Bounded processing; safe rejection |
| Interrupted export | No success message; no falsely marked current backup |
| Interrupted import | Previous vault remains intact; retry is possible |
| Stale backup | User sees age/state warning and missing-history limitations |
| Existing newer vault | No silent rollback or overwrite |
| Duplicate import | Idempotent or clearly rejected; no duplicate devices/identities |
| iOS Safari and installed PWA | File selection, save/share, reload and restore work or a documented limitation is shown |
| Android Chrome and installed PWA | File selection, save/share, reload and restore work |
| Storage quota/private browsing | Clear failure; no false claim that backup succeeded |
| App update/schema migration | Existing vault remains readable or a tested migration/rollback is provided |

## 6. Release gates

Recovery is not ready for real users until all of the following are true:

- A specific maintained E2EE protocol and its official backup/recovery mechanism have been selected.
- No undocumented internal keys are manually exported.
- Unit tests and protocol interoperability tests pass.
- Every applicable recovery test above passes on Android and iPhone, including real devices where possible.
- At least one clean restore drill is completed from a separately saved package onto a second device.
- A tampered/wrong-secret restore demonstrably leaves the existing vault unchanged.
- Backup freshness and identity/device continuity are verified.
- No plaintext fallback exists in encrypted conversations.
- Independent security review has no unresolved critical/high findings.
- The privacy notice accurately describes the tested system.
- Explicit approval is obtained before merge or production deployment.

## 7. Platform and security limitations

The Web Crypto API supports cryptographic key operations and IndexedDB can persist CryptoKey objects, but browser storage does not guarantee hardware-backed key protection. Non-extractable keys restrict direct export; they do not stop malicious same-origin code from invoking cryptographic operations, nor do they guarantee protection from device/profile access. iOS and Android PWA storage may be cleared by the browser or operating system.

References:
- W3C Web Cryptography API: https://www.w3.org/TR/2026/WD-webcrypto-2-20261216/
- MDN CryptoKey: https://developer.mozilla.org/en-US/docs/Web/API/CryptoKey
- MDN CryptoKey.extractable: https://developer.mozilla.org/en-US/docs/Web/API/CryptoKey/extractable
- OWASP HTML5 Security Cheat Sheet: https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/HTML5_Security_Cheat_Sheet.md

## 8. Current implementation status

This document defines requirements only. The phone-local vault, offline export/import, protocol backup integration, recovery UI, and recovery tests have not been implemented. Current SkyCall chat remains temporary plaintext chat and is not end-to-end encrypted. Do not deploy or advertise this design as a working backup or encryption feature.
