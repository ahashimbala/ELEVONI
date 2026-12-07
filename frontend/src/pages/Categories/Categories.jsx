import { Link } from "react-router-dom";
import { PRODUCT_CATEGORIES } from "../../../../shared/categoryConstants.mjs";
import "./Categories.css";
export default function Categories(){return <main className="categories-page"><header><p className="marketplace-eyebrow">Browse by category</p><h1>What are you looking for?</h1><p>Choose a category to explore available products.</p></header><div className="categories-box-grid">{PRODUCT_CATEGORIES.map((category,index)=><Link key={category} to={`/marketplace?category=${encodeURIComponent(category)}`} className="categories-box"><span className="categories-box-number">{String(index+1).padStart(2,"0")}</span><strong>{category}</strong><span className="categories-box-arrow">↗</span></Link>)}</div></main>}
