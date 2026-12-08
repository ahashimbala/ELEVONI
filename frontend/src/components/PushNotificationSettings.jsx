import { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const decodeApplicationServerKey = (value) => {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(window.atob(padded), (character) => character.charCodeAt(0));
};

const getPushRegistration = async () => {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing || !existing.active) await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const readyRegistration = await navigator.serviceWorker.ready;
  return (await navigator.serviceWorker.getRegistration("/")) || readyRegistration;
};

const subscriptionMatchesKey = (subscription, applicationServerKey) => {
  const currentKey = subscription?.options?.applicationServerKey;
  if (!currentKey) return false;
  const current = new Uint8Array(currentKey);
  return current.length === applicationServerKey.length && current.every((byte, index) => byte === applicationServerKey[index]);
};

const isIOSDevice = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isIOSHomeScreenApp = () => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return !ios || window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
};

const PushNotificationSettings = () => {
  const { url, token } = useContext(StoreContext);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [supported, setSupported] = useState(false);
  const [setupReady, setSetupReady] = useState(false);
  const [permissionGrantedPending, setPermissionGrantedPending] = useState(false);
  const registrationRef = useRef(null);
  const publicKeyRef = useRef(null);
  const subscriptionRef = useRef(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      setSetupReady(false);
      const isSupported = window.isSecureContext && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
      if (!active) return;
      setSupported(isSupported);
      if (!isSupported) return;
      try {
        const registration = await getPushRegistration();
        registrationRef.current = registration;
        const keyResponse = token ? await axios.get(`${url}/api/user/push/public-key`, { headers: { token } }) : null;
        publicKeyRef.current = keyResponse?.data?.publicKey || null;
        let subscription = await registration.pushManager.getSubscription();
        if (subscription && token) {
          const currentPublicKey = publicKeyRef.current;
          if (currentPublicKey && !subscriptionMatchesKey(subscription, decodeApplicationServerKey(currentPublicKey))) {
            await axios.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } }).catch(() => {});
            await subscription.unsubscribe().catch(() => {});
            subscription = null;
          } else {
            await axios.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } }).catch(() => {});
          }
        }
        subscriptionRef.current = subscription;
        if (active) { setEnabled(Boolean(subscription)); setSetupReady(Boolean(publicKeyRef.current)); }
      } catch { if (active) { setEnabled(false); setSetupReady(false); } }
    };
    void check();
    return () => { active = false; };
  }, [token, url]);

  const enable = async () => {
    if (!supported || busy) return;
    if (!isIOSHomeScreenApp()) {
      toast.info("On iPhone, install Elevoni with Safari → Share → Add to Home Screen, open the Home Screen app, then enable notifications there.");
      return;
    }
    if (isIOSDevice()) {
      if (!isIOSHomeScreenApp()) {
        toast.info("On iPhone, install Elevoni with Safari → Share → Add to Home Screen, open the Home Screen app, then enable notifications there.");
        return;
      }
      if (Notification.permission !== "granted") {
        if (Notification.permission === "denied") {
          toast.info("Notifications are blocked in iPhone Settings. Allow them for Elevoni, then try again.");
          return;
        }
        setBusy(true);
        try {
          const permission = await Notification.requestPermission();
          if (permission === "granted") {
            setPermissionGrantedPending(true);
            toast.info("Permission granted. Tap Finish enabling notifications to complete this device subscription.");
          } else toast.info("Notifications were not enabled.");
        } catch (error) { toast.error(error.message || "Could not request notification permission."); }
        finally { setBusy(false); }
        return;
      }
      if (!setupReady || !registrationRef.current || !publicKeyRef.current) {
        toast.info("Elevoni is preparing notifications. Please try again in a moment.");
        return;
      }
      setBusy(true);
      try {
        const registration = registrationRef.current;
        const applicationServerKey = decodeApplicationServerKey(publicKeyRef.current);
        let subscription = subscriptionRef.current;
        if (!subscription) {
          // First awaited operation: preserve iOS user activation for subscribe().
          subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
          subscriptionRef.current = subscription;
        }
        subscriptionRef.current = subscription;
        const response = await axios.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } });
        if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
        setEnabled(true);
        setPermissionGrantedPending(false);
        toast.success("Order notifications enabled on this iPhone.");
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Unable to subscribe this iPhone.");
      } finally { setBusy(false); }
      return;
    }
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
      const registration = await getPushRegistration();
      const applicationServerKey = decodeApplicationServerKey(publicKey);
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !subscriptionMatchesKey(subscription, applicationServerKey)) {
        await axios.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } }).catch(() => {});
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      }
      subscriptionRef.current = subscription;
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
      const registration = await getPushRegistration();
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await axios.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      subscriptionRef.current = null;
      setEnabled(false);
      setPermissionGrantedPending(false);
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
        <button type="button" onClick={enabled ? disable : enable} disabled={!supported || busy || (isIOSDevice() && !enabled && !setupReady)}>
          {!supported ? "Not supported in this browser" : busy ? "Please wait…" : enabled ? "Turn off notifications" : permissionGrantedPending ? "Finish enabling notifications" : "Enable notifications"}
        </button>
        {enabled && <button type="button" onClick={sendTest} disabled={busyTest}>{busyTest ? "Sending test…" : "Send test notification"}</button>}
      </div>
    </section>
  );
};

export default PushNotificationSettings;
