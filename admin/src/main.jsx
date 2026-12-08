import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";

if (typeof window !== "undefined" && "serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.warn("Elevoni Admin service worker registration failed:", error);
    });
  }, { once: true });
}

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

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
