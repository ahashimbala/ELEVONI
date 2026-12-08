import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../api";
import { AuthContext } from "../context/auth-context";

const decodeApplicationServerKey = (value) => {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(window.atob(padded), (character) => character.charCodeAt(0));
};

export default function PushNotificationSettings() {
  const { token, isAuthenticated } = useContext(AuthContext);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      const canPush = window.isSecureContext && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
      if (!active) return;
      setSupported(canPush);
      if (!canPush || !isAuthenticated) return;
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (active) setEnabled(Boolean(subscription));
        if (subscription) await api.post("/api/user/push/subscribe", subscription.toJSON()).catch(() => {});
      } catch { if (active) setEnabled(false); }
    };
    void check();
    return () => { active = false; };
  }, [isAuthenticated, token]);

  const toggle = async () => {
    if (!supported || busy || !isAuthenticated) return;
    if (Notification.permission === "denied") {
      toast.info("Notifications are blocked in your browser settings. Allow them for Elevoni, then try again.");
      return;
    }
    setBusy(true);
    try {
      if (enabled) {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (subscription) {
          await api.delete("/api/user/push/subscribe", { data: { endpoint: subscription.endpoint } });
          await subscription.unsubscribe();
        }
        setEnabled(false);
        toast.success("Vendor notifications disabled.");
      } else {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") { toast.info("Notifications were not enabled."); return; }
        const keyResponse = await api.get("/api/user/push/public-key");
        const publicKey = keyResponse.data?.publicKey;
        if (!publicKey) throw new Error("Push notifications are not configured on Elevoni yet.");
        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const applicationServerKey = decodeApplicationServerKey(publicKey);
        let subscription = await registration.pushManager.getSubscription();
        const currentKey = subscription?.options?.applicationServerKey;
        const currentKeyBytes = currentKey ? new Uint8Array(currentKey) : null;
        const keyMatches = currentKeyBytes && currentKeyBytes.length === applicationServerKey.length && currentKeyBytes.every((byte, index) => byte === applicationServerKey[index]);
        if (subscription && !keyMatches) { await subscription.unsubscribe(); subscription = null; }
        if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        const response = await api.post("/api/user/push/subscribe", subscription.toJSON());
        if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
        setEnabled(true);
        toast.success("Vendor notifications enabled.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to update notifications.");
    } finally { setBusy(false); }
  };

  const sendTest = async () => {
    if (!enabled || busyTest) return;
    setBusyTest(true);
    try {
      const response = await api.post("/api/user/push/test");
      toast.success(response.data?.message || "Test notification sent to push service. Check this device.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Push test failed.");
    } finally { setBusyTest(false); }
  };

  if (!isAuthenticated) return null;
  return (
    <section className="vendor-push-settings" aria-label="Vendor notifications">
      <div><strong>Vendor notifications</strong><p>Get alerts about buyer interest, application reviews and listing approval.</p></div>
      <div className="vendor-push-actions">
        <button type="button" onClick={toggle} disabled={!supported || busy}>
          {!supported ? "Not supported" : busy ? "Please wait…" : enabled ? "Turn off notifications" : "Enable notifications"}
        </button>
        {enabled && <button type="button" onClick={sendTest} disabled={busyTest}>{busyTest ? "Sending test…" : "Send test notification"}</button>}
      </div>
    </section>
  );
}
