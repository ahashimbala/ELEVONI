import { useContext, useEffect, useMemo, useRef, useState } from "react";
import "./Cart.css";
import { StoreContext } from "../../context/StoreContext";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import getProductPrice from "../../utils/pricing";
import { toast } from "react-toastify";
import { readMarketplaceCart, setMarketplaceCartQuantity, clearMarketplaceCart, MARKETPLACE_CART_EVENT } from "../../utils/marketplaceCart.js";
import { formatNaira } from "../../utils/marketplace.js";

const Cart = () => {
  const { cartItems, fish_list, removeFromCart, url, token, catalogueLoading } =
    useContext(StoreContext);

  const navigate = useNavigate();

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [marketCart, setMarketCart] = useState(readMarketplaceCart);
  const [marketForm, setMarketForm] = useState({ buyerName: "", buyerEmail: "", buyerPhone: "", deliveryAddress: "" });
  const [saveMarketInformation, setSaveMarketInformation] = useState(false);
  const [hasSavedMarketInformation, setHasSavedMarketInformation] = useState(false);
  const [marketSubmitting, setMarketSubmitting] = useState(false);
  const marketSubmitKey = useRef("");
  const marketEntries = useMemo(() => Object.entries(marketCart).map(([id, item]) => ({ id, ...item })), [marketCart]);
  const marketSubtotal = marketEntries.reduce((sum, item) => sum + Number(item.product?.price || 0) * Number(item.quantity || 0), 0);

  useEffect(() => {
    const update = (event) => setMarketCart(event.detail || readMarketplaceCart());
    window.addEventListener(MARKETPLACE_CART_EVENT, update);
    return () => window.removeEventListener(MARKETPLACE_CART_EVENT, update);
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) return undefined;
    axios.get(`${url}/api/user/me`, { headers: { token } }).then(response => {
      if (!active || response.data?.success !== true) return;
      const user = response.data.user || {};
      const saved = user.checkoutProfile;
      if (saved && typeof saved === "object") {
        setHasSavedMarketInformation(true);
        setMarketForm(previous => ({
          ...previous,
          buyerName: [saved.firstName, saved.lastName].filter(Boolean).join(" ") || previous.buyerName || user.name || "",
          buyerEmail: saved.email || previous.buyerEmail || user.email || "",
          buyerPhone: saved.phone || previous.buyerPhone,
          deliveryAddress: saved.street || previous.deliveryAddress,
        }));
      } else if (typeof user.email === "string") {
        setMarketForm(previous => ({ ...previous, buyerName: previous.buyerName || user.name || "", buyerEmail: previous.buyerEmail || user.email }));
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [token, url]);

  const saveMarketplaceCheckoutInformation = async () => {
    if (!saveMarketInformation) return;
    const nameParts = marketForm.buyerName.trim().split(/\s+/).filter(Boolean);
    const checkoutProfile = {
      firstName: nameParts[0] || "",
      lastName: nameParts.slice(1).join(" "),
      email: marketForm.buyerEmail,
      phone: marketForm.buyerPhone,
      street: marketForm.deliveryAddress,
      city: "",
      state: "",
      country: "",
    };
    try {
      const response = await axios.put(`${url}/api/user/checkout-profile`, { checkoutProfile }, { headers: { token } });
      if (response.data?.success !== true) throw new Error(response.data?.message || "Could not save details.");
      setHasSavedMarketInformation(true);
      toast.success("Your delivery details were saved for next time.");
    } catch (error) {
      toast.warning(error.response?.data?.message || "Your order can continue, but your details could not be saved.");
    }
  };

  const removeSavedMarketplaceInformation = async () => {
    try {
      const response = await axios.delete(`${url}/api/user/checkout-profile`, { headers: { token } });
      if (response.data?.success !== true) throw new Error(response.data?.message || "Unable to remove saved details.");
      setHasSavedMarketInformation(false);
      setSaveMarketInformation(false);
      toast.success("Saved delivery details removed from your account.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to remove saved details.");
    }
  };

  const submitMarketplaceOrder = async (event) => {
    event.preventDefault();
    if (marketSubmitting || !marketEntries.length) return;
    if (!token) { toast.info("Please sign in before placing your marketplace order."); return; }
    if (!marketSubmitKey.current) marketSubmitKey.current = window.crypto?.randomUUID?.() || `elv-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setMarketSubmitting(true);
    try {
      await saveMarketplaceCheckoutInformation();
      const response = await axios.post(`${url}/api/marketplace/orders`, {
        items: marketEntries.map(item => ({ productId: item.id, quantity: Number(item.quantity) })),
        ...marketForm,
      }, { headers: { token, "Idempotency-Key": marketSubmitKey.current } });
      if (!response.data?.success) throw new Error(response.data?.message || "Order could not be submitted");
      clearMarketplaceCart();
      marketSubmitKey.current = "";
      toast.success("Order submitted. Elevoni will confirm availability within 2 days.");
      navigate("/myorders", { state: { marketplaceOrderSubmitted: true } });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to submit your marketplace order.");
    } finally { setMarketSubmitting(false); }
  };

  const orderItems = useMemo(
    () =>
      fish_list
        .filter((product) => Number(cartItems?.[product._id] || 0) > 0)
        .map((product) => ({
          productId: product._id,
          quantity: Number(cartItems[product._id]),
        })),
    [fish_list, cartItems],
  );

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      if (!token || orderItems.length === 0) {
        setQuote(null);
        setQuoteError("");
        setQuoteLoading(false);
        return;
      }
      setQuoteLoading(true);
      axios
        .post(
          url + "/api/order/quote",
          { items: orderItems },
          { headers: { token } },
        )
        .then((response) => {
          if (!active) return;
          if (response.data?.success) {
            setQuote(response.data.data);
            setQuoteError("");
          } else {
            setQuote(null);
            setQuoteError(response.data?.message || "The server could not price this order.");
          }
        })
        .catch((error) => {
          if (!active) return;
          setQuote(null);
          setQuoteError(
            error.response?.data?.message || "The server could not price this order.",
          );
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [orderItems, token, url]);

  if (catalogueLoading && fish_list.length === 0 && marketEntries.length === 0) {
    return <main className="cart"><p className="cart-state" role="status">Loading your cart…</p></main>;
  }

  if (orderItems.length === 0 && marketEntries.length === 0) {
    return (
      <main className="cart">
        <section className="cart-empty" aria-labelledby="cart-empty-title">
          <p className="cart-empty-eyebrow">Your cart</p>
          <h1 id="cart-empty-title">Your cart is empty.</h1>
          <p>Browse the Elevoni Direct catalogue for smoked catfish, or explore food crops, livestock, aquaculture and fisheries marketplace listings.</p>
          <div className="cart-empty-actions"><Link to="/#fish-display">Shop smoked catfish</Link><Link to="/marketplace">Explore marketplace</Link></div>
        </section>
      </main>
    );
  }

  return (
    <main className="cart">
      {marketEntries.length > 0 && <section className="cart-marketplace-section" aria-labelledby="cart-marketplace-title">
        <div className="cart-marketplace-heading"><div><p className="cart-empty-eyebrow">Elevoni marketplace</p><h1 id="cart-marketplace-title">Your marketplace cart</h1><p>Availability and delivery are confirmed before you pay.</p></div><Link to="/marketplace">Continue shopping</Link></div>
        <div className="cart-marketplace-items">{marketEntries.map(item => <article className="cart-marketplace-item" key={item.id}>
          <img src={item.product?.media?.find(media => media.type === "image")?.url || item.product?.media?.find(media => media.type === "video")?.thumbnailUrl || item.product?.images?.[0] || ""} alt={item.product?.name || "Marketplace product"}/>
          <div className="cart-marketplace-item-info"><h2>{item.product?.name}</h2><p>{formatNaira(item.product?.price)} / {item.product?.unitOfMeasure || "unit"}</p><label>Quantity <input type="number" min="0.001" max="10000" step="0.001" value={item.quantity} onChange={event => setMarketplaceCartQuantity(item.id, Math.max(0.001, Math.round(Number(event.target.value || 0.001) * 1000) / 1000))}/></label></div>
          <button type="button" className="cart-marketplace-remove" onClick={() => setMarketplaceCartQuantity(item.id, 0)} aria-label={`Remove ${item.product?.name} from cart`}>Remove</button>
        </article>)}</div>
        <form className="cart-marketplace-checkout" onSubmit={submitMarketplaceOrder}>
          <h2>Marketplace order details</h2>
          <div className="cart-marketplace-fields"><label>Full name<input required maxLength={160} autoComplete="name" value={marketForm.buyerName} onChange={event => setMarketForm(current => ({ ...current, buyerName: event.target.value }))}/></label><label>Email<input required type="email" autoComplete="email" value={marketForm.buyerEmail} onChange={event => setMarketForm(current => ({ ...current, buyerEmail: event.target.value }))}/></label><label>Phone number<input required type="tel" autoComplete="tel" value={marketForm.buyerPhone} onChange={event => setMarketForm(current => ({ ...current, buyerPhone: event.target.value }))}/></label><label>Delivery address<textarea required rows="2" maxLength={500} autoComplete="street-address" value={marketForm.deliveryAddress} onChange={event => setMarketForm(current => ({ ...current, deliveryAddress: event.target.value }))}/></label></div>
          <label className="cart-marketplace-save-details"><input type="checkbox" checked={saveMarketInformation} onChange={event => setSaveMarketInformation(event.target.checked)}/><span><strong>Save my delivery details for next time</strong><small>Optional. Save your delivery and contact details to your account for faster checkout.</small></span></label>
          {hasSavedMarketInformation && <button type="button" className="cart-marketplace-remove-saved" onClick={removeSavedMarketplaceInformation}>Remove saved delivery details</button>}
          <div className="cart-marketplace-total"><span>Product subtotal</span><strong>{formatNaira(marketSubtotal)}</strong></div><p>Delivery fee and final total will be confirmed after availability is checked. Placing this order does not charge you.</p><button type="submit" disabled={marketSubmitting}>{marketSubmitting ? "Submitting order…" : "Place marketplace order"}</button>
        </form>
      </section>}
      {orderItems.length > 0 && <>
      <div className="cart-items">
        <div className="cart-items-title">
          <p>Items</p>
          <p>Title</p>
          <p>Price</p>
          <p>Quantity</p>
          <p>Total</p>
          <p>Remove</p>
        </div>

        <br />
        <hr />

        {fish_list.map((item) => {
          const quantity = cartItems?.[item._id] || 0;

          if (quantity > 0) {
            const price = getProductPrice(item, quantity);
            const itemTotal = price * quantity;

            return (
              <div key={item._id}>
                <div className="cart-items-title cart-items-item">
                  <img
                    src={
                      item.image && item.image.startsWith("http")
                        ? item.image
                        : `${url}/images/${item.image}`
                    }
                    alt={item.name}
                  />

                  <p>{item.name}</p>

                  <p>₦{price.toLocaleString()}</p>

                  <p>{quantity}</p>

                  <p>₦{itemTotal.toLocaleString()}</p>

                  <button type="button" onClick={() => removeFromCart(item._id)} className="cross" aria-label={`Remove ${item.name} from cart`}>
                    ×
                  </button>
                </div>

                <hr />
              </div>
            );
          }

          return null;
        })}
      </div>

      <div className="cart-bottom">
        <div className="cart-total">
          <h2>Cart Total</h2>

          {quoteLoading ? (
            <p>Checking current prices...</p>
          ) : quote ? (
            <div>
              <div className="cart-total-details">
                <p>Subtotal</p>
                <p>₦{quote.subtotal.toLocaleString()}</p>
              </div>

              <hr />

              <div className="cart-total-details">
                <b>Total</b>
                <b>₦{quote.totalAmount.toLocaleString()}</b>
              </div>
            </div>
          ) : (
            <p>
              {quoteError ||
                "Your order total will be confirmed at checkout."}
            </p>
          )}

          <button onClick={() => navigate("/order")}>
            PROCEED TO CHECKOUT
          </button>
        </div>
      </div>
      </>}
    </main>
  );
};

export default Cart;
