# Elevoni Admin PWA and Push Notifications

The admin portal now has its own installable PWA shell and service worker. The existing admin favicon is unchanged; PWA-sized icons were added as separate files derived from that existing favicon.

## Deploy

1. Deploy the `admin` folder as the admin site's root (Vercel project root should be `admin`).
2. Serve it over HTTPS. Service workers and Web Push require a secure context; `localhost` is the development exception.
3. Ensure the deployed site serves `/manifest.webmanifest` and `/sw.js` as static files. The existing `admin/vercel.json` SPA rewrite should continue to let Vite routes resolve.
4. After deployment, open the admin site in Chrome/Edge and reload once. The admin service worker registers on app startup.

## Install the admin PWA

- Chrome/Edge desktop: use the **Install** button in the admin navbar, or the browser's Install app / Add to Home screen menu.
- Android Chrome: use **Install** or the browser menu's Install app.
- iPhone/iPad Safari: tap Share, then **Add to Home Screen**. iOS does not expose the same install prompt event as Chromium.

## Enable admin push

1. Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in the backend environment.
2. Redeploy/restart the backend.
3. Sign in to the admin portal over HTTPS.
4. Click **Enable admin alerts** and allow browser notifications.

The backend uses the existing authenticated push subscription endpoints and admin notification fan-out. A browser subscription is per browser/device; enable alerts on each device where admin notifications are wanted.

If browser notifications were previously blocked, open the site's browser settings and change Notifications to Allow, then reload and enable alerts again.

## Offline behavior

The PWA caches its static app shell and can show the cached admin shell while offline. Admin data, API requests, order processing, review actions and vendor operations still require an internet connection. The PWA does not make admin operations available offline.
