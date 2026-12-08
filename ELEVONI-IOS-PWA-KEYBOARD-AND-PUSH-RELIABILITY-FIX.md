# Elevoni iOS PWA keyboard and push reliability update

## Keyboard/focus
- Added a small iOS Home Screen web-app focus compatibility handler in each React entrypoint. It focuses editable controls synchronously from the tap without cancelling native pointer/touch events.
- Added focused-field visibility handling using `visualViewport` so fields remain visible as the iOS keyboard resizes the app.
- Added text-selection/touch CSS for editable controls and retained 16px field sizing to avoid iOS auto-zoom.
- Added `viewport-fit=cover` and Apple standalone metadata to the vendor portal.

## Push subscription reliability
- Push settings now ensure the root service worker registration is active before reading or subscribing.
- Existing subscriptions are checked against the current backend VAPID public key when the browser exposes the application-server key. The frontend obtains the key from the authenticated backend `/api/user/push/public-key` endpoint; `VITE_VAPID_PUBLIC_KEY` is not read by the current app code, so the backend `VAPID_PUBLIC_KEY` is the source of truth. Mismatched/unknown-key subscriptions are removed from the account and unsubscribed so the user can re-enable with the current key.
- The admin permission prompt now runs before any asynchronous registration call, preserving iOS user activation.
- iPhone settings explicitly require the installed Home Screen app; the code prompts users to install it instead of attempting unsupported Safari-tab push.
- Service-worker shell cache versions were bumped; vendor shell installation now tolerates optional assets failing to cache instead of rejecting installation.
- Backend push logs now include the push-service hostname and response body for rejected requests (up to 1200 characters), without logging the full subscription endpoint or VAPID private key.

## iPhone test procedure
1. Deploy frontend and vendor portal, plus backend changes.
2. Remove the old Elevoni Home Screen web app from iPhone.
3. Open the deployed site in Safari and use Share → Add to Home Screen; launch from the new icon.
4. Sign in, tap Enable notifications, accept the iOS prompt, and send a test notification.
5. If delivery fails, inspect backend logs for `[push] Delivery failed`; the `endpointHost` and `responseBody` now reveal the push service's reason.
6. Test a customer order and a vendor/admin event separately to verify event triggers as well as device delivery.

## Validation limits
Source syntax and service-worker scripts should be checked after applying. A physical iPhone is required to confirm native keyboard display and iOS web-push delivery; this environment cannot simulate iOS Home Screen behavior.
