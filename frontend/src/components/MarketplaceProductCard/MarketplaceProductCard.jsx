import { Link, useNavigate } from "react-router-dom";
import { useContext, useState } from "react";
import { toast } from "react-toastify";
import { addMarketplaceCartProduct } from "../../utils/marketplaceCart.js";
import { formatNaira } from "../../utils/marketplace.js";
import { StoreContext } from "../../context/StoreContext";
import { getVideoThumbnailUrl } from "../../utils/videoThumbnail.js";

const MarketplaceProductCard = ({ product }) => {
  const [added, setAdded] = useState(false);
  const navigate = useNavigate();
  const { fish_list, cartItems, setCartQuantity } = useContext(StoreContext);
  const firstMedia = product.media?.[0];
  const image = firstMedia?.url || product.images?.[0];
  const isVideo = firstMedia?.type === "video";
  const directProduct = product._source === "direct_catalogue";
  const vendor = product.vendorId;
  const vendorLocation = directProduct ? "Gaduwa, AMAC, FCT" : ([vendor?.lga || vendor?.farmAddress?.lga, vendor?.state || vendor?.farmAddress?.state].filter(Boolean).join(", ") || vendor?.location || vendor?.farmAddress?.area || "Location not provided");
  const add = async () => {
    if (directProduct) {
      const fish = fish_list.find(item => String(item._id) === String(product._id));
      if (!fish) { toast.error("This Elevoni Direct product is not available in your cart catalogue yet."); return; }
      const result = await setCartQuantity(String(product._id), Number(cartItems?.[product._id] || 0) + 1);
      if (result !== true) { toast.error("Please sign in again to add this product to your cart."); return; }
    } else {
      addMarketplaceCartProduct(product);
    }
    setAdded(true);
    toast.success(`${product.name} added to your cart`);
    window.setTimeout(() => setAdded(false), 900);
    navigate("/cart");
  };
  return <article className="marketplace-product-card">
    <Link to={`/product/${product._id}${directProduct ? "?source=direct-catalogue" : ""}`} className="marketplace-product-image" aria-label={`View ${product.name}`}>
      {image ? (isVideo && getVideoThumbnailUrl(image, firstMedia?.thumbnailUrl) ? <img src={getVideoThumbnailUrl(image, firstMedia?.thumbnailUrl)} alt={`${product.name} video preview`} loading="lazy" /> : isVideo ? <video src={image} muted playsInline preload="metadata" /> : <img src={image} alt={product.name} loading="lazy" />) : <div className="marketplace-image-placeholder">✳</div>}
      <span className="marketplace-product-category">{product.category}</span>
    </Link>
    <div className="marketplace-product-content">
      <p className="marketplace-vendor-name">{product.vendorId?.businessName || "Elevoni Direct"}</p>
      <p className="marketplace-vendor-location"><span aria-hidden="true">📍</span> {vendorLocation}</p>
      <h3><Link to={`/product/${product._id}${directProduct ? "?source=direct-catalogue" : ""}`}>{product.name}</Link></h3>
      {product.subcategory && <p className="marketplace-product-description">{product.subcategory}</p>}
      <div className="marketplace-product-bottom"><div><strong>{formatNaira(product.price)}</strong><span> / {product.unitOfMeasure || "unit"}</span></div><span className="marketplace-stock-note">{directProduct ? "Sold directly by Elevoni" : "Availability confirmed before payment"}</span></div>
      <button type="button" className="marketplace-add-order" onClick={add}>{added ? "Added ✓" : "Add to order"}</button>
    </div>
  </article>;
};
export default MarketplaceProductCard;
