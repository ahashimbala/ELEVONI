import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter} from 'react-router-dom'
import StoreContextProvider from './context/StoreContext.jsx'

// iOS Home Screen web apps can occasionally miss the native focus action
// after React/layout overlays handle a tap. Keep focus inside the same user
// gesture and never cancel the native pointer/touch event.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const editableSelector = 'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea, select, [contenteditable="true"]';
  const focusEditableFromTap = (event) => {
    if (!(event.target instanceof Element)) return;
    let field = event.target.closest(editableSelector);
    if (!field) {
      const label = event.target.closest("label");
      field = label?.control || label?.querySelector(editableSelector) || null;
    }
    if (!field || field.disabled || field.readOnly || field.getAttribute("aria-hidden") === "true") return;
    try { field.focus({ preventScroll: true }); } catch { field.focus(); }
  };
  document.addEventListener("pointerdown", focusEditableFromTap, true);

  const keepFocusedFieldVisible = () => {
    const field = document.activeElement;
    if (!(field instanceof HTMLElement) || !field.matches(editableSelector)) return;
    window.requestAnimationFrame(() => {
      const rect = field.getBoundingClientRect();
      const viewport = window.visualViewport;
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      if (rect.bottom > visibleBottom - 16 || rect.top < visibleTop + 8) {
        field.scrollIntoView({ block: "center", behavior: "auto" });
      }
    });
  };
  document.addEventListener("focusin", keepFocusedFieldVisible, true);
  window.visualViewport?.addEventListener("resize", keepFocusedFieldVisible);
}

// Capture Chromium's install event at module startup so React mounting time
// cannot cause the one-shot beforeinstallprompt event to be missed.
if (typeof window !== "undefined") {
  window.deferredInstallPrompt = window.deferredInstallPrompt || null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    window.deferredInstallPrompt = event;
    window.dispatchEvent(new Event("elevoni-install-available"));
  });
  window.addEventListener("appinstalled", () => {
    window.deferredInstallPrompt = null;
    window.dispatchEvent(new Event("elevoni-app-installed"));
  });
}


createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <StoreContextProvider>
      <App />
    </StoreContextProvider>
  
  </BrowserRouter>,
)
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then((registration) => {
        registration.update().catch(() => {});
        window.setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
      })
      .catch((error) => {
        console.error("Elevoni service worker registration failed:", error);
      });
  });
}