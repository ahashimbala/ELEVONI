import mongoose from "mongoose";
const schema = new mongoose.Schema({
  key: { type: String, default: "default", unique: true },
  commissionRate: { type: Number, default: 5, min: 0, max: 100 },
  quoteValidityHours: { type: Number, default: 48, min: 1, max: 168 }
}, { timestamps: true });
export default mongoose.models.MarketplaceSettings || mongoose.model("MarketplaceSettings", schema);
