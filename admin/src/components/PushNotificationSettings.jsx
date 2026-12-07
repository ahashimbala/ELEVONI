import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../api";
import { resolveApiBaseUrl } from "../apiBase";
import "./PushNotificationSettings.css";

const decodeApplicationServerKey = (value) => {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(window.atob(padded), (character) => character.charCodeAt(0));
};

export default function PushNotificationSettings() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [supported, setSupported] = useState(false);
  const token = localStorage.getItem("token") || "";
  const url = resolveApiBaseUrl();

  useEffect(() => {
    let active = true;
    const check = async () => {
      const canPush = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
      if (!active) return;
      setSupported(canPush);
      if (!canPush || !token) return;
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (active) setEnabled(Boolean(subscription));
        if (subscription) await api.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } }).catch(() => {});
      } catch { if (active) setEnabled(false); }
    };
    void check();
    return () => { active = false; };
  }, [token, url]);

  const toggle = async () => {
    if (!supported || busy || !token) return;
    if (Notification.permission === "denied") { toast.info("Notifications are blocked in your browser settings. Allow them for Elevoni, then try again."); return; }
    setBusy(true);
    try {
      if (enabled) {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (subscription) {
          await api.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } });
          await subscription.unsubscribe();
        }
        setEnabled(false);
        toast.success("Admin notifications disabled.");
      } else {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") { toast.info("Notifications were not enabled."); return; }
        const keyResponse = await api.get(`${url}/api/user/push/public-key`, { headers: { token } });
        const publicKey = keyResponse.data?.publicKey;
        if (!publicKey) throw new Error("Push notifications are not configured on Elevoni yet.");
        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeApplicationServerKey(publicKey) });
        const response = await api.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } });
        if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
        setEnabled(true);
        toast.success("Admin notifications enabled.");
      }
    } catch (error) { toast.error(error.response?.data?.message || error.message || "Unable to update notifications."); }
    finally { setBusy(false); }
  };

  return <button className="admin-push-toggle" type="button" onClick={toggle} disabled={!supported || busy} title="Vendor application and listing review alerts">
    {!supported ? "Push unavailable" : busy ? "Please wait…" : enabled ? "Admin alerts on" : "Enable admin alerts"}
  </button>;
}
