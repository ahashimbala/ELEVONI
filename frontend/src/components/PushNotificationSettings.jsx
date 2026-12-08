import { useContext, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const decodeApplicationServerKey = (value) => {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(window.atob(padded), (character) => character.charCodeAt(0));
};

const PushNotificationSettings = () => {
  const { url, token } = useContext(StoreContext);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      const isSupported = window.isSecureContext && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
      if (!active) return;
      setSupported(isSupported);
      if (!isSupported) return;
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (active) setEnabled(Boolean(subscription));
        if (subscription && token) {
          await axios.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } }).catch(() => {});
        }
      } catch { if (active) setEnabled(false); }
    };
    void check();
    return () => { active = false; };
  }, [token, url]);

  const enable = async () => {
    if (!supported || busy) return;
    if (Notification.permission === "denied") {
      toast.info("Notifications are blocked in your browser settings. Allow them for Elevoni, then try again.");
      return;
    }
    setBusy(true);
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        toast.info("Notifications were not enabled.");
        return;
      }
      const keyResponse = await axios.get(`${url}/api/user/push/public-key`, { headers: { token } });
      const publicKey = keyResponse.data?.publicKey;
      if (!publicKey) throw new Error("Push notifications are not configured on Elevoni yet.");
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const applicationServerKey = decodeApplicationServerKey(publicKey);
      let subscription = await registration.pushManager.getSubscription();
      const currentKey = subscription?.options?.applicationServerKey;
      const currentKeyBytes = currentKey ? new Uint8Array(currentKey) : null;
      const keyMatches = currentKeyBytes && currentKeyBytes.length === applicationServerKey.length && currentKeyBytes.every((byte, index) => byte === applicationServerKey[index]);
      if (subscription && !keyMatches) {
        await subscription.unsubscribe();
        subscription = null;
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      }
      const response = await axios.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } });
      if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
      setEnabled(true);
      toast.success("Order notifications enabled.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to enable notifications.");
    } finally { setBusy(false); }
  };

  const sendTest = async () => {
    if (!enabled || busyTest) return;
    setBusyTest(true);
    try {
      const response = await axios.post(`${url}/api/user/push/test`, {}, { headers: { token } });
      toast.success(response.data?.message || "Test notification sent to push service. Check this device.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Push test failed.");
    } finally { setBusyTest(false); }
  };

  const disable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription) {
        await axios.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      setEnabled(false);
      toast.success("Order notifications disabled.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to disable notifications.");
    } finally { setBusy(false); }
  };

  if (!token) return null;

  return (
    <section className="push-notification-settings" aria-labelledby="push-notifications-title">
      <div>
        <h3 id="push-notifications-title">Order notifications</h3>
        <p>Get a notification when Elevoni confirms availability, verifies payment, or updates delivery status.</p>
      </div>
      <div className="push-notification-actions">
        <button type="button" onClick={enabled ? disable : enable} disabled={!supported || busy}>
          {!supported ? "Not supported in this browser" : busy ? "Please wait…" : enabled ? "Turn off notifications" : "Enable notifications"}
        </button>
        {enabled && <button type="button" onClick={sendTest} disabled={busyTest}>{busyTest ? "Sending test…" : "Send test notification"}</button>}
      </div>
    </section>
  );
};

export default PushNotificationSettings;
