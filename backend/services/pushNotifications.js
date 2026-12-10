import PushSubscription from "../models/pushSubscriptionModel.js";
import userModel from "../models/userModel.js";
import { sendWebPush, getVapidConfigurationStatus } from "./webPush.js";

const sendToUser = async (userId, notification) => {
  const config = getVapidConfigurationStatus();
  if (!userId) return { sent: 0, attempted: 0, failed: 0, reason: "missing_user" };
  if (!config.configured) {
    console.warn("[push] Notification skipped: VAPID is not configured", { reason: config.reason });
    return { sent: 0, attempted: 0, failed: 0, reason: config.reason || "not_configured" };
  }
  const subscriptions = await PushSubscription.find({ userId }).lean();
  if (!subscriptions.length) {
    console.warn("[push] Notification not delivered: recipient has no saved device subscriptions");
    return { sent: 0, attempted: 0, failed: 0, reason: "no_subscriptions" };
  }

  let sent = 0;
  let failed = 0;
  const errors = [];
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await sendWebPush(subscription, {
        title: String(notification.title || "Elevoni update").slice(0, 80),
        body: String(notification.body || "You have an update from Elevoni.").slice(0, 180),
        url: typeof notification.url === "string" && notification.url.startsWith("/") ? notification.url : "/myorders",
        tag: String(notification.tag || "elevoni-update").slice(0, 100),
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      const statusCode = Number(error?.statusCode) || 0;
      const endpointHost = String(error?.endpointHost || "unknown").slice(0, 160);
      const responseBody = String(error?.responseBody || "").slice(0, 1200);
      errors.push({ statusCode, endpointHost, responseBody, message: String(error?.message || "Push delivery failed").slice(0, 180) });
      console.error("[push] Delivery failed", { statusCode, endpointHost, responseBody, message: String(error?.message || "Push delivery failed").slice(0, 180) });
      if ([404, 410].includes(statusCode)) await PushSubscription.deleteOne({ _id: subscription._id }).catch(() => {});
    }
  }));
  const result = { sent, attempted: subscriptions.length, failed, reason: failed ? "delivery_failed" : "accepted_by_push_service", errors };
  if (failed) console.warn("[push] Notification delivery had failures", { attempted: result.attempted, sent, failed });
  return result;
};

export async function notifyUser(userId, notification) {
  try { return await sendToUser(userId, notification); }
  catch (error) {
    console.error("[push] Notification operation failed", String(error?.message || error).slice(0, 180));
    return { sent: 0, attempted: 0, failed: 0, reason: "server_error" };
  }
}

export async function notifyAdmins(notification) {
  try {
    const admins = await userModel.find({ role: "admin" }).select("_id").lean();
    if (!admins.length) return { sent: 0, attempted: 0, failed: 0, reason: "no_admin_accounts" };
    const results = await Promise.all(admins.map((admin) => sendToUser(admin._id, notification).catch((error) => {
      console.error("[push] Admin notification failed", String(error?.message || error).slice(0, 180));
      return { sent: 0, attempted: 0, failed: 0, reason: "server_error" };
    })));
    return {
      sent: results.reduce((total, result) => total + result.sent, 0),
      attempted: results.reduce((total, result) => total + result.attempted, 0),
      failed: results.reduce((total, result) => total + result.failed, 0),
      reason: results.every((result) => result.reason === "no_subscriptions") ? "no_admin_subscriptions" : "admin_notifications_processed",
    };
  } catch (error) {
    console.error("[push] Admin notification operation failed", String(error?.message || error).slice(0, 180));
    return { sent: 0, attempted: 0, failed: 0, reason: "server_error" };
  }
}

export const notifyCustomer = notifyUser;
