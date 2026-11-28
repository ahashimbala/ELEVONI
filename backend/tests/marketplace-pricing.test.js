import test from "node:test";
import assert from "node:assert/strict";
import { calculateMarketplaceAmounts } from "../services/marketplacePricing.js";

test("5% commission applies to product subtotal and excludes delivery cost", () => {
  assert.deepEqual(calculateMarketplaceAmounts({ quantity: 10, unitPrice: 25000, deliveryCost: 5000, commissionRate: 5 }), {
    productSubtotal: 250000,
    commissionAmount: 12500,
    totalAmount: 255000,
    vendorNetAmount: 242500
  });
});

test("commission and delivery are snapshotted as separate amounts", () => {
  assert.deepEqual(calculateMarketplaceAmounts({ quantity: 2.5, unitPrice: 1000, deliveryCost: 300, commissionRate: 5 }), {
    productSubtotal: 2500,
    commissionAmount: 125,
    totalAmount: 2800,
    vendorNetAmount: 2675
  });
});

test("invalid marketplace amounts fail closed", () => {
  assert.throws(() => calculateMarketplaceAmounts({ quantity: 0, unitPrice: 1000 }), /Invalid marketplace/);
  assert.throws(() => calculateMarketplaceAmounts({ quantity: 1, unitPrice: 1000, commissionRate: 101 }), /Invalid marketplace/);
});
