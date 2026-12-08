import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import "./InstallAdminApp.css";

export default function InstallAdminApp() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    setIsInstalled(standalone);
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      toast.success("Elevoni Admin installed.");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (isAppleMobile) {
      toast.info("To install: tap Share in Safari, then choose Add to Home Screen.");
      return;
    }
    if (!installPrompt) {
      toast.info("In Chrome, open the browser menu and choose Install Elevoni Admin or Add to Home screen.");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") setInstallPrompt(null);
  };

  if (isInstalled) return null;
  return <button className="admin-install-toggle" type="button" onClick={install}>
    {installPrompt ? "Install app" : "Install"}
  </button>;
}
