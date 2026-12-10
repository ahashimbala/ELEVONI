import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import MarketplaceCustomerOrder from "../models/marketplaceCustomerOrderModel.js";
import userModel from "../models/userModel.js";
import Product from "../models/Product.js";
import { paystack } from "./paymentController.js";
import { notifyCustomer, notifyAdmins } from "../services/pushNotifications.js";
const userId = req => req.auth?.userId || req.auth?.id;

export async function initializeMarketplacePayment(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid marketplace order ID." });
  try {
    const order = await MarketplaceCustomerOrder.findOne({ _id: req.params.id, buyerUserId: userId(req) });
    if (!order) return res.status(404).json({ success: false, message: "Marketplace order not found." });
    if (order.status !== "available_for_payment" && order.status !== "payment_pending") return res.status(409).json({ success: false, message: "Elevoni must confirm availability before payment is enabled." });
    const currentProducts = await Product.find({ _id: { $in: order.items.map(item => item.productId) }, status: "approved", isAvailable: true }).populate("vendorId", "status");
    const currentById = new Map(currentProducts.map(product => [String(product._id), product]));
    for (const item of order.items) {
      const current = currentById.get(String(item.productId));
      if (!current || (current.vendorId && current.vendorId.status !== "approved") || (Number(current?.stockQuantity) > 0 && Number(current.stockQuantity) < Number(item.quantity))) return res.status(409).json({ success: false, message: "A product's availability changed after confirmation. Please contact Elevoni before paying." });
    }
    if (order.paymentStatus === "successful") return res.status(409).json({ success: false, message: "This order has already been paid." });
    const user = await userModel.findById(userId(req)).select("email");
    if (!user?.email) return res.status(400).json({ success: false, message: "A valid customer email is required for Paystack." });
    if (order.paymentStatus === "pending" && order.paymentReference) return res.json({ success: true, reference: order.paymentReference, email: order.buyerEmail || user.email, amount: order.amount, currency: "NGN", orderId: order._id });
    const reference = "ELVMKT" + randomUUID().replaceAll("-", "");
    const initialized = await paystack.transaction.initialize({ email: order.buyerEmail || user.email, amount: Math.round(order.amount * 100), currency: "NGN", reference, metadata: { marketplaceOrderId: String(order._id), userId: String(userId(req)), orderReference: order.reference } });
    if (!initialized?.data?.authorization_url || initialized.data.reference !== reference) return res.status(502).json({ success: false, message: "Paystack did not return a valid payment session." });
    order.paymentReference = reference; order.paymentStatus = "pending"; order.status = "payment_pending"; await order.save();
    return res.status(201).json({ success: true, authorization_url: initialized.data.authorization_url, reference, email: order.buyerEmail || user.email, amount: order.amount, currency: "NGN", orderId: order._id });
  } catch (error) { return next(error); }
}

export async function verifyMarketplacePayment(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid marketplace order ID." });
  try {
    const { reference } = req.body || {};
    if (!reference) return res.status(400).json({ success: false, message: "Payment reference is required." });
    const order = await MarketplaceCustomerOrder.findOne({ _id: req.params.id, buyerUserId: userId(req) });
    if (!order) return res.status(404).json({ success: false, message: "Marketplace order not found." });
    if (order.paymentStatus === "successful") return res.json({ success: true, idempotent: true, data: order });
    if (order.status !== "payment_pending" || order.paymentReference !== reference || order.paymentStatus !== "pending") return res.status(409).json({ success: false, message: "This order is not awaiting this payment." });
    const verified = await paystack.transaction.verify({ reference });
    const data = verified?.data;
    if (!data || data.reference !== reference) return res.status(400).json({ success: false, message: "Paystack reference did not match." });
    if (data.status === "failed") { order.paymentStatus = "failed"; order.status = "available_for_payment"; await order.save(); return res.status(402).json({ success: false, message: "Payment was not successful. You can try again." }); }
    if (data.status !== "success") return res.status(409).json({ success: false, message: "Payment has not been completed successfully." });
    if (String(data.currency || "").toUpperCase() !== "NGN" || Number(data.amount) !== Math.round(order.amount * 100)) return res.status(400).json({ success: false, message: "Verified payment amount or currency does not match this order." });
    order.paymentStatus = "successful"; order.status = "paid"; order.paidAt = new Date(); await order.save();
    await notifyCustomer(order.buyerUserId, {
      title: "Marketplace payment confirmed",
      body: "Your Elevoni marketplace payment was verified successfully.",
      url: "/myorders",
      tag: `marketplace-payment-${order._id}`,
    }).catch(() => {});
    await notifyAdmins({ title: "Marketplace payment confirmed", body: `Order ${order.reference} has been paid and is awaiting fulfilment.`, url: "/orders", tag: `marketplace-order-paid-${order._id}` });
    return res.json({ success: true, message: "Marketplace payment verified.", data: order });
  } catch (error) { return next(error); }
}
