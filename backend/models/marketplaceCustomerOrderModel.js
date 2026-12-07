import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "vendorProfile", default: null },
  vendorBusinessName: { type: String, default: "", trim: true, maxlength: 120 },
  productName: { type: String, required: true, trim: true, maxlength: 160 },
  unit: { type: String, default: "unit", trim: true, maxlength: 24 },
  unitPrice: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 0.001 },
  lineTotal: { type: Number, required: true, min: 0 },
  image: { type: String, default: "" }
}, { _id: false });

const schema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true, index: true },
  idempotencyKey: { type: String, default: null, maxlength: 128 },
  buyerUserId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
  buyerName: { type: String, required: true, trim: true, maxlength: 160 },
  buyerEmail: { type: String, required: true, trim: true, lowercase: true },
  buyerPhone: { type: String, required: true, trim: true, maxlength: 40 },
  deliveryAddress: { type: String, required: true, trim: true, maxlength: 500 },
  items: { type: [itemSchema], required: true, validate: v => Array.isArray(v) && v.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  amount: { type: Number, required: true, min: 0 },
  commissionRate: { type: Number, default: 5, min: 0, max: 100 },
  commissionAmount: { type: Number, default: 0, min: 0 },
  vendorNetAmount: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: "NGN" },
  status: { type: String, enum: ["pending_availability", "available_for_payment", "unavailable", "payment_pending", "paid", "fulfilling", "delivered", "cancelled"], default: "pending_availability", index: true },
  availabilityDueAt: { type: Date, required: true, index: true },
  availabilityConfirmedAt: { type: Date, default: null },
  adminNote: { type: String, default: "", maxlength: 1000 },
  paymentStatus: { type: String, enum: ["unpaid", "pending", "successful", "failed"], default: "unpaid", index: true },
  paymentReference: { type: String, default: "", index: true },
  paidAt: { type: Date, default: null },
  deliveryStatus: { type: String, enum: ["not_started", "in_progress", "delivered"], default: "not_started" },
  deliveredAt: { type: Date, default: null }
}, { timestamps: true });

schema.index({ buyerUserId: 1, createdAt: -1 });
schema.index({ buyerUserId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });
schema.index({ status: 1, availabilityDueAt: 1 });
export default mongoose.models.MarketplaceCustomerOrder || mongoose.model("MarketplaceCustomerOrder", schema);
