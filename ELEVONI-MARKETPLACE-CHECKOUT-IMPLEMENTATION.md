# Elevoni marketplace checkout and portal update

## Implemented in this source snapshot

- Added a marketplace customer order model and authenticated customer order endpoints.
- Customer orders begin as `pending_availability`; the availability deadline is set to 48 hours after submission.
- Admins can confirm availability and set delivery cost, mark an unpaid order unavailable, and mark a paid order delivered.
- Customers can view marketplace orders in My Orders, pay only after availability is confirmed using the existing Paystack client/server verification, and cancel eligible unpaid orders.
- Added order idempotency keys, server-side product/status/vendor/quantity checks, payment-reference matching, amount/currency verification, and payment idempotency.
- Captured the 5% product-subtotal commission on checkout orders; delivery is excluded from commission. The order stores the commission and vendor-net snapshots.
- When an admin marks a paid order delivered, platform-order sales are recorded in the vendor sales log with a platform-verified source and deduplicated reference.
- Added marketplace cart storage, Add to order actions on cards and product details, a marketplace cart/checkout page, and marketplace order visibility.
- Reworked Explore around immediate product browsing, category tiles, product cards with media cropping, search, and a category-page control. Removed the Explore filter panel and buyer-requirement form from Explore.
- Moved the buyer requirement form to the Assistant page.
- Updated the homepage hero CTA and hero content to lead to Explore rather than smoked catfish.
- Added image/video previews to Admin product moderation; the existing product approval state gates the listing and its media together.
- Added the 5% commission agreement checkbox to both vendor application entry points. Acceptance, accepted rate, and timestamp are stored and shown in the admin vendor application detail.
- Added the Vendor Portal startup splash screen.
- Extended the access-token lifetime to 90 days and renews it when an authenticated account is reopened through `/api/user/me`.

## Order status outline

`pending_availability` → `available_for_payment` → `payment_pending` → `paid` → `delivered`

An admin may mark an unpaid order `unavailable`; customers may cancel an unpaid order before payment. Payment initialization is rejected until availability is confirmed. A failed Paystack verification returns the order to `available_for_payment` so the customer can retry.

## Important operational notes

- Availability confirmation and customer contact are manual admin actions. The admin portal exposes the customer's email and a WhatsApp contact link; no SMS/email notification service was added.
- Admin delivery confirmation is the event that records the vendor's platform sale. The vendor sale entry is deduplicated by marketplace order reference.
- Existing smoked-catfish checkout endpoints were not rewritten; marketplace checkout uses the same Paystack client and server-side verification pattern.
- Existing authentication still stores the access token in browser local storage for compatibility with the current multi-app auth contract. The 90-day rolling renewal improves persistence, but this does **not** satisfy a strict HttpOnly-cookie-only credential-storage requirement. A cookie/refresh-token migration remains a security follow-up.

## Verification

- JavaScript source syntax checks passed.
- JSX syntax parsing passed for the project source.
- Relative source import checks found no missing local imports.
- Full package builds and automated test suites could not be run in this environment because dependency installation was unavailable: `npm ci` timed out against the registry, and offline installation reported missing npm cache packages. Please run `npm ci`, then each app's build/test scripts in your development environment before deployment.
