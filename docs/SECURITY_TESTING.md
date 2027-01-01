# SkyCall security checks

## Local command

Run:

```sh
npm ci
npm run test:security
npm run build
```

The security baseline suite uses Node.js built-in test runner and adds no runtime dependency or paid service.

## What it checks

- The browser Supabase client is configured with public browser credentials only.
- The service worker ignores non-GET and cross-origin requests.
- The service worker's dynamic cache allowlist remains limited to same-origin static assets.
- Temporary chat remains marked as temporary and its non-E2EE warning remains visible in source.
- Local environment files remain excluded from version control.
- Known service-role credential configuration and PEM private-key markers do not appear in the browser source files inspected by the test.

## Limits

These are regression checks, not a penetration test, cryptographic review, complete secret scanner, database integration test, or proof of end-to-end encryption. They inspect selected source invariants and can miss new attack classes or secrets in files outside the inspected paths. Database RLS tests still require a reproducible disposable Supabase environment. No production data is created or changed by this suite.

The CI result must be read against the exact commit SHA. A passing source check does not authorise deployment of E2EE or a recovery vault.
