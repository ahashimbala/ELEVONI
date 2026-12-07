import { Link } from "react-router-dom";
import { PRODUCT_CATEGORIES } from "../../../../shared/categoryConstants.mjs";
import { assets } from "../../assets/assets";
import "./Categories.css";

const CATEGORY_MEDIA = {
  "Catfish & Aquaculture": { src: assets.smoked_catfish_img4, alt: "Smoked catfish" },
  "Poultry & Eggs": { src: assets.farmAnimalDelivery, alt: "Chicken and farm animals being transported from a farm" },
  "Livestock & Meat": { src: assets.livestockCategory, alt: "Cattle and goats on a farm" },
  "Fishery Products & Equipment": { src: assets.smoked_catfish_img2, alt: "Fishery product" },
  "Food Crops": { src: assets.other, alt: "Food crops at a market" },
};

export default function Categories() {
  return (
    <main className="categories-page">
      <header>
        <p className="marketplace-eyebrow">Browse by category</p>
        <h1>What are you looking for?</h1>
        <p>Choose a category to explore available products.</p>
      </header>
      <div className="categories-box-grid">
        {PRODUCT_CATEGORIES.map((category, index) => {
          const media = CATEGORY_MEDIA[category];
          return (
            <Link
              key={category}
              to={`/marketplace?category=${encodeURIComponent(category)}`}
              className="categories-box"
            >
              {media && <img className="categories-box-image" src={media.src} alt={media.alt} loading="lazy" />}
              <span className="categories-box-number">{String(index + 1).padStart(2, "0")}</span>
              <strong>{category}</strong>
              <span className="categories-box-arrow" aria-hidden="true">↗</span>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
