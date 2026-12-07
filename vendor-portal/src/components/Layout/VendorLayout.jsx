import { Link, NavLink, Outlet } from "react-router-dom";
import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/auth-context";
import vendorLogo from "../../assets/elevoni_logo_transparent.png";
import PushNotificationSettings from "../PushNotificationSettings";
import "./VendorLayout.css";

const HomeIcon = (props) => <svg viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M12 3 2.5 11h2.2v9h5.4v-5.8h3.8V20h5.4v-9h2.2L12 3z" /></svg>;
const SalesIcon = (props) => <svg viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v2h10V7H7zm0 4v2h10v-2H7zm0 4v2h7v-2H7z" /></svg>;
const AssistantIcon = (props) => <svg viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M12 2a4 4 0 0 0-4 4v6a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4zm-7 9a1 1 0 0 1 1 1 6 6 0 0 0 12 0 1 1 0 1 1 2 0 8 8 0 0 1-7 7.94V22h-2v-2.06A8 8 0 0 1 4 12a1 1 0 0 1 1-1z" /></svg>;
const ApplyIcon = (props) => <svg viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M11 3h2v8h8v2h-8v8h-2v-8H3v-2h8z" /></svg>;

const navigation = [
  { to: "/", label: "Home", shortLabel: "Home", icon: HomeIcon, end: true },
  { to: "/sales", label: "Sales log", shortLabel: "Sales", icon: SalesIcon },
  { to: "/buyer-matches", label: "Buyer matches", shortLabel: "Matches", icon: SalesIcon },
  { to: "/sales-insights", label: "Sales intelligence", shortLabel: "Insights", icon: SalesIcon },
  { to: "/assistant", label: "Elevoni Assistant", shortLabel: "Assistant", icon: AssistantIcon },
  { to: "/apply", label: "Application", shortLabel: "Apply", icon: ApplyIcon },
];

const VendorLayout = () => {
  const { isAuthenticated, signOut, user } = useContext(AuthContext);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(() => { try { return !sessionStorage.getItem("elevoni-vendor-splash-seen"); } catch { return true; } });
  useEffect(() => { if (!showSplash) return; const timer = window.setTimeout(() => { setShowSplash(false); try { sessionStorage.setItem("elevoni-vendor-splash-seen", "1"); } catch {} }, 1050); return () => window.clearTimeout(timer); }, [showSplash]);
  const accountInitial = String(user?.name || user?.email || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="vendor-app">
      {showSplash && <div className="vendor-splash" role="status" aria-label="Loading Elevoni Vendor Portal"><div className="vendor-splash-mark"><img src={vendorLogo} alt="" /></div><p>Vendor portal</p><span className="vendor-splash-loader" /></div>}
      <header className="vendor-header">
        <div className="vendor-header-inner">
          <Link to="/" className="vendor-brand" aria-label="Elevoni Vendor Portal home">
            <img className="vendor-brand-logo" src={vendorLogo} alt="Elevoni" /><span className="vendor-brand-divider" aria-hidden="true" /><span className="vendor-brand-sub">Vendor portal</span>
          </Link>
          <nav className="vendor-nav" aria-label="Vendor portal navigation">
            {navigation.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? "active" : undefined)}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="vendor-header-actions">
            {isAuthenticated ? (
              <div className="vendor-account-menu-wrap">
                <button
                  type="button"
                  className={`vendor-account-avatar${accountMenuOpen ? " active" : ""}`}
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  aria-label="Open account menu"
                  aria-haspopup="true"
                  aria-expanded={accountMenuOpen}
                >
                  {accountInitial}
                </button>
                {accountMenuOpen && (
                  <div className="vendor-account-dropdown" role="menu">
                    <Link to="/login" role="menuitem" onClick={() => setAccountMenuOpen(false)}>Account</Link>
                    <button type="button" role="menuitem" onClick={() => { setAccountMenuOpen(false); signOut(); }}>Sign out</button>
                  </div>
                )}
              </div>
            ) : (
              <NavLink to="/login" className={({ isActive }) => `vendor-account-signin${isActive ? " active" : ""}`}>Sign in</NavLink>
            )}
            <a className="vendor-storefront-link" href="https://elevonifarms.vercel.app/marketplace" target="_blank" rel="noopener noreferrer">View marketplace <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </header>
      <main className="vendor-main"><Outlet /></main>
      <PushNotificationSettings />
      <footer className="vendor-footer">
        <div className="vendor-footer-inner">
          <div className="vendor-footer-brand">
            <p>Elevoni Farms <span aria-hidden="true">·</span> Vendor workspace</p>
            <p className="vendor-powered-by">AI by <strong>OpenAI</strong> <span aria-hidden="true">·</span> Voice by <strong>ElevenLabs</strong></p>
          </div>
          <p className="vendor-footer-note">Vendor approval and listing approval are separate.</p>
        </div>
      </footer>
      <nav className="vendor-mobile-nav" aria-label="Vendor app navigation">
        {navigation.map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `vendor-mobile-nav-item${isActive ? " active" : ""}`}>
            <Icon className="vendor-mobile-nav-icon" aria-hidden="true" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default VendorLayout;
