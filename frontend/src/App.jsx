import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Navbar from "./components/Navbar/Navbar";
import Home from "./pages/Home/Home";
import Cart from "./pages/Cart/Cart";
import PlaceOrder from "./pages/PlaceOrder/PlaceOrder";
import MyOrders from "./pages/MyOrders/MyOrders";
import Footer from "./components/Footer/Footer";
import LoginPopup from "./components/LoginPopup/LoginPopup";
import ScrollToTop from "./components/ScrollToTop";
import AboutUs from "./pages/InfoPages/AboutUs";
import Delivery from "./pages/InfoPages/Delivery";
import PrivacyPolicy from "./pages/InfoPages/PrivacyPolicy";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ItemDetails from "./pages/ItemDetails/ItemDetails";
import CategoryPage from "./pages/Category/CategoryPage";
import SellWithElevoni from "./pages/Vendor/SellWithElevoni";
import Marketplace from "./pages/Marketplace/Marketplace";
import Categories from "./pages/Categories/Categories";
import MarketplaceCart from "./pages/MarketplaceCart/MarketplaceCart";
import MarketplaceQuote from "./pages/MarketplaceQuote/MarketplaceQuote";
import ElevoniAssistant from "./pages/ElevoniAssistant/ElevoniAssistant";
import Success from "./components/SuccessPage/Success";
import ReactGA from "./analytics";
import MobileBottomNav from "./components/MobileBottomNav";
import CookieConsent from "./components/CookieConsent/CookieConsent";
import Terms from "./pages/InfoPages/Terms";
import CookiePolicy from "./pages/InfoPages/CookiePolicy";

const readGoogleRedirectOutcome = () => {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const continuation = hashParams.get("elevoni_google_signup");
  if (continuation) return { code: "CONSENT_REQUIRED", intent: "sign_up", continuation };
  const code = params.get("google_auth_error");
  if (!code) return null;
  return { code, intent: params.get("google_auth_intent") === "sign_up" ? "sign_up" : "sign_in" };
};

// Hide the large footer in app-like installations (native Capacitor and installed PWA),
// while keeping it visible on ordinary mobile and desktop browsers.
const isInstalledApp = () => {
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalonePwa =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.navigator.standalone === true; // iOS Home Screen PWA
  return isNative || isStandalonePwa;
};

const elevoniAssistantEnabled = import.meta.env.VITE_ELEVONI_ASSISTANT_ENABLED === "true" || import.meta.env.VITE_TINKA_ENABLED === "true" || import.meta.env.VITE_KONEKTA_ENABLED === "true";

const App = () => {
  const [googleRedirectOutcome, setGoogleRedirectOutcome] = useState(readGoogleRedirectOutcome);
  const [showLogin, setShowLogin] = useState(() => Boolean(readGoogleRedirectOutcome()));
  const location = useLocation();
  useEffect(() => {
    ReactGA.send({ hitType: "pageview", page: location.pathname });
  }, [location.pathname]);
  const isElevoniAssistantPage = ["/assistant", "/elevoni-assistant", "/tinka", "/konekta"].includes(location.pathname);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const hadError = params.has("google_auth_error");
    const hadContinuation = hashParams.has("elevoni_google_signup");
    if (!hadError && !hadContinuation) return;

    params.delete("google_auth_error");
    params.delete("google_auth_intent");
    hashParams.delete("elevoni_google_signup");
    const remainingSearch = params.toString();
    const remainingHash = hashParams.toString();
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname +
        (remainingSearch ? "?" + remainingSearch : "") +
        (remainingHash ? "#" + remainingHash : ""),
    );
  }, []);
  const handleSetShowLogin = (isOpen) => {
    setShowLogin(isOpen);
    if (!isOpen) setGoogleRedirectOutcome(null);
  };
  return (
    <HelmetProvider>
      <ScrollToTop />
      {showLogin ? <LoginPopup setShowLogin={handleSetShowLogin} redirectOutcome={googleRedirectOutcome} /> : <></>}
      <Navbar setShowLogin={setShowLogin} />
      <div className={`app${isElevoniAssistantPage ? " app-elevoni-assistant" : ""}`}>
        <ToastContainer position="top-right" autoClose={3000} theme="light" />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/order" element={<PlaceOrder />} />
          <Route path="/myorders" element={<MyOrders />} />
          <Route path="/success" element={<Success />} />
          <Route path="/product/:id" element={<ItemDetails />} />
          <Route path="/category/:slug" element={<CategoryPage />} />
          <Route path="/category/:slug/:childSlug" element={<CategoryPage />} />
          <Route path="/sell-with-elevoni" element={<SellWithElevoni />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/marketplace/cart" element={<MarketplaceCart />} />
          <Route path="/marketplace/quote/:reference" element={<MarketplaceQuote />} />
          <Route path="/assistant" element={elevoniAssistantEnabled ? <ElevoniAssistant /> : <Navigate to="/marketplace" replace />} />
          <Route path="/elevoni-assistant" element={<Navigate to="/assistant" replace />} />
          <Route path="/tinka" element={<Navigate to="/assistant" replace />} />
          <Route path="/konekta" element={<Navigate to="/assistant" replace />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/delivery" element={<Delivery />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/cookies" element={<CookiePolicy />} />
        </Routes>
      </div>
      {!isInstalledApp() && <Footer />}
      <MobileBottomNav setShowLogin={handleSetShowLogin} />
      <CookieConsent />
    </HelmetProvider>
  );
};

export default App;
