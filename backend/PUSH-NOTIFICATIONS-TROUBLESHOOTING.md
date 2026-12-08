# Elevoni push notifications: verify and troubleshoot

## 1. Confirm backend environment variables

Set these in the **backend API deployment** environment (not only the admin or storefront Vercel project):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (secret)
- `VAPID_SUBJECT` (`mailto:valid-contact@example.com` or an HTTPS contact URL)

The public/private keys must be a matching pair. Generate a pair from the backend folder with `npm run generate:vapid`. If you change the VAPID pair, each browser/device must renew its push subscription. Use the app's Enable notifications button again; this update checks the existing subscription key and recreates it when it differs.

## 2. Test each account/device

1. Sign in to the intended customer, vendor, or admin account in the exact browser/device that should receive alerts.
2. Open the notification settings and enable notifications. Browser permission must be **Allowed**.
3. Click **Send test notification** / **Test alert**.
4. If the API reports `no_subscriptions`, enable notifications again while signed in to that account.
5. If it reports `delivery_failed`, check the backend logs for `[push] Delivery failed` and the HTTP status code. Do not share subscription endpoints, private VAPID keys, or auth/p256dh keys.
6. If the API says the push service accepted it but no notification appears, check the browser's site notification permission, OS notification settings / Focus or Do Not Disturb, and that the correct app/site is installed/opened. Push service acceptance is not proof the OS displayed it.

## 3. Marketplace order alert

When a marketplace checkout order is saved successfully, the backend sends an admin push to all accounts with role `admin` that have a saved subscription. This is best-effort and does not block checkout. Admin must subscribe while signed in to the admin account, on the browser/device where the alert is expected.

## 4. Deployment

Deploy the updated backend and all three web apps (storefront, vendor portal, admin). The push test endpoint is `POST /api/user/push/test` and requires the user's normal authentication token. It is rate-limited.
