const KEY = "elevoni-marketplace-cart-v1";
const EVENT = "elevoni-marketplace-cart-change";
export function readMarketplaceCart() { try { const value = JSON.parse(localStorage.getItem(KEY) || "{}"); return value && typeof value === "object" ? value : {}; } catch { return {}; } }
export function writeMarketplaceCart(cart) { try { localStorage.setItem(KEY, JSON.stringify(cart)); window.dispatchEvent(new CustomEvent(EVENT, { detail: cart })); return true; } catch { return false; } }
export function addMarketplaceCartProduct(product, quantity = 1) { const cart = readMarketplaceCart(); const id = String(product?._id || ""); const increment = Number(quantity); if (!id || !Number.isFinite(increment) || increment <= 0 || increment > 10000) return cart; const current = cart[id]; cart[id] = { product, quantity: Math.min(10000, Number(current?.quantity || 0) + increment) }; writeMarketplaceCart(cart); return cart; }
export function setMarketplaceCartQuantity(id, quantity) { const cart = readMarketplaceCart(); if (!cart[id]) return cart; if (!Number.isFinite(quantity) || quantity < 0 || quantity > 10000 || Math.round(quantity * 1000) / 1000 !== quantity) return cart; if (quantity === 0) delete cart[id]; else cart[id].quantity = Math.min(10000, quantity); writeMarketplaceCart(cart); return cart; }
export function clearMarketplaceCart() { writeMarketplaceCart({}); }
export const MARKETPLACE_CART_EVENT = EVENT;
