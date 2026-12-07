import { useContext, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaSearch, FaThLarge, FaShoppingBag } from "react-icons/fa";
import { StoreContext } from "../../context/StoreContext";
import MarketplaceProductCard from "../../components/MarketplaceProductCard/MarketplaceProductCard";
import { PRODUCT_CATEGORIES } from "../../../../shared/categoryConstants.mjs";
import { fetchPublicProducts } from "../../utils/marketplace.js";
import { readMarketplaceCart, MARKETPLACE_CART_EVENT } from "../../utils/marketplaceCart.js";
import "./Marketplace.css";

const Marketplace = () => {
  const { url, cartItems } = useContext(StoreContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [products,setProducts] = useState([]), [searchInput,setSearchInput] = useState(params.get("search") || ""), [search,setSearch] = useState(params.get("search") || "");
  const [category,setCategory] = useState(params.get("category") || "");
  useEffect(()=>{const next=params.get("category")||"";setCategory(next);setSearchInput(params.get("search")||"");setSearch(params.get("search")||"");setPage(1);},[params]);
  const [loading,setLoading] = useState(true), [error,setError] = useState(""), [total,setTotal] = useState(0), [page,setPage] = useState(1), [pages,setPages] = useState(1), [retry,setRetry] = useState(0), [cartCount,setCartCount] = useState(()=>Object.values(readMarketplaceCart()).reduce((n,x)=>n+Number(x.quantity||0),0));
  useEffect(()=>{const t=setTimeout(()=>setSearch(searchInput.trim()),220);return()=>clearTimeout(t);},[searchInput]);
  useEffect(()=>{const update=()=>setCartCount(Object.values(readMarketplaceCart()).reduce((n,x)=>n+Number(x.quantity||0),0)+Object.values(cartItems||{}).reduce((n,q)=>n+Number(q||0),0));update();window.addEventListener(MARKETPLACE_CART_EVENT,update);return()=>window.removeEventListener(MARKETPLACE_CART_EVENT,update);},[cartItems]);
  useEffect(()=>{let active=true;setLoading(true);setError("");fetchPublicProducts({url,page,limit:12,search,category:category||undefined}).then(result=>{if(!active)return;setProducts(result.products||[]);setTotal(result.total||0);setPages(result.pages||1);}).catch(e=>{if(!active)return;setError(e.response?.data?.message||"Unable to load products right now.");setProducts([]);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[url,page,search,category,retry]);
  const chooseCategory = value => {setCategory(value);setPage(1);};
  return <main className="marketplace-page"><Helmet><title>Explore Products | Elevoni Farms</title><meta name="description" content="Explore products listed by approved agricultural vendors on Elevoni."/><link rel="canonical" href="https://elevonifarms.vercel.app/marketplace"/></Helmet>
    <section className="marketplace-explore-head"><div><p className="marketplace-eyebrow">Elevoni marketplace</p><h1>Explore products</h1><p>Find products from farmers and agricultural businesses across Nigeria.</p></div><Link className="marketplace-cart-link" to="/cart"><FaShoppingBag aria-hidden="true"/> Your order <span>{cartCount}</span></Link></section>
    <section className="marketplace-search-row" role="search"><FaSearch aria-hidden="true"/><input type="search" value={searchInput} onChange={e=>{setSearchInput(e.target.value);setPage(1);}} placeholder="Search products, farms or categories" aria-label="Search marketplace products"/><button type="button" aria-label="Open all categories" title="Browse categories" onClick={()=>navigate("/categories")}><FaThLarge aria-hidden="true"/></button></section>
    <section className="marketplace-categories" aria-labelledby="marketplace-categories-title"><div className="marketplace-categories-heading"><h2 id="marketplace-categories-title">Categories</h2><Link to="/categories">View all</Link></div><div className="marketplace-category-scroll"><button type="button" className={!category?"active":""} onClick={()=>chooseCategory("")}>Popular</button>{PRODUCT_CATEGORIES.map(item=><button type="button" key={item} className={category===item?"active":""} onClick={()=>chooseCategory(item)}>{item}</button>)}</div></section>
    <section className="marketplace-catalogue" aria-labelledby="marketplace-listings-title"><div className="marketplace-section-heading"><div><p className="marketplace-eyebrow">Browse</p><h2 id="marketplace-listings-title">{category||"Popular products"}</h2></div><p className="marketplace-count">{loading?"Loading…":`${total} ${total===1?"product":"products"}`}</p></div>
      {loading&&<div className="marketplace-state" role="status"><span className="marketplace-spinner"/>Loading products…</div>}{!loading&&error&&<div className="marketplace-state marketplace-state-error" role="alert"><p>{error}</p><button onClick={()=>setRetry(v=>v+1)}>Try again</button></div>}{!loading&&!error&&products.length===0&&<div className="marketplace-empty"><h3>No products found</h3><p>Try another search or category.</p><button onClick={()=>{setSearchInput("");setCategory("");}}>Clear search</button></div>}{!loading&&!error&&products.length>0&&<div className="marketplace-grid">{products.map(product=><MarketplaceProductCard key={product._id} product={product}/>)}</div>}
      {!loading&&pages>1&&<nav className="marketplace-pagination" aria-label="Product pages"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Next</button></nav>}
    </section>
  </main>;
};
export default Marketplace;
