# Elevoni Admin Editing and Vendor Location Update

## Included changes
- Added an admin-only vendor application edit endpoint (`PATCH /api/vendor/admin/:id`). It supports editing the business name, contact name, phone, location, LGA, state, and business description. Contact-name edits are synchronized to the linked account name. Existing application status and review history are preserved.
- Added an edit panel to the admin Vendor Applications detail view.
- Added an admin-only product listing edit endpoint (`PATCH /api/products/admin/:id`) for product name, description, price, unit, stock, availability, and product attributes.
- Added an Edit listing action to Marketplace Product moderation.
- Added the vendor's LGA/state (or legacy location fallback) to each vendor product card in the storefront, before the product details page. Elevoni Direct products are not given a vendor location label.

## Validation
- `node --check` passed for the modified backend controllers and route modules.
- Frontend/admin production builds and browser interaction tests were not run because dependencies are not installed in this working copy.
- Deploy backend, admin, and storefront together. Verify edits using an admin account and confirm vendor location on the public marketplace cards.
