import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../api";
import Pagination from "../../components/Pagination/Pagination";
import { PRODUCT_CATEGORIES as CATEGORY_FILTERS, SUBCATEGORIES_BY_CATEGORY as SUBCATEGORY_FILTERS } from "../../../../shared/categoryConstants.mjs";
import "./MarketplaceProducts.css";

const FILTERS = ["pending", "approved", "rejected", "all"];
const label = (status) => ({ pending: "Pending review", approved: "Approved", rejected: "Rejected", all: "All listings" }[status] || status);
const formatMoney = (value) => `₦${Number(value || 0).toLocaleString("en-NG")}`;
const vendorLocation = (vendor) => {
  const structured = [vendor?.lga, vendor?.state].filter(Boolean).join(", ");
  if (!structured) return vendor?.location || "";
  return vendor?.location ? `${structured} · ${vendor.location}` : structured;
};

const MarketplaceProducts = ({ url }) => {
  const [status, setStatus] = useState("pending");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [subcategoryFilter, setSubcategoryFilter] = useState("all");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState("");
  const [notes, setNotes] = useState({});
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = status === "all" ? {} : { status };
      const response = await api.get(`${url}/api/products/admin/all`, { params });
      if (!response.data?.success || !Array.isArray(response.data.data)) throw new Error("Unexpected response from the product moderation API");
      setProducts(response.data.data);
      setPage(1);
    } catch (loadError) {
      setProducts([]);
      setError(loadError.response?.data?.message || loadError.message || "Unable to load marketplace listings");
    } finally { setLoading(false); }
  }, [url, status]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const editListing = async (product) => {
    if (submitting) return;
    const name = window.prompt("Product name", product.name || "");
    if (name === null) return;
    const description = window.prompt("Product description", product.description || "");
    if (description === null) return;
    const priceText = window.prompt("Price (NGN)", String(product.price ?? ""));
    if (priceText === null) return;
    const stockText = window.prompt("Stock quantity", String(product.stockQuantity ?? 0));
    if (stockText === null) return;
    const price = Number(priceText); const stockQuantity = Number(stockText);
    if (!name.trim() || !Number.isFinite(price) || price < 0 || !Number.isFinite(stockQuantity) || stockQuantity < 0) { toast.error("Enter a valid name, price and stock quantity."); return; }
    setSubmitting(product._id);
    try {
      const response = await api.patch(`${url}/api/products/admin/${product._id}`, { name: name.trim(), description, price, stockQuantity });
      setProducts((current) => current.map((item) => item._id === product._id ? response.data.data : item));
      toast.success("Product listing updated.");
    } catch (editError) { toast.error(editError.response?.data?.message || "Unable to update this listing"); }
    finally { setSubmitting(""); }
  };

  const moderate = async (product, nextStatus) => {
    if (submitting) return;
    if (nextStatus === "approved" && product.vendorId?.status && product.vendorId.status !== "approved") {
      toast.error("Approve the vendor application before approving this product.");
      return;
    }
    const action = nextStatus === "approved" ? "approve" : nextStatus === "rejected" ? "reject" : "return to pending";
    if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} “${product.name}”?`)) return;
    setSubmitting(product._id);
    try {
      await api.patch(`${url}/api/products/admin/${product._id}/status`, {
        status: nextStatus,
        rejectionReason: notes[product._id] || "",
      });
      toast.success(`Listing ${nextStatus}.`);
      setProducts((current) => status === "all" ? current.map((item) => item._id === product._id ? { ...item, status: nextStatus, rejectionReason: notes[product._id] || "" } : item) : current.filter((item) => item._id !== product._id));
    } catch (moderationError) {
      toast.error(moderationError.response?.data?.message || "Unable to update this listing");
    } finally { setSubmitting(""); }
  };

  const filteredProducts = products.filter((product) => {
    const sector = product.sector || (product.category === "Fishery Products & Equipment" ? "Fisheries" : product.category === "Catfish & Aquaculture" ? "Aquaculture" : product.category === "Food Crops" ? "Food Crops" : "Livestock");
    const matchesSector = sectorFilter === "all" || sector === sectorFilter;
    const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
    const matchesSubcategory = subcategoryFilter === "all" || product.subcategory === subcategoryFilter;
    return matchesSector && matchesCategory && matchesSubcategory;
  });
  const pages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const visible = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  return (
    <main className="marketplace-moderation">
      <header className="marketplace-moderation-header"><div><p className="moderation-eyebrow">Marketplace governance</p><h1>Product listings</h1><p>Review vendor submissions separately from vendor applications. Approval publishes a listing only while its vendor remains approved.</p></div><button type="button" className="moderation-refresh" onClick={loadProducts}>Refresh</button></header>
      <div className="moderation-filters" role="group" aria-label="Filter listings by status">{FILTERS.map((filter) => <button type="button" key={filter} className={status === filter ? "active" : ""} aria-pressed={status === filter} onClick={() => setStatus(filter)}>{label(filter)}</button>)}</div>
      <div className="moderation-filter-row">
        <label className="moderation-sector-filter">Sector <select value={sectorFilter} onChange={(event) => { setSectorFilter(event.target.value); setPage(1); }}><option value="all">All sectors</option><option value="Livestock">Livestock</option><option value="Aquaculture">Aquaculture</option><option value="Fisheries">Fisheries</option><option value="Food Crops">Food Crops</option></select></label>
        <label className="moderation-sector-filter">Category <select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setSubcategoryFilter("all"); setPage(1); }}><option value="all">All categories</option>{CATEGORY_FILTERS.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
        <label className="moderation-sector-filter">Product type <select value={subcategoryFilter} onChange={(event) => { setSubcategoryFilter(event.target.value); setPage(1); }} disabled={categoryFilter === "all"}><option value="all">All product types</option>{(SUBCATEGORY_FILTERS[categoryFilter] || []).map((subcategory) => <option key={subcategory} value={subcategory}>{subcategory}</option>)}</select></label>
      </div>
      {loading && <p className="moderation-state" role="status">Loading listings…</p>}
      {!loading && error && <div className="moderation-state moderation-error" role="alert"><p>{error}</p><button type="button" onClick={loadProducts}>Try again</button></div>}
      {!loading && !error && products.length === 0 && <div className="moderation-state"><h2>No {status === "all" ? "" : `${status} `}listings</h2><p>Vendor product submissions will appear here after they are saved.</p></div>}
      {!loading && !error && products.length > 0 && <>
        <p className="moderation-result-count">{filteredProducts.length} {filteredProducts.length === 1 ? "listing" : "listings"}</p>
        <div className="moderation-product-list">{visible.map((product) => <article className="moderation-product" key={product._id}>
          <div className="moderation-product-image">{product.media?.[0]?.url || product.images?.[0] ? (product.media?.[0]?.type === "video" ? <video src={product.media[0].url} controls preload="metadata" aria-label={`${product.name} submitted video`} /> : <img src={product.media?.[0]?.url || product.images?.[0]} alt={`${product.name} submitted media`} loading="lazy" />) : <span aria-hidden="true">✳</span>}</div>
          {(product.media?.length > 0 || product.images?.length > 1) && <div className="moderation-media-review" aria-label="Submitted product images and videos">{(product.media?.length ? product.media : (product.images || []).map(url => ({url,type:"image"}))).map((media,index) => <div className="moderation-media-review-item" key={`${media.url}-${index}`}>{media.type === "video" ? <video src={media.url} controls preload="metadata" aria-label={`${product.name} video ${index+1}`} /> : <img src={media.url} alt={`${product.name} image ${index+1}`} loading="lazy" />}<small>{media.type === "video" ? "Video" : "Image"} {index+1}</small></div>)}</div>}
          <div className="moderation-product-info"><div className="moderation-product-top"><h2>{product.name}</h2><span className={`moderation-status moderation-status-${product.status}`}>{label(product.status)}</span></div><p className="moderation-product-vendor">{product.vendorId?.businessName || "No vendor profile linked"} {vendorLocation(product.vendorId) ? `· ${vendorLocation(product.vendorId)}` : ""}</p><p className="moderation-product-description">{product.description || "No description provided."}</p><div className="moderation-product-meta"><strong>{formatMoney(product.price)} / {product.unitOfMeasure || "unit"}</strong><span>Stock: {product.stockQuantity ?? 0}</span><span>{product.sector || (product.category === "Fishery Products & Equipment" ? "Fisheries" : product.category === "Catfish & Aquaculture" ? "Aquaculture" : product.category === "Food Crops" ? "Food Crops" : "Livestock")}</span><span>{product.category}</span>{product.subcategory && <span>{product.subcategory}</span>}{product.species && <span>{product.category === "Food Crops" ? "Variety" : "Species"}: {product.species}</span>}{product.condition && <span>Condition: {product.condition}</span>}{product.productionMethod && <span>Method: {product.productionMethod}</span>}{product.weightRange && <span>Size: {product.weightRange}</span>}{product.availability && <span>Availability: {product.availability}</span>}<span>Vendor: {label(product.vendorId?.status || "unknown")}</span></div>{product.status === "rejected" && product.rejectionReason && <p className="moderation-reason">Previous reason: {product.rejectionReason}</p>}
            {product.status !== "approved" && <label className="moderation-note-label">Review note / rejection reason<textarea rows="2" value={notes[product._id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [product._id]: event.target.value.slice(0, 500) }))} placeholder="Explain what needs to be fixed, if applicable" /></label>}
            <div className="moderation-actions"><button type="button" disabled={Boolean(submitting)} onClick={() => editListing(product)}>Edit listing</button>{product.status !== "approved" && <button type="button" className="moderation-approve" disabled={Boolean(submitting)} onClick={() => moderate(product, "approved")}>{submitting === product._id ? "Saving…" : "Approve listing"}</button>}{product.status !== "rejected" && <button type="button" className="moderation-reject" disabled={Boolean(submitting)} onClick={() => moderate(product, "rejected")}>Reject</button>}{product.status !== "pending" && <button type="button" className="moderation-secondary" disabled={Boolean(submitting)} onClick={() => moderate(product, "pending")}>Return to pending</button>}</div>
          </div>
        </article>)}</div>
        <Pagination pagination={{ page, limit: pageSize, total: filteredProducts.length, totalPages: pages, hasPrevious: page > 1, hasNext: page < pages }} onPageChange={setPage} />
      </>}
    </main>
  );
};

export default MarketplaceProducts;
