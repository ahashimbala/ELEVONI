# Semantic Product Search and Admin Build Fix

## Product discovery behavior

- Customer-facing Elevoni Assistant now treats clear buying intent (for example, “I want to buy”, “I need”, “looking for”, “get me”, and equivalents in supported languages) as product search when a product or intended use is described.
- The assistant is instructed to extract the core product concept and useful attributes rather than preserve purchase filler words. If the intended product is materially ambiguous, it should ask a clarifying question instead of guessing.
- Public marketplace product search now combines literal name/description/species/subcategory search with AI semantic matching over a bounded set of approved products that already satisfy the active category, location/vendor and other filters.
- Elevoni Direct catalogue items are also checked with the same cross-language semantic matcher when applicable.
- AI matching returns only IDs from supplied catalogue records. Exact search remains available if AI matching fails. Search does not create listings or guarantee stock.

## Admin build error

Corrected literal `\\n` text accidentally inserted in the JSX source for:
- `admin/src/components/Navbar/Navbar.jsx`
- `admin/src/App.jsx`

These were literal backslash-n characters, not actual line breaks, and caused Vite's “Invalid Unicode escape sequence” / “Keywords cannot contain escape characters” errors.

## Validation

- `node --check` passed for the modified backend JavaScript modules.
- Verified no literal `\\n` remains in the modified admin JSX source.
- Attempted `npm ci --ignore-scripts --no-audit --no-fund` for the admin app, but dependency installation timed out in this environment; therefore a complete Vite build could not be verified here. Run `npm ci` and `npm run build` in the `admin` project root or let Vercel install and build after pushing.
