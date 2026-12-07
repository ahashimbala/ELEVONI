# Vendor splash and product gallery correction

- Restored the Elevoni logo in the vendor portal header after the splash.
- Added explicit splash overlay, fixed logo dimensions, and object-fit containment so the splash mark cannot render at its full natural size.
- Product detail media preview now adapts its aspect ratio to the loaded image or video dimensions, with a viewport height cap.
- The opened gallery thumbnail strip renders video poster thumbnails from the same `getVideoThumbnailUrl` helper used by video playback and slider previews.
- No change to the app logo asset or the splash-screen artwork.

Validation: source reviewed; ZIP integrity checked. Full Vite build not run because project dependencies are not installed in this workspace.
