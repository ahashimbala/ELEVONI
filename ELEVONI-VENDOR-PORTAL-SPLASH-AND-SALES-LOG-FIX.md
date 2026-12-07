# Vendor portal splash and sales log correction

## Vendor portal splash
- Removed the extra splash overlay introduced in the recent marketplace/cart update.
- Kept the existing vendor portal layout, navigation, authentication flow, and responsive desktop/mobile navigation unchanged.
- The prior source archive available for comparison (ELEVONI-updates.zip, dated November 29) does not contain a separate splash-screen component. No replacement splash was invented. If the original production splash is a separate component not included in this source, it will need to be restored from that exact source.

## Sales log
- Moved Buyer name out of the optional “Add more details” section and into the main sale form.
- Marked Buyer name as required in the form and added required-field validation before submission.
- Kept buyer phone/contact, state, area, and notes in the optional section.

## Validation
- Confirmed no newly added vendor-splash overlay or styles remain in VendorLayout.
- Confirmed Buyer name is before the optional-details section, has the HTML required attribute, and is validated in the submit validation logic.
- Full Vite build/lint was not run because vendor-portal dependencies are not installed in this working copy.
