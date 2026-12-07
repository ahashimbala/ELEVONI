import { Link } from "react-router-dom";
import { useState } from "react";
import { toast } from "react-toastify";
import { addMarketplaceCartProduct } from "../../utils/marketplaceCart.js";
import { formatNaira } from "../../utils/marketplace.js";

const MarketplaceProductCard = ({ product }) => {
  const [added, setAdded] = useState(false);
  const firstMedia = product.media?.[0];
  const image = firstMedia?.url || product.images?.[0];
  const isVideo = firstMedia?.type === "video";
  const add = () => { addMarketplaceCartProduct(product); setAdded(true); toast.success(`${product.name} added to your order`); window.setTimeout(() => setAdded(false), 900); };
  return <article className="marketplace-product-card">
    <Link to={`/product/${product._id}`} className="marketplace-product-image" aria-label={`View ${product.name}`}>
      {image ? (isVideo ? <video src={image} muted playsInline autoPlay loop preload="metadata" /> : <img src={image} alt={product.name} loading="lazy" />) : <div className="marketplace-image-placeholder">✳</div>}
      <span className="marketplace-product-category">{product.category}</span>
    </Link>
    <div className="marketplace-product-content">
      <p className="marketplace-vendor-name">{product.vendorId?.businessName || "Elevoni approved listing"}</p>
      <h3><Link to={`/product/${product._id}`}>{product.name}</Link></h3>
      {product.subcategory && <p className="marketplace-product-description">{product.subcategory}</p>}
      <div className="marketplace-product-bottom"><div><strong>{formatNaira(product.price)}</strong><span> / {product.unitOfMeasure || "unit"}</span></div><span className="marketplace-stock-note">Availability confirmed before payment</span></div>
      <button type="button" className="marketplace-add-order" onClick={add}>{added ? "Added ✓" : "Add to order"}</button>
    </div>
  </article>;
};
export default MarketplaceProductCard;
