# Elevoni Assistant language, matching and marketplace result update

## Changes made

- Removed the customer and vendor assistant’s “play/hear response” controls and all browser/cloud response-speech playback code. Voice input (microphone recording and transcription) remains available.
- Removed the customer/vendor response-speech API routes and controller handlers, retired the unused N-ATLaS speech-generation stub, removed ElevenLabs TTS configuration from environment examples, and removed the unused ElevenLabs voice-generation service/tests. Active speech recognition remains configured through OpenAI or Dynamic ASR.
- Added ASR language resolution for English, Nigerian Pidgin, Hausa, Igbo and Yoruba. A clearly detected language from a voice recording updates the assistant language before the user sends the transcript. An explicitly selected non-English language is preserved if ASR reports English because of code-switching. Pidgin remains selected when ASR returns English.
- Strengthened customer assistant language instructions and the final localization pass so ordinary assistant sentences are written in the selected language, without English helper phrases. Non-English localization failures do not silently return English.
- Broadened approved Marketplace cross-language candidate retrieval so an inferred category, unit or price filter cannot accidentally exclude a product whose name is in another language. Candidate matching still limits results to approved, available vendor listings and an explicitly requested location scope.
- Added localized product-name display for matched listings (while retaining the original catalogue name as a reference). The cross-language matcher continues to compare buyer wording and supplier product details semantically, including Hausa, Igbo, Yoruba and Nigerian Pidgin names and transliterations.
- Changed assistant result cards from enquiry links to **Add to order** actions. Marketplace results go into the separate marketplace cart; Elevoni Direct products go into the existing Direct cart. The product details link remains. The marketplace order flow still confirms availability and delivery before payment; a card or cart item is not a confirmed order, stock reservation or payment.
- Localized the result-card labels and stock/availability notes in the five supported languages.
- Preserved the earlier Web Push/VAPID setup, saved delivery-profile feature, transparent in-app logo updates and original PWA app icons. Bumped the push-enabled service-worker cache versions so deployed PWAs can refresh to the new web assets.

## Important limits

Language matching and translation are improved, but equal quality across languages cannot be guaranteed by code alone. The current model/provider may still make transcription, product-name or translation mistakes. Native-speaker testing is required for each supported language, especially code-switching, dialects, local product names, units, quantities and ambiguous species/forms. Original catalogue names remain visible for verification.

No production deployment, production database changes or live provider calls were performed. Dependency installation timed out in this environment, so the prebuilt Capacitor Android JavaScript bundles were not regenerated; rebuild the frontend and vendor portal before producing a new APK. The original PWA app icons were not changed.
