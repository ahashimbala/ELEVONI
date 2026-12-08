import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (relative) => readFile(path.join(projectRoot, relative), "utf8");

test("customer and vendor assistants no longer expose spoken-response playback", async () => {
  const [customer, vendor, customerRoute, vendorRoute, customerController, vendorController] = await Promise.all([
    read("frontend/src/pages/ElevoniAssistant/ElevoniAssistant.jsx"),
    read("vendor-portal/src/pages/NAtlas/NAtlas.jsx"),
    read("backend/routes/nAtlasCustomerRoute.js"),
    read("backend/routes/nAtlasRoute.js"),
    read("backend/controllers/nAtlasCustomerController.js"),
    read("backend/controllers/nAtlasController.js"),
  ]);
  for (const source of [customer, vendor, customerRoute, vendorRoute, customerController, vendorController]) {
    assert.doesNotMatch(source, /speechSynthesis|ElevenLabs|\/speech|Play voice message|Read response aloud/);
  }
  assert.match(customerRoute, /\/transcribe/);
  assert.match(vendorRoute, /\/transcribe/);
});

test("assistant marketplace product results use the marketplace order cart, not enquiry links", async () => {
  const [customer, service, cartHelper] = await Promise.all([
    read("frontend/src/pages/ElevoniAssistant/ElevoniAssistant.jsx"),
    read("backend/services/nAtlasCustomer.js"),
    read("frontend/src/utils/marketplaceCart.js"),
  ]);
  assert.match(customer, /Add to order/);
  assert.match(customer, /addMarketplaceCartProduct/);
  assert.doesNotMatch(customer, /marketplaceEnquiryUrl|Enquire with seller/);
  assert.match(service, /Marketplace listings can be added to a marketplace order/);
  assert.match(service, /localizeListingNames/);
  assert.match(cartHelper, /addMarketplaceCartProduct\(product, quantity = 1\)/);
});

test("customer and vendor assistant contracts carry a response language", async () => {
  const [customer, vendor] = await Promise.all([
    read("backend/services/nAtlasCustomer.js"),
    read("backend/services/nAtlasIntelligence.js"),
  ]);
  assert.match(customer, /responseLanguage: \{ type: "string", enum:/);
  assert.match(customer, /criteria\.responseLanguage/);
  assert.match(vendor, /responseLanguage: \{ type: "string", enum:/);
  assert.match(vendor, /return \{ reply, draft, salesDraft, language: responseLanguage/);
});
