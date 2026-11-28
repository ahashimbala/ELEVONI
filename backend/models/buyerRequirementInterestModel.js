import mongoose from "mongoose";

const schema = new mongoose.Schema({
  requirementId: { type: mongoose.Schema.Types.ObjectId, ref: "BuyerRequirement", required: true, index: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "vendorProfile", required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  status: { type: String, enum: ["submitted", "reviewed", "selected", "not_selected", "withdrawn"], default: "submitted", index: true },
  vendorNote: { type: String, trim: true, maxlength: 500, default: "" },
  adminNote: { type: String, trim: true, maxlength: 500, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  reviewedAt: { type: Date, default: null }
}, { timestamps: true });
schema.index({ requirementId: 1, vendorId: 1 }, { unique: true });
export default mongoose.models.BuyerRequirementInterest || mongoose.model("BuyerRequirementInterest", schema);
