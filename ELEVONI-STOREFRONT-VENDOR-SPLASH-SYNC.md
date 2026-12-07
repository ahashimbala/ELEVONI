# Elevoni splash screen sync

- Customer storefront and vendor portal already use the same splash artwork (`splash-screen.png`) and identical Android native splash drawable/theme setup.
- Storefront already had two additional Apple startup images for the 420 x 912 CSS-pixel iPhone Air portrait/landscape configuration.
- Added those same two assets to the vendor portal public and bundled Android assets, and added the corresponding Apple startup-image declarations to the vendor portal HTML.
- Kept the separate app IDs and app names unchanged. No React overlay splash was introduced.
