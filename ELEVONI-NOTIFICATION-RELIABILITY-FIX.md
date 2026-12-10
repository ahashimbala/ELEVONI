# Elevoni notification reliability update

## What changed

- All existing transactional push dispatches in backend controllers are awaited before a request handler returns. This prevents serverless runtimes from ending a request while a fire-and-forget push request is still running.
- Vendor application decisions now report push-delivery diagnostics to the admin UI. The admin receives a clear warning when the vendor has no saved device subscription, push delivery fails, or delivery cannot be confirmed.
- The legacy admin vendor-status endpoint now sends the same application-status notification as the vendor review endpoint.
- Storefront, vendor portal, and admin no longer silently mark an existing browser subscription as enabled when saving it to the backend fails. Subscription synchronization errors are surfaced to the signed-in user.
- Backend push logs now make missing VAPID configuration, missing recipient subscriptions, and delivery failures distinguishable without logging private keys, JWTs, or subscription endpoints.
- The test-notification feature remains removed. These changes preserve real event-driven notifications.

## Event coverage in the current code

| Event | Recipient |
| --- | --- |
| New vendor application | Admin devices |
| Vendor application approved, rejected, suspended, reinstated, or reopened | Applicant/vendor devices |
| New vendor listing or resubmitted listing | Admin devices |
| Vendor listing moderation decision | Vendor devices |
| New direct customer order | Admin and customer devices |
| Direct order status update | Customer devices |
| Direct order payment confirmed | Customer and admin devices |
| New marketplace checkout order | Admin and customer devices |
| Marketplace payment confirmed | Customer and admin devices |
| Marketplace order availability/delivery status update | Customer devices |
| Marketplace buyer enquiry/contact intent | Vendor devices |

## Required operational setup

Push notifications are opt-in and subscription-based. Each intended recipient must enable notifications while signed in on the relevant app/device:

- Admin: Elevoni Admin
- Vendor: Elevoni Vendor
- Customer: Elevoni storefront / My Orders

The browser permission alone is not enough: the app must also successfully save the device subscription to the backend. This update makes a failed save visible instead of displaying a false enabled state.

A successful push-service response means the push provider accepted the message; it cannot guarantee that the operating system displayed it. Device notification settings, Focus modes, browser support, and network connectivity still apply.

## Validation performed

- `node --check` passed for backend controllers and push service modules.
- `node --test tests/notification-dispatch.test.js tests/web-push.test.js`: 9 tests passed.
- The existing full vendor route test could not run in this environment because the dependency installation timed out and the local `express` package was incomplete. Frontend production builds were not run for the same dependency-installation limitation.
- Live delivery to deployed devices was not performed from this environment. Deploy the backend and all three web apps, then test each recipient role using real events.
