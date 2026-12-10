import crypto from "node:crypto";
import mongoose from "mongoose";
import MarketplaceCustomerOrder from "../models/marketplaceCustomerOrderModel.js";
import Product from "../models/Product.js";
import User from "../models/userModel.js";
import vendorSaleModel from "../models/vendorSaleModel.js";
import { notifyCustomer, notifyAdmins } from "../services/pushNotifications.js";

const userId = req => req.auth?.userId || req.auth?.id;
const dueInTwoDays = () => new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

export async function createMarketplaceCustomerOrder(req, res, next) {
  try {
    const buyerId = userId(req);
    if (!buyerId) return res.status(401).json({ success: false, message: "Sign in to place an order." });
    const { items, buyerName, buyerEmail, buyerPhone, deliveryAddress } = req.body || {};
    const idempotencyKey = String(req.get?.("Idempotency-Key") || req.headers?.["idempotency-key"] || "").trim().slice(0,128);
    if (idempotencyKey) { const existing = await MarketplaceCustomerOrder.findOne({ buyerUserId: buyerId, idempotencyKey }); if (existing) return res.status(200).json({ success: true, idempotent: true, data: existing }); }
    if (!Array.isArray(items) || !items.length || items.length > 30) return res.status(400).json({ success: false, message: "Add between 1 and 30 products to your order." });
    if (![buyerName, buyerEmail, buyerPhone, deliveryAddress].every(v => typeof v === "string" && v.trim())) return res.status(400).json({ success: false, message: "Enter your name, email, phone number and delivery address." });
    const user = await User.findById(buyerId).select("name email");
    if (!user) return res.status(401).json({ success: false, message: "Customer account could not be verified." });
    const productIds = items.map(item => item?.productId);
    if (productIds.some(id => !mongoose.Types.ObjectId.isValid(id))) return res.status(400).json({ success: false, message: "One or more product IDs are invalid." });
    const products = await Product.find({ _id: { $in: productIds }, status: "approved", isAvailable: true }).populate("vendorId", "businessName status");
    const byId = new Map(products.map(product => [String(product._id), product]));
    const snapshots = [];
    let subtotal = 0;
    for (const item of items) {
      const product = byId.get(String(item.productId));
      const quantity = Number(item.quantity);
      if (!product || (product.vendorId && product.vendorId.status !== "approved")) return res.status(409).json({ success: false, message: "A product in your cart is no longer available. Refresh your cart and try again." });
      if (!Number.isFinite(quantity) || quantity < 0.001 || quantity > 10000 || Math.round(quantity * 1000) / 1000 !== quantity) return res.status(400).json({ success: false, message: "Product quantities must be between 0.001 and 10,000, with up to 3 decimal places." });
      if (Number(product.price) <= 0) return res.status(409).json({ success: false, message: `${product.name} does not have a valid price yet.` });
      if (Number(product.stockQuantity) > 0 && quantity > Number(product.stockQuantity)) return res.status(409).json({ success: false, message: `${product.name} has less stock recorded than requested. We will confirm actual availability before payment.` });
      const unitPrice = Number(product.price);
      const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
      subtotal += lineTotal;
      snapshots.push({ productId: product._id, vendorId: product.vendorId?._id || null, vendorBusinessName: product.vendorId?.businessName || "", productName: product.name, unit: product.unitOfMeasure || "unit", unitPrice, quantity, lineTotal, image: product.media?.find(m => m.type === "image")?.url || product.images?.[0] || "" });
    }
    subtotal = Math.round(subtotal * 100) / 100;
    // New customer checkout orders use the explicitly accepted vendor agreement rate.
    const commissionRate = 5;
    const commissionAmount = Math.round(subtotal * commissionRate) / 100;
    const vendorNetAmount = Math.round((subtotal - commissionAmount) * 100) / 100;
    const order = await MarketplaceCustomerOrder.create({
      reference: `ELV-MKT-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
      buyerUserId: buyerId, buyerName: buyerName.trim().slice(0,160), buyerEmail: buyerEmail.trim().toLowerCase().slice(0,160), buyerPhone: buyerPhone.trim().slice(0,40), deliveryAddress: deliveryAddress.trim().slice(0,500),
      items: snapshots, subtotal, deliveryFee: 0, amount: subtotal, commissionRate, commissionAmount, vendorNetAmount, idempotencyKey: idempotencyKey || null, status: "pending_availability", availabilityDueAt: dueInTwoDays()
    });
    // Notify admin subscribers after the order is persisted. Delivery is best-effort and must not fail checkout.
    await notifyAdmins({
      title: "New marketplace order",
      body: `${order.reference}: ${order.buyerName} placed an order for ${order.items.length} product(s).`,
      url: "/orders",
      tag: `marketplace-new-order-${order._id}`,
    });
    await notifyCustomer(order.buyerUserId, { title: "Marketplace order received", body: `Order ${order.reference} was received and is awaiting availability confirmation.`, url: "/myorders", tag: `marketplace-order-created-${order._id}` });
    return res.status(201).json({ success: true, message: "Order received. Elevoni will confirm availability within 2 days before payment.", data: order });
  } catch (error) { return next(error); }
}

export async function listMyMarketplaceOrders(req, res, next) {
  try {
    const data = await MarketplaceCustomerOrder.find({ buyerUserId: userId(req) }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, data });
  } catch (error) { return next(error); }
}

export async function cancelMyMarketplaceOrder(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid marketplace order ID." });
  try {
    const order = await MarketplaceCustomerOrder.findOne({ _id: req.params.id, buyerUserId: userId(req) });
    if (!order) return res.status(404).json({ success: false, message: "Marketplace order not found." });
    if (!["pending_availability", "available_for_payment"].includes(order.status) || order.paymentStatus !== "unpaid") return res.status(409).json({ success: false, message: "This order can no longer be cancelled here. Contact Elevoni if you need help." });
    order.status = "cancelled"; order.adminNote = "Cancelled by customer before payment."; await order.save();
    return res.json({ success: true, data: order });
  } catch (error) { return next(error); }
}

export async function listMarketplaceCustomerOrdersAdmin(req, res, next) {
  try {
    const data = await MarketplaceCustomerOrder.find({}).sort({ createdAt: -1 }).limit(500).lean();
    return res.json({ success: true, data });
  } catch (error) { return next(error); }
}

export async function updateMarketplaceCustomerOrderAdmin(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid marketplace order ID." });
  try {
    const { action, deliveryFee = 0, note = "" } = req.body || {};
    const order = await MarketplaceCustomerOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: "Marketplace order not found." });
    if (action === "confirm_availability") {
      const fee = Number(deliveryFee);
      if (!Number.isFinite(fee) || fee < 0 || fee > 100000000) return res.status(400).json({ success: false, message: "Enter a valid delivery fee." });
      if (!["pending_availability", "available_for_payment"].includes(order.status)) return res.status(409).json({ success: false, message: "This order is not awaiting availability confirmation." });
      order.deliveryFee = Math.round(fee * 100) / 100;
      order.amount = Math.round((order.subtotal + order.deliveryFee) * 100) / 100;
      order.vendorNetAmount = Math.round((order.subtotal - order.commissionAmount + order.deliveryFee) * 100) / 100;
      order.status = "available_for_payment";
      order.availabilityConfirmedAt = new Date();
      order.adminNote = String(note).slice(0,1000);
    } else if (action === "mark_unavailable") {
      if (!["pending_availability", "available_for_payment"].includes(order.status) || order.paymentStatus !== "unpaid") return res.status(409).json({ success: false, message: "Only an unpaid order awaiting availability can be marked unavailable." });
      order.status = "unavailable";
      order.adminNote = String(note || "One or more items are unavailable.").slice(0,1000);
    } else if (action === "mark_delivered") {
      if (order.status === "delivered") return res.json({ success: true, idempotent: true, data: order });
      if (order.paymentStatus !== "successful") return res.status(409).json({ success: false, message: "Only a paid order can be marked delivered." });
      order.status = "delivered"; order.deliveryStatus = "delivered"; order.deliveredAt = new Date();
      const vendorItems = order.items.filter(item => item.vendorId && Number(item.unitPrice) > 0 && Number(item.quantity) > 0);
      for (const item of vendorItems) {
        const submissionReference = `marketplace:${order.reference}:${String(item.productId)}`;
        try {
          await vendorSaleModel.create({ vendorId: item.vendorId, submissionReference, productId: item.productId, productName: item.productName, unit: item.unit, quantity: item.quantity, unitPrice: item.unitPrice, totalAmount: item.lineTotal, currency: "NGN", saleDate: order.deliveredAt, salesChannel: "other", paymentStatus: "paid", amountReceived: item.lineTotal, fulfilmentStatus: "fulfilled", buyerIdentityStatus: "identified", buyerName: order.buyerName, buyerContact: order.buyerPhone, recordSource: "platform_order", verificationStatus: "verified", notes: `Platform-verified order ${order.reference}` });
        } catch (saleError) {
          if (saleError?.code !== 11000) throw saleError;
        }
      }
    } else {
      return res.status(400).json({ success: false, message: "Unsupported order action." });
    }
    await order.save();
    const notificationByAction = {
      confirm_availability: { title: "Marketplace order ready", body: "Elevoni confirmed availability. Your order is ready for payment." },
      mark_unavailable: { title: "Marketplace order update", body: "An item in your marketplace order is unavailable. Please contact Elevoni for next steps." },
      mark_delivered: { title: "Marketplace order delivered", body: "Your marketplace order has been marked as delivered." },
    };
    const notification = notificationByAction[action];
    if (notification) await notifyCustomer(order.buyerUserId, { ...notification, url: "/myorders", tag: `marketplace-${order._id}-${order.status}` }).catch(() => {});
    return res.json({ success: true, data: order });
  } catch (error) { return next(error); }
}

