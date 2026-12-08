# Elevoni Push Notification Cleanup

## Changes
- Removed the user-facing push test notification action from the customer storefront, vendor portal, and admin.
- Removed the authenticated `POST /api/user/push/test` backend route and its test-only controller handler.
- Removed admin-only test-button styling.
- Updated push troubleshooting instructions to validate delivery with real notification events.

## Preserved
- Push subscription creation and renewal handling.
- Public VAPID key endpoint.
- Push subscription deletion / notification opt-out.
- Real order, marketplace, vendor, and admin notification delivery code.
- iOS Home Screen PWA setup and permission handling.

## Validation
- Confirmed no remaining references to the removed test endpoint or test notification action in the application source.
- `node --check` passed for the modified backend controller and route.
- Full frontend production builds were not run in this packaging environment because dependency installation did not complete.
