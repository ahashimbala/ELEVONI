import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaSearch, FaArrowRight, FaThLarge } from "react-icons/fa";
import marketplaceHero from "../../assets/elevoni-marketplace-illustration.svg";
import "./Header.css";

const Header = () => {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const scrollToShop = () => navigate("/marketplace");

  const submitSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/marketplace?search=${encodeURIComponent(value)}` : "/marketplace");
  };

  return (
    <header className="header-hero">
      <div className="hero-copy-col">
        <h1 className="hero-title">Find food crops, livestock and fishery products <span className="hero-title-accent">your business needs.</span></h1>
        <p className="hero-description">
          Explore products from agricultural businesses. Place an order and Elevoni will confirm availability before payment.
        </p>

        <form className="hero-search" onSubmit={submitSearch} role="search" aria-label="Search food crops, livestock and fisheries marketplace">
          <FaSearch aria-hidden="true" className="hero-search-icon" />
          <label className="sr-only" htmlFor="homepage-marketplace-search">Search food crops, livestock and fisheries products</label>
          <input
            id="homepage-marketplace-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try poultry, grains, vegetables…"
          />
          <button type="submit">Search <FaArrowRight aria-hidden="true" /></button><Link to="/categories" className="hero-search-categories" aria-label="Browse categories" title="Browse categories"><FaThLarge aria-hidden="true" /></Link>
        </form>

        <div className="hero-cta-group">
          <button className="btn-primary" type="button" onClick={scrollToShop}>Explore products <FaArrowRight aria-hidden="true" /></button>
          <Link to="/sell-with-elevoni" className="btn-secondary">Sell with Elevoni <span aria-hidden="true">→</span></Link>
        </div>
        <p className="hero-reassurance">Browse products from agricultural businesses on Elevoni.</p>
      </div>

      <aside className="hero-pricing-card hero-marketplace-card" aria-label="Explore Elevoni marketplace">
        <div className="hero-product-image hero-marketplace-image"><img src={marketplaceHero} alt="Agricultural products available on Elevoni" loading="eager" /><span>Explore Elevoni</span></div>
        <div className="hero-product-content"><p className="hero-product-eyebrow">One marketplace</p><h2>Find what you need.</h2><p>Explore products from farmers and agricultural businesses, then place an order for Elevoni to confirm availability.</p><button type="button" className="hero-card-link" onClick={scrollToShop}>Explore products <span aria-hidden="true">→</span></button></div>
      </aside>
    </header>
  );
};

export default Header;
