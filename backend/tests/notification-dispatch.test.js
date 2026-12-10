import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const notificationControllers = [
  "../controllers/orderController.js",
  "../controllers/paymentController.js",
  "../controllers/vendorController.js",
  "../controllers/marketplaceCustomerPaymentController.js",
  "../controllers/marketplaceEnquiryController.js",
  "../controllers/productController.js",
  "../controllers/marketplaceCustomerOrderController.js",
];

test("transactional notification dispatches are awaited before serverless handlers return", async () => {
  for (const path of notificationControllers) {
    const source = await read(path);
    assert.doesNotMatch(source, /\bvoid\s+notify(?:User|Customer|Admins)\s*\(/, `${path} must not fire-and-forget push delivery`);
  }
});

test("vendor review and legacy admin status updates both dispatch application decisions", async () => {
  const review = await read("../controllers/vendorController.js");
  const legacyAdmin = await read("../controllers/adminController.js");
  assert.match(review, /const notificationDelivery = await notifyUser\(updated\.userId/);
  assert.match(review, /notificationDelivery:\s*\{/);
  assert.match(legacyAdmin, /const notificationDelivery = await notifyUser\(updated\.userId/);
  assert.match(legacyAdmin, /notificationDelivery:\s*\{/);
});

test("all three notification settings clients verify that device subscriptions were saved", async () => {
  for (const path of [
    "../../frontend/src/components/PushNotificationSettings.jsx",
    "../../vendor-portal/src/components/PushNotificationSettings.jsx",
    "../../admin/src/components/PushNotificationSettings.jsx",
  ]) {
    const source = await read(path);
    assert.match(source, /saveResponse\.data\?\.success !== true/, `${path} must not silently mark an unsaved subscription as enabled`);
  }
});
