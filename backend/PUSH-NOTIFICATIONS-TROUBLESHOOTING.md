# Elevoni push notifications: verify and troubleshoot

## 1. Confirm backend environment variables

Set these in the **backend API deployment** environment (not only the admin or storefront Vercel project):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT` (a real `mailto:you@your-domain.com` contact email or public HTTPS URL; do not use `example.com`, `localhost`, or a placeholder)

The public/private keys must be a matching pair. Generate a pair from the backend folder with `npm run generate:vapid`. If you change the VAPID pair, each browser/device must renew its push subscription. Use the app's Enable notifications button again; this update checks the existing subscription key and recreates it when it differs.

## 2. Test each account/device

1. Sign in to the intended customer, vendor, or admin account in the exact browser/device that should receive alerts.
2. Open the notification settings and enable notifications. Browser permission must be **Allowed**.
3. Trigger a real notification event (for example, a marketplace order or an order status update) and verify the intended recipient receives it.
4. If the API reports `no_subscriptions`, enable notifications again while signed in to that account.
5. If it reports `delivery_failed`, check the backend logs for `[push] Delivery failed` and the HTTP status code. Do not share subscription endpoints, private VAPID keys, or auth/p256dh keys.
6. If the API says the push service accepted it but no notification appears, check the browser's site notification permission, OS notification settings / Focus or Do Not Disturb, and that the correct app/site is installed/opened. Push service acceptance is not proof the OS displayed it.

## 3. Marketplace order alert

When a marketplace checkout order is saved successfully, the backend sends an admin push to all accounts with role `admin` that have a saved subscription. This is best-effort and does not block checkout. Admin must subscribe while signed in to the admin account, on the browser/device where the alert is expected.

## 4. Deployment

Deploy the updated backend and all three web apps (storefront, vendor portal, admin). The temporary push test endpoint has been removed from the application. Validate delivery using real notification events in a controlled test account.

## 4. Apple `BadJwtToken` (HTTP 403)

Apple's `web.push.apple.com` returns `BadJwtToken` when the VAPID JWT is missing/invalid, signed by the wrong private key, has a `sub` that is not a valid `mailto:` or HTTPS contact URI, has an `aud` that is not the push-service origin, or expires more than 24 hours in the future. This project creates a 12-hour expiry and derives `aud` from the subscription endpoint origin. Check the deployed backend's `VAPID_SUBJECT` first; never use the generated example placeholder. Use a real contact email or public HTTPS URL, redeploy the backend, then trigger a real notification event. Do not rotate VAPID keys unless you also resubscribe each browser/device.

## Recipient subscription checks

A user must enable notifications inside the app they use while signed in. Admin, vendor portal, and storefront each run on their own origin and service-worker scope, so enable notifications separately in each app/device. The browser permission alone is not sufficient; the subscription must be saved by `POST /api/user/push/subscribe`. The app now reports subscription-sync errors instead of silently showing notifications as enabled.

When an admin approves or rejects a vendor application, the admin review response includes `notificationDelivery`. `status: "no_subscriptions"` means the vendor has not saved an enabled device subscription; `status: "delivery_failed"` means the push provider rejected one or more sends; `sent` counts subscriptions accepted by the push provider. Check the backend logs for the matching `[push]` diagnostic.

All controller-triggered push dispatches are awaited before the HTTP handler returns so serverless deployments do not discard background push work.
