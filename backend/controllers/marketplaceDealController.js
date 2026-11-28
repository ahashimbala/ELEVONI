import crypto from "node:crypto";
import mongoose from "mongoose";
import MarketplaceDeal from "../models/marketplaceDealModel.js";
import BuyerRequirementInterest from "../models/buyerRequirementInterestModel.js";
import BuyerRequirement from "../models/buyerRequirementModel.js";
import Product from "../models/Product.js";
import MarketplaceSettings from "../models/marketplaceSettingsModel.js";
import { calculateMarketplaceAmounts } from "../services/marketplacePricing.js";

const adminId = (req) => req.auth?.userId || req.auth?.id || null;
const addBusinessDays = (from, days) => {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) added += 1;
  }
  return date;
};
const getSettings = async () => (await MarketplaceSettings.findOne({ key: "default" }).lean()) || {
  commissionRate: Number(process.env.MARKETPLACE_COMMISSION_RATE ?? 5),
  quoteValidityHours: 48
};

export async function getMarketplaceSettings(req, res, next) {
  try {
    const settings = await getSettings();
    res.json({ success: true, data: { commissionRate: settings.commissionRate, quoteValidityHours: settings.quoteValidityHours } });
  } catch (error) { next(error); }
}
export async function updateMarketplaceSettings(req, res, next) {
  try {
    const commissionRate = Number(req.body?.commissionRate);
    const quoteValidityHours = Number(req.body?.quoteValidityHours);
    if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100 ||
        !Number.isInteger(quoteValidityHours) || quoteValidityHours < 1 || quoteValidityHours > 168) {
      return res.status(400).json({ success: false, message: "Commission must be 0–100% and quotation validity 1–168 hours." });
    }
    const settings = await MarketplaceSettings.findOneAndUpdate(
      { key: "default" },
      { $set: { commissionRate, quoteValidityHours } },
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ success: true, data: settings });
  } catch (error) { next(error); }
}

export async function listMarketplaceDeals(req, res, next) {
  try {
    const data = await MarketplaceDeal.find({})
      .populate("vendorId", "businessName state lga")
      .populate("productId", "name")
      .sort({ createdAt: -1 }).limit(500).lean();
    res.json({ success: true, count: data.length, data });
  } catch (error) { next(error); }
}

export async function createMarketplaceQuote(req, res, next) {
  try {
    const { interestId, unitPrice, deliveryCost = 0, expectedDeliveryAt = null, quoteValidHours } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(interestId) ||
        !Number.isFinite(Number(unitPrice)) || Number(unitPrice) <= 0 ||
        !Number.isFinite(Number(deliveryCost)) || Number(deliveryCost) < 0) {
      return res.status(400).json({ success: false, message: "Provide a valid supplier interest, unit price, delivery cost and quote validity." });
    }
    const interest = await BuyerRequirementInterest.findById(interestId);
    if (!interest || !["submitted", "reviewed", "selected"].includes(interest.status)) return res.status(404).json({ success: false, message: "Supplier interest not found or no longer available." });
    const existingDeal = await MarketplaceDeal.findOne({
      requirementId: interest.requirementId,
      orderStatus: { $nin: ["cancelled", "completed"] },
      $or: [
        { quoteStatus: "accepted" },
        { quoteStatus: "sent", quoteValidUntil: { $gt: new Date() } }
      ]
    });
    if (existingDeal) return res.status(409).json({ success: false, message: "A valid quotation or active order already exists for this buyer request." });
    const expiredQuote = await MarketplaceDeal.findOne({ requirementId: interest.requirementId, quoteStatus: "sent", quoteValidUntil: { $lte: new Date() } });
    if (expiredQuote) {
      expiredQuote.quoteStatus = "expired";
      await expiredQuote.save();
      await BuyerRequirement.findByIdAndUpdate(interest.requirementId, { $set: { status: "open" } });
    }
    const [requirement, product] = await Promise.all([
      BuyerRequirement.findById(interest.requirementId),
      Product.findOne({ _id: interest.productId, vendorId: interest.vendorId, status: "approved" })
    ]);
    if (!requirement || requirement.status !== "open" || !product) return res.status(409).json({ success: false, message: "The buyer request or supplier listing is no longer eligible." });
    const quantity = Number(requirement.quantity);
    if (!requirement.unit) return res.status(400).json({ success: false, message: "A unit of measure is required before a quotation can be issued." });
    if (!Number.isFinite(quantity) || quantity <= 0) return res.status(400).json({ success: false, message: "Buyer request must have a confirmed quantity before a quote can be issued." });
    const settings = await getSettings();
    const validityHours = Number(quoteValidHours ?? settings.quoteValidityHours);
    if (!Number.isInteger(validityHours) || validityHours < 1 || validityHours > 168) return res.status(400).json({ success: false, message: "Quotation validity must be 1–168 hours." });
    const rate = Number(settings.commissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return res.status(500).json({ success: false, message: "Marketplace commission configuration is invalid." });
    const { productSubtotal, commissionAmount, totalAmount, vendorNetAmount } = calculateMarketplaceAmounts({
      quantity, unitPrice, deliveryCost, commissionRate: rate
    });
    const deal = await MarketplaceDeal.create({
      reference: `ELV-${crypto.randomBytes(16).toString("hex").toUpperCase()}`,
      requirementId: requirement._id, vendorId: interest.vendorId, productId: product._id,
      buyerUserId: requirement.buyerUserId, buyerName: requirement.buyerName, buyerContact: requirement.buyerContact,
      buyerBusinessName: requirement.buyerBusinessName, productName: product.name,
      quantity, unit: requirement.unit, unitPrice: Number(unitPrice), productSubtotal,
      deliveryCost: Number(deliveryCost), totalAmount, commissionRate: rate, commissionAmount, vendorNetAmount,
      quoteValidUntil: new Date(Date.now() + validityHours * 60 * 60 * 1000),
      expectedDeliveryAt: expectedDeliveryAt ? new Date(expectedDeliveryAt) : null,
      activity: [{ action: "quote_created", note: "Quotation created by Elevoni admin", by: adminId(req) }]
    });
    interest.status = "selected";
    await interest.save();
    requirement.status = "matched";
    await requirement.save();
    res.status(201).json({ success: true, message: "Quotation created. Buyer must approve it before payment is requested.", data: deal });
  } catch (error) { next(error); }
}

export async function updateMarketplaceDeal(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid marketplace order." });
    const deal = await MarketplaceDeal.findById(req.params.id);
    if (!deal) return res.status(404).json({ success: false, message: "Marketplace order not found." });
    const { action, note = "", reference = "", evidenceUrl = "" } = req.body || {};
    const actor = adminId(req);
    const addActivity = (name, detail = "") => deal.activity.push({ action: name, note: String(detail || "").slice(0, 500), by: actor });
    if (action === "record_quote_acceptance") {
      if (deal.quoteStatus !== "sent" || deal.quoteValidUntil < new Date()) return res.status(409).json({ success: false, message: "This quotation is no longer valid." });
      deal.quoteStatus = "accepted"; addActivity(action, note || "Buyer acceptance recorded by admin.");
    } else if (action === "verify_transfer") {
      if (deal.quoteStatus !== "accepted" || !["unpaid", "evidence_submitted"].includes(deal.paymentStatus)) return res.status(409).json({ success: false, message: "Only an accepted quotation awaiting payment can be verified." });
      const bankReference = String(reference || "").trim();
      if (!bankReference) return res.status(400).json({ success: false, message: "Enter the bank transaction reference or statement identifier." });
      deal.paymentStatus = "verified"; deal.paymentReference = bankReference.slice(0, 120); deal.paymentVerifiedAt = new Date(); deal.paymentVerifiedBy = actor; deal.paymentAdminNote = String(note).slice(0,500); deal.orderStatus = "paid"; addActivity(action, note || "Bank credit checked and verified by admin.");
    } else if (action === "reject_transfer") {
      if (!["unpaid", "evidence_submitted"].includes(deal.paymentStatus)) return res.status(409).json({ success: false, message: "Payment is not awaiting review." });
      deal.paymentStatus = "rejected"; deal.paymentAdminNote = String(note).slice(0,500); addActivity(action, note);
    } else if (action === "submit_delivery") {
      if (!["paid", "supplier_fulfilling"].includes(deal.orderStatus)) return res.status(409).json({ success: false, message: "Delivery evidence can only be submitted for a paid order." });
      const deliveryEvidence = String(evidenceUrl || "").trim();
      if (!deliveryEvidence) return res.status(400).json({ success: false, message: "Delivery evidence is required." });
      deal.deliveryEvidence = deliveryEvidence.slice(0,1000); deal.deliverySubmittedAt = new Date(); deal.deliveryConfirmationStatus = "awaiting_buyer"; deal.orderStatus = "delivery_submitted"; deal.payoutStatus = "under_manual_review"; addActivity(action, note || "Delivery evidence submitted.");
    } else if (action === "confirm_delivery") {
      if (deal.orderStatus !== "delivery_submitted" || deal.disputeStatus === "open" || !["confirmed", "manual_review"].includes(deal.deliveryConfirmationStatus)) return res.status(409).json({ success: false, message: "Delivery must be confirmed by the buyer or moved to manual review after follow-ups." });
      deal.orderStatus = "delivered"; deal.deliveryConfirmationStatus = "confirmed"; deal.deliveryConfirmedAt = new Date(); deal.deliveryConfirmedBy = actor; deal.payoutStatus = "under_manual_review"; deal.payoutTargetAt = addBusinessDays(deal.deliveryConfirmedAt, 3); addActivity(action, note || "Delivery verified by Elevoni after buyer confirmation.");
    } else if (action === "record_buyer_confirmation") {
      if (deal.orderStatus !== "delivery_submitted" || deal.disputeStatus === "open") return res.status(409).json({ success: false, message: "No delivery is awaiting buyer confirmation." });
      deal.deliveryConfirmationStatus = "confirmed"; addActivity(action, note || "Buyer confirmed delivery through Elevoni.");
    } else if (action === "record_buyer_followup") {
      if (deal.orderStatus !== "delivery_submitted") return res.status(409).json({ success: false, message: "No delivery is awaiting buyer confirmation." });
      deal.deliveryFollowUpCount += 1; deal.lastDeliveryFollowUpAt = new Date(); deal.deliveryConfirmationStatus = "reminders_sent"; addActivity(action, note || "Elevoni recorded a buyer follow-up reminder.");
    } else if (action === "move_to_manual_review") {
      if (deal.orderStatus !== "delivery_submitted" || deal.deliveryFollowUpCount < 2) return res.status(409).json({ success: false, message: "Record at least two buyer follow-up reminders before manual review." });
      deal.deliveryConfirmationStatus = "manual_review"; addActivity(action, note || "No buyer response; moved to manual review. No automatic delivery confirmation.");
    } else if (action === "open_dispute") {
      if (["completed", "cancelled"].includes(deal.orderStatus)) return res.status(409).json({ success: false, message: "This order can no longer be disputed." });
      deal.disputeStatus = "open"; deal.disputeNote = String(note).slice(0,1000); deal.orderStatus = "disputed"; deal.payoutStatus = "on_hold"; addActivity(action, note);
    } else if (action === "resolve_dispute") {
      if (deal.disputeStatus !== "open") return res.status(409).json({ success: false, message: "No open dispute exists." });
      if (!String(note || "").trim()) return res.status(400).json({ success: false, message: "A resolution note is required." });
      deal.disputeStatus = "resolved"; deal.disputeNote = String(note).slice(0,1000); deal.orderStatus = deal.deliveryConfirmedAt ? "delivered" : "delivery_submitted"; deal.payoutStatus = deal.deliveryConfirmedAt ? "under_manual_review" : "pending_delivery"; addActivity(action, note);
    } else if (action === "record_vendor_payout") {
      if (deal.orderStatus !== "delivered" || deal.paymentStatus !== "verified" || deal.disputeStatus === "open" || !deal.deliveryConfirmedAt || deal.payoutStatus !== "under_manual_review") return res.status(409).json({ success: false, message: "Payout is blocked until payment and delivery are verified and all disputes are resolved." });
      const payoutReference = String(reference || "").trim();
      if (!payoutReference) return res.status(400).json({ success: false, message: "Enter the vendor bank transfer reference." });
      deal.payoutStatus = "paid"; deal.payoutReference = payoutReference.slice(0,120); deal.payoutPaidAt = new Date(); deal.payoutRecordedBy = actor; deal.orderStatus = "completed"; addActivity(action, `Vendor payout ₦${deal.vendorNetAmount.toLocaleString("en-NG")} (product subtotal less commission plus separately quoted delivery cost). ${note}`);
    } else {
      return res.status(400).json({ success: false, message: "Unsupported marketplace order action." });
    }
    await deal.save();
    res.json({ success: true, message: "Marketplace order updated.", data: deal });
  } catch (error) { next(error); }
}


export async function getBuyerMarketplaceQuote(req, res, next) {
  try {
    const deal = await MarketplaceDeal.findOne({ reference: req.params.reference }).select("reference productName quantity unit unitPrice productSubtotal deliveryCost totalAmount commissionRate quoteValidUntil quoteStatus orderStatus paymentStatus paymentReference");
    if (!deal) return res.status(404).json({ success: false, message: "Quotation not found." });
    return res.json({
      success: true,
      data: {
        ...deal.toObject(),
        bankDetails: {
          bankName: process.env.MARKETPLACE_BANK_NAME || "",
          accountName: process.env.MARKETPLACE_ACCOUNT_NAME || "",
          accountNumber: process.env.MARKETPLACE_ACCOUNT_NUMBER || ""
        }
      }
    });
  } catch (error) { next(error); }
}

export async function acceptBuyerMarketplaceQuote(req, res, next) {
  try {
    const deal = await MarketplaceDeal.findOne({ reference: req.params.reference });
    if (!deal) return res.status(404).json({ success: false, message: "Quotation not found." });
    if (deal.quoteStatus !== "sent" || deal.quoteValidUntil < new Date()) return res.status(409).json({ success: false, message: "This quotation has expired or is no longer available." });
    deal.quoteStatus = "accepted";
    deal.activity.push({ action: "buyer_accepted_quote", note: "Buyer accepted the quotation through the secure quote link." });
    await deal.save();
    return res.json({ success: true, message: "Quotation accepted. Transfer the full amount using the bank details shown.", data: { reference: deal.reference, totalAmount: deal.totalAmount, paymentStatus: deal.paymentStatus } });
  } catch (error) { next(error); }
}

export async function submitBuyerTransferEvidence(req, res, next) {
  try {
    const deal = await MarketplaceDeal.findOne({ reference: req.params.reference });
    if (!deal) return res.status(404).json({ success: false, message: "Quotation not found." });
    if (deal.quoteStatus !== "accepted" || !["unpaid", "rejected"].includes(deal.paymentStatus)) return res.status(409).json({ success: false, message: "This quotation is not awaiting a transfer." });
    const transferReference = String(req.body?.transferReference || "").trim();
    if (transferReference.length < 4 || transferReference.length > 120) return res.status(400).json({ success: false, message: "Enter a valid transfer narration or bank transaction reference." });
    deal.paymentStatus = "evidence_submitted";
    deal.paymentReference = transferReference;
    deal.activity.push({ action: "buyer_submitted_transfer_reference", note: "Buyer submitted transfer details; bank credit still requires admin verification." });
    await deal.save();
    return res.json({ success: true, message: "Transfer details received. Your order will only be marked paid after Elevoni confirms the credit in its bank account." });
  } catch (error) { next(error); }
}


export async function listVendorMarketplaceDeals(req, res, next) {
  try {
    const vendorId = req.vendor?.profileId;
    if (!vendorId) return res.status(403).json({ success: false, message: "Approved vendor access is required." });
    const records = await MarketplaceDeal.find({ vendorId, paymentStatus: "verified", orderStatus: { $in: ["paid", "supplier_fulfilling", "delivery_submitted"] } })
      .select("reference requirementId productName quantity unit unitPrice productSubtotal deliveryCost expectedDeliveryAt orderStatus deliveryEvidence deliverySubmittedAt")
      .populate("requirementId", "state lga deliveryArea neededBy")
      .sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, count: records.length, data: records });
  } catch (error) { next(error); }
}

export async function submitVendorMarketplaceDelivery(req, res, next) {
  try {
    const vendorId = req.vendor?.profileId;
    const { id } = req.params;
    const evidence = String(req.body?.evidence || "").trim();
    if (!vendorId || !mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: "Invalid marketplace order." });
    if (evidence.length < 4 || evidence.length > 1000) return res.status(400).json({ success: false, message: "Provide a valid delivery evidence reference or URL." });
    const deal = await MarketplaceDeal.findOne({ _id: id, vendorId, paymentStatus: "verified", orderStatus: { $in: ["paid", "supplier_fulfilling"] } });
    if (!deal) return res.status(404).json({ success: false, message: "This paid fulfilment request was not found." });
    deal.deliveryEvidence = evidence;
    deal.deliverySubmittedAt = new Date();
    deal.orderStatus = "delivery_submitted";
    deal.payoutStatus = "under_manual_review";
    deal.activity.push({ action: "vendor_submitted_delivery_evidence", note: "Supplier submitted delivery evidence; Elevoni must verify delivery.", by: req.auth?.userId || req.auth?.id });
    await deal.save();
    return res.json({ success: true, message: "Delivery evidence sent to Elevoni. Only Elevoni can confirm delivery and authorize payout." });
  } catch (error) { next(error); }
}


export async function rejectBuyerMarketplaceQuote(req, res, next) {
  try {
    const deal = await MarketplaceDeal.findOne({ reference: req.params.reference });
    if (!deal) return res.status(404).json({ success: false, message: "Quotation not found." });
    if (deal.quoteStatus !== "sent" || deal.paymentStatus !== "unpaid") return res.status(409).json({ success: false, message: "This quotation can no longer be declined." });
    deal.quoteStatus = "rejected";
    deal.activity.push({ action: "buyer_rejected_quote", note: "Buyer declined the quotation through the secure quote link." });
    await deal.save();
    await Promise.all([
      BuyerRequirement.findByIdAndUpdate(deal.requirementId, { $set: { status: "open" } }),
      BuyerRequirementInterest.findOneAndUpdate({ requirementId: deal.requirementId, vendorId: deal.vendorId }, { $set: { status: "not_selected" } })
    ]);
    return res.json({ success: true, message: "Quotation declined. Elevoni can review other supplier options." });
  } catch (error) { next(error); }
}
