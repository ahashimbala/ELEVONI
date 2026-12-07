# Elevoni opt-in web push notifications

Elevoni's browser Web Push notifications are opt-in and use the same VAPID configuration across the storefront, vendor portal, and admin workspace. They are best-effort and do not block checkout, payment, application review, or listing moderation.

## Notification coverage

- **Customers:** direct order status changes, direct payment verification, marketplace availability decisions, marketplace payment verification, and marketplace delivery updates.
- **Vendors:** vendor application decisions, listing approval/rejection/status changes, and marketplace contact-link enquiry intent for their listings. Enquiry alerts describe a contact-link click only; they are not a confirmed order or sale.
- **Admins:** new vendor applications and new vendor listings awaiting review.

Each signed-in user subscribes their own browser/device from the relevant app. Admin notifications are sent to accounts with the admin role. Vendor notification delivery is linked to the vendor profile's account owner.

## Configure VAPID

From the backend directory, run:

```powershell
npm run generate:vapid
```

Copy the generated `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` into the backend environment (local `.env` and the backend hosting environment). Never commit or expose `VAPID_PRIVATE_KEY`. The subject should be a valid `mailto:` address or HTTPS contact URL controlled by Elevoni.

Restart/redeploy the backend after setting the values. If the keys are absent, notification settings will report that push is not configured and normal operations continue without push.

## Enable notifications

- **Customer:** sign in to the storefront, open **My Orders**, and enable order notifications.
- **Vendor:** sign in to the Vendor Portal and enable vendor notifications in the notification panel below the workspace.
- **Admin:** sign in to the Admin workspace and select **Enable admin alerts** in the header.

The deployed app must use HTTPS (localhost is allowed for local development). The browser must support Notifications, Push API, and Service Workers, and the user must grant permission. Each app provides a way to turn notifications off; browser-level permission can also be revoked in browser settings.

Push subscription endpoints are associated with the authenticated account. API endpoints do not accept a client-supplied user ID.

## Native app limitation

This is browser Web Push for the storefront/vendor/admin web apps and their PWAs. Existing Capacitor Android and iOS native shells need separate native push integration (FCM/APNs credentials and native plugin setup) before native-device push can be claimed as supported. No provider credentials or production deployment were added.
