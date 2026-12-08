import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import api from "../api";
import { resolveApiBaseUrl } from "../apiBase";
import "./PushNotificationSettings.css";

const decodeApplicationServerKey = (value) => {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(window.atob(padded), (character) => character.charCodeAt(0));
};

const subscriptionMatchesKey = (subscription, applicationServerKey) => {
  const currentKey = subscription?.options?.applicationServerKey;
  if (!currentKey) return false;
  const current = new Uint8Array(currentKey);
  return current.length === applicationServerKey.length && current.every((byte, index) => byte === applicationServerKey[index]);
};

const getPushRegistration = async () => {
  const existing = await navigator.serviceWorker.getRegistration("/");
  const registration = existing || await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const readyRegistration = await navigator.serviceWorker.ready;
  return (await navigator.serviceWorker.getRegistration("/")) || readyRegistration || registration;
};

const isIOSDevice = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isIOSHomeScreenApp = () => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return !ios || window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
};

export default function PushNotificationSettings() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [supported, setSupported] = useState(false);
  const [unavailableReason, setUnavailableReason] = useState("");
  const [setupReady, setSetupReady] = useState(false);
  const [permissionGrantedPending, setPermissionGrantedPending] = useState(false);
  const registrationRef = useRef(null);
  const publicKeyRef = useRef(null);
  const subscriptionRef = useRef(null);
  const token = localStorage.getItem("token") || "";
  const url = resolveApiBaseUrl();

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!window.isSecureContext) {
        if (active) {
          setSupported(false);
          setUnavailableReason("Push notifications require HTTPS (or localhost).");
        }
        return;
      }
      const hasNotification = "Notification" in window;
      const hasServiceWorker = "serviceWorker" in navigator;
      if (!hasNotification || !hasServiceWorker) {
        if (active) {
          setSupported(false);
          setUnavailableReason("This browser does not support notifications or service workers.");
        }
        return;
      }
      if (!token) return;
      setSetupReady(false);
      try {
        const registration = await getPushRegistration();
        registrationRef.current = registration;
        const canPush = Boolean(registration?.pushManager && typeof registration.pushManager.subscribe === "function");
        if (active) {
          setSupported(canPush);
          setUnavailableReason(canPush ? "" : "This browser does not support the Push API.");
        }
        if (!canPush) return;
        const keyResponse = await api.get(`${url}/api/user/push/public-key`, { headers: { token } });
        publicKeyRef.current = keyResponse.data?.publicKey || null;
        let subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const currentPublicKey = publicKeyRef.current;
          if (currentPublicKey && !subscriptionMatchesKey(subscription, decodeApplicationServerKey(currentPublicKey))) {
            await api.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } }).catch(() => {});
            await subscription.unsubscribe().catch(() => {});
            subscription = null;
          } else {
            await api.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } }).catch(() => {});
          }
        }
        subscriptionRef.current = subscription;
        if (active) { setEnabled(Boolean(subscription)); setSetupReady(Boolean(publicKeyRef.current)); }
      } catch (error) {
        if (active) {
          setSupported(false);
          setUnavailableReason(error?.message || "Could not register the admin service worker.");
          setEnabled(false);
        }
      }
    };
    void check();
    return () => { active = false; };
  }, [token, url]);

  const toggle = async () => {
    if (!supported || busy || !token) return;
    if (!enabled && !isIOSHomeScreenApp()) {
      toast.info("On iPhone, install Elevoni Admin with Safari → Share → Add to Home Screen, open the Home Screen app, then enable notifications there.");
      return;
    }
    if (Notification.permission === "denied") {
      toast.info("Notifications are blocked in your browser settings. Allow them for Elevoni Admin, then try again.");
      return;
    }
    if (isIOSDevice() && !enabled) {
      if (!isIOSHomeScreenApp()) {
        toast.info("On iPhone, install Elevoni Admin with Safari → Share → Add to Home Screen, open the Home Screen app, then enable notifications there.");
        return;
      }
      if (Notification.permission !== "granted") {
        setBusy(true);
        try {
          const permission = await Notification.requestPermission();
          if (permission === "granted") {
            setPermissionGrantedPending(true);
            toast.info("Permission granted. Tap Finish enabling notifications to complete this admin device subscription.");
          } else toast.info("Notifications were not enabled.");
        } catch (error) { toast.error(error.message || "Could not request notification permission."); }
        finally { setBusy(false); }
        return;
      }
      if (!setupReady || !registrationRef.current || !publicKeyRef.current) {
        toast.info("Admin notifications are preparing. Please try again in a moment.");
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
        const response = await api.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } });
        if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
        setEnabled(true);
        setPermissionGrantedPending(false);
        toast.success("Admin notifications enabled on this iPhone.");
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Unable to subscribe this iPhone.");
      } finally { setBusy(false); }
      return;
    }
    // iOS requires Notification.requestPermission() to be called directly from
    // the user's tap before asynchronous work can consume transient activation.
    let permission = "granted";
    if (!enabled) {
      permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        toast.info("Notifications were not enabled.");
        return;
      }
    }
    setBusy(true);
    try {
      const registration = await getPushRegistration();
      if (enabled) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await api.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } });
          await subscription.unsubscribe();
        }
        subscriptionRef.current = null;
        setEnabled(false);
        setPermissionGrantedPending(false);
        toast.success("Admin notifications disabled.");
      } else {
        const keyResponse = await api.get(`${url}/api/user/push/public-key`, { headers: { token } });
        const publicKey = keyResponse.data?.publicKey;
        if (!publicKey) throw new Error("Push notifications are not configured on Elevoni yet.");
        const applicationServerKey = decodeApplicationServerKey(publicKey);
        let subscription = await registration.pushManager.getSubscription();
        if (subscription && !subscriptionMatchesKey(subscription, applicationServerKey)) {
          await api.delete(`${url}/api/user/push/subscribe`, { headers: { token }, data: { endpoint: subscription.endpoint } }).catch(() => {});
          await subscription.unsubscribe().catch(() => {});
          subscription = null;
        }
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        }
        const response = await api.post(`${url}/api/user/push/subscribe`, subscription.toJSON(), { headers: { token } });
        if (response.data?.success !== true) throw new Error(response.data?.message || "Could not enable notifications.");
        setEnabled(true);
        toast.success("Admin notifications enabled.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to update notifications.");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    if (!enabled || busyTest || !token) return;
    setBusyTest(true);
    try {
      const response = await api.post(`${url}/api/user/push/test`, {}, { headers: { token } });
      toast.success(response.data?.message || "Test notification sent to push service. Check this device.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Push test failed.");
    } finally { setBusyTest(false); }
  };

  return <div className="admin-push-actions">
  <button
    className="admin-push-toggle"
    type="button"
    onClick={toggle}
    disabled={!supported || busy || !token || (isIOSDevice() && !enabled && !setupReady)}
    title={unavailableReason || "Vendor application and listing review alerts"}
    aria-label={unavailableReason || (enabled ? "Disable admin push notifications" : "Enable admin push notifications")}
  >
    {!supported ? "Push unavailable" : busy ? "Please wait…" : enabled ? "Admin alerts on" : permissionGrantedPending ? "Finish enabling notifications" : "Enable admin alerts"}
  </button>
  {enabled && <button className="admin-push-test" type="button" onClick={sendTest} disabled={busyTest}>{busyTest ? "Sending test…" : "Test alert"}</button>}
  </div>;
}
