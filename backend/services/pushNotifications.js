import PushSubscription from "../models/pushSubscriptionModel.js";
import userModel from "../models/userModel.js";
import { sendWebPush } from "./webPush.js";

const sendToUser = async (userId, notification) => {
  if (!userId || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_SUBJECT) return { sent: 0 };
  const subscriptions = await PushSubscription.find({ userId }).lean();
  let sent = 0;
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
      if ([404, 410].includes(error.statusCode)) await PushSubscription.deleteOne({ _id: subscription._id }).catch(() => {});
      // Push delivery is best-effort and must never fail an order or review operation.
    }
  }));
  return { sent };
};

export async function notifyUser(userId, notification) {
  try { return await sendToUser(userId, notification); } catch { return { sent: 0 }; }
}

export async function notifyAdmins(notification) {
  try {
    const admins = await userModel.find({ role: "admin" }).select("_id").lean();
    const results = await Promise.all(admins.map((admin) => sendToUser(admin._id, notification).catch(() => ({ sent: 0 }))));
    return { sent: results.reduce((total, result) => total + result.sent, 0) };
  } catch { return { sent: 0 }; }
}

// Kept as an alias so existing customer order/payment notification call sites remain unchanged.
export const notifyCustomer = notifyUser;
