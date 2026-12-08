import PushSubscription from "../models/pushSubscriptionModel.js";
import { getVapidPublicKey, getVapidConfigurationStatus } from "../services/webPush.js";
import { notifyUser } from "../services/pushNotifications.js";

const userId = (req) => req.auth?.userId || req.auth?.id;

export async function getPushPublicKey(req, res) {
  const publicKey = getVapidPublicKey();
  if (!publicKey) return res.status(503).json({ success: false, message: "Push notifications are not configured yet." });
  return res.json({ success: true, publicKey });
}

export async function savePushSubscription(req, res) {
  const body = req.body || {};
  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  const p256dh = body.keys?.p256dh;
  const auth = body.keys?.auth;
  let endpointUrl;
  try { endpointUrl = new URL(endpoint); } catch { endpointUrl = null; }
  const host = endpointUrl?.hostname?.toLowerCase() || "";
  const trustedPushHost = host === "fcm.googleapis.com" || host === "push.services.mozilla.com" || host.endsWith(".push.services.mozilla.com") || host === "web.push.apple.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
  if (!endpointUrl || endpointUrl.protocol !== "https:" || endpointUrl.username || endpointUrl.password || (endpointUrl.port && endpointUrl.port !== "443") || !trustedPushHost || endpoint.length > 2048 || typeof p256dh !== "string" || p256dh.length < 40 || p256dh.length > 200 || typeof auth !== "string" || auth.length < 16 || auth.length > 100) {
    return res.status(400).json({ success: false, message: "A valid browser push subscription is required." });
  }
  try {
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { $set: { userId: userId(req), endpoint, keys: { p256dh, auth }, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return res.json({ success: true, message: "Push notifications enabled." });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to save notification settings." });
  }
}

export async function removePushSubscription(req, res) {
  const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint.trim() : "";
  if (!endpoint || endpoint.length > 2048) return res.status(400).json({ success: false, message: "A valid subscription endpoint is required." });
  try {
    await PushSubscription.deleteOne({ endpoint, userId: userId(req) });
    return res.json({ success: true, message: "Push notifications disabled." });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to remove notification settings." });
  }
}


export async function sendPushTestNotification(req, res) {
  const config = getVapidConfigurationStatus();
  if (!config.configured) return res.status(503).json({ success: false, message: `Push configuration issue: ${config.reason}` });
  const result = await notifyUser(userId(req), {
    title: "Elevoni test notification",
    body: "Push delivery test. If you can see this, this browser/device received a notification.",
    url: "/myorders",
    tag: `elevoni-push-test-${Date.now()}`,
  });
  if (result.sent > 0) return res.json({ success: true, message: `Push service accepted ${result.sent} test notification(s).`, result });
  if (result.reason === "no_subscriptions") return res.status(409).json({ success: false, message: "This account has no saved push subscription. Enable notifications again on this browser/device.", result });
  if (result.reason === "delivery_failed") return res.status(502).json({ success: false, message: "Push service rejected the notification. Check the backend logs for the push status code.", result });
  return res.status(503).json({ success: false, message: `Push test could not be sent (${result.reason || "unknown"}).`, result });
}
