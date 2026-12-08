# Apple Web Push `BadJwtToken` fix

The current backend VAPID implementation creates an audience from the push endpoint origin and an expiration 12 hours in the future. Its generated key pair is validated for a public/private match. Apple `BadJwtToken` therefore requires checking the deployed `VAPID_SUBJECT` first, along with ensuring the deployed environment variables match this code.

The key-generation script previously printed `VAPID_SUBJECT=mailto:your-support-email@example.com`. That is a placeholder and must not be copied as the production subject. Set the backend deployment's `VAPID_SUBJECT` to a real contact URI, such as `mailto:real-contact@your-domain.com` or a public HTTPS URL for your domain. Apple lists invalid `sub`, invalid `aud`, wrong signing key, and expiry beyond 24 hours as causes of `BadJwtToken`.

The backend now rejects placeholder/example and localhost subjects during VAPID configuration validation. The key-generation script no longer prints a ready-to-copy placeholder. Tests verify JWT signature/audience and reject placeholder subjects.

## Required production action

1. In the backend Vercel project, change only `VAPID_SUBJECT` to a real contact email or public HTTPS URL.
2. Keep the existing matching `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`; do not rotate them for this subject issue.
3. Redeploy the backend.
4. Send a test notification to the iPhone PWA's existing subscription.

If Apple still returns `BadJwtToken`, inspect the JWT claims safely server-side (do not log the full JWT): `aud` must equal the Apple push endpoint origin, `exp` must be Unix seconds and less than 24 hours ahead, and `sub` must be the real contact URI. Never log the private key or full subscription endpoint.
