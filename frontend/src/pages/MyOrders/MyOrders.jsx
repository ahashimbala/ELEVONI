import { ELEVONI_SMOKED_CATFISH_WHATSAPP_PHONE } from "../../config/contact.js";
import React, { useState, useContext, useEffect, useCallback } from "react";
import "./MyOrders.css";
import { StoreContext } from "../../context/StoreContext";
import { isUnauthorizedResponse } from "../../utils/authSession";
import axios from "axios";
import { assets } from "../../assets/assets";
import { toast } from "react-toastify";
import PushNotificationSettings from "../../components/PushNotificationSettings.jsx";

const MyOrders = () => {
  const { url, token, invalidateSession } = useContext(StoreContext);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [loadError, setLoadError] = useState("");
  const [marketplaceOrders, setMarketplaceOrders] = useState([]);
  const [marketplaceLoading, setMarketplaceLoading] = useState(Boolean(token));
  const [payingOrder, setPayingOrder] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await axios.post(
        url + "/api/order/userorders",
        {},
        { headers: { token } },
      );

      if (response.data.success) {
        setData(Array.isArray(response.data.data) ? response.data.data : []);
      } else {
        setData([]);
        setLoadError(response.data?.message || "Your orders could not be loaded.");
      }
    } catch (error) {
      setData([]);
      if (isUnauthorizedResponse(error)) {
        invalidateSession();
        return;
      }
      setLoadError(error.response?.data?.message || "Your orders could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [url, token, invalidateSession]);

  useEffect(() => {
    const timer = setTimeout(() => { if (token) fetchOrders(); else { setData([]); setLoading(false); setLoadError(""); } }, 0);
    return () => clearTimeout(timer);
  }, [token, fetchOrders]);

  const fetchMarketplaceOrders = useCallback(async () => {
    if (!token) { setMarketplaceOrders([]); setMarketplaceLoading(false); return; }
    setMarketplaceLoading(true);
    try { const response = await axios.get(url + "/api/marketplace/orders/mine", { headers: { token } }); setMarketplaceOrders(response.data?.data || []); }
    catch (error) { if (isUnauthorizedResponse(error)) invalidateSession(); else toast.error(error.response?.data?.message || "Marketplace orders could not be loaded."); }
    finally { setMarketplaceLoading(false); }
  }, [token,url,invalidateSession]);
  useEffect(() => { void fetchMarketplaceOrders(); }, [fetchMarketplaceOrders]);

  const cancelMarketplaceOrder = async (order) => {
    if (!window.confirm(`Cancel marketplace order ${order.reference}?`)) return;
    try { await axios.post(`${url}/api/marketplace/orders/${order._id}/cancel`, {}, { headers: { token } }); toast.success("Marketplace order cancelled."); await fetchMarketplaceOrders(); }
    catch (error) { toast.error(error.response?.data?.message || "Unable to cancel this order."); }
  };

  const payMarketplaceOrder = async (order) => {
    if (payingOrder || !window.PaystackPop || typeof window.PaystackPop.setup !== "function") { if (!window.PaystackPop) toast.error("Paystack did not load. Please refresh and try again."); return; }
    setPayingOrder(order._id);
    try {
      const initialized = await axios.post(`${url}/api/marketplace/orders/${order._id}/pay/initialize`, {}, { headers: { token } });
      const payment = initialized.data;
      const handler = window.PaystackPop.setup({ key: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY, email: payment.email, amount: Math.round(Number(payment.amount) * 100), currency: payment.currency || "NGN", ref: payment.reference, callback: async result => {
        try { await axios.post(`${url}/api/marketplace/orders/${order._id}/pay/verify`, { reference: result.reference }, { headers: { token } }); toast.success("Payment verified successfully."); await fetchMarketplaceOrders(); }
        catch (error) { toast.error(error.response?.data?.message || "Payment verification failed. Please contact Elevoni if you were charged."); }
        finally { setPayingOrder(""); }
      }, onClose: () => { setPayingOrder(""); toast.info("Payment window closed. Your order remains available for payment."); } });
      handler.openIframe();
    } catch (error) { setPayingOrder(""); toast.error(error.response?.data?.message || "Unable to start payment."); }
  };

  const handleTrackOnWhatsApp = (order) => {
    const phoneNumber = ELEVONI_SMOKED_CATFISH_WHATSAPP_PHONE;

    const itemsText = Array.isArray(order.items)
      ? order.items.map((item) => `${item.name} x ${item.quantity}`).join(", ")
      : "";

    const firstName = order.address?.firstName || "";
    const lastName = order.address?.lastName || "";

    const message =
      `Hello, I'd like to check the status of my order!\n\n` +
      `Name: ${firstName} ${lastName}\n` +
      `Items: ${itemsText}\n` +
      `Total Amount: ₦${order.amount || 0}.00\n` +
      `Current Status: ${order.status || "Processing"}`;

    const encodedMessage = encodeURIComponent(message);

    window.open(
      `https://wa.me/${phoneNumber}?text=${encodedMessage}`,
      "_blank",
    );
  };

  return (
    <div className="my-orders">
      <h2>My Orders</h2>
      <PushNotificationSettings />

      <section className="my-marketplace-orders">
        <h3>Marketplace orders</h3>
        {marketplaceLoading ? <p role="status">Loading marketplace orders…</p> : marketplaceOrders.length===0 ? <p>No marketplace orders yet. <a href="/marketplace">Explore products</a></p> : marketplaceOrders.map(order=><article className="my-marketplace-order" key={order._id}><div><strong>{order.reference}</strong><p>{order.items?.map(item=>`${item.productName} × ${item.quantity}`).join(", ")}</p><small>Status: {order.status.replaceAll("_"," ")} · Payment: {order.paymentStatus}</small></div><div><strong>₦{Number(order.amount||0).toLocaleString("en-NG")}</strong>{order.status==="available_for_payment"||order.status==="payment_pending"?<><button type="button" disabled={Boolean(payingOrder)} onClick={()=>payMarketplaceOrder(order)}>{payingOrder===order._id?"Opening payment…":"Pay now with Paystack"}</button>{order.status==="available_for_payment"&&order.paymentStatus==="unpaid"&&<button type="button" className="marketplace-cancel-order" onClick={()=>cancelMarketplaceOrder(order)}>Cancel order</button>}</>:order.status==="pending_availability"?<><small>Elevoni will confirm availability within 2 days.</small><button type="button" className="marketplace-cancel-order" onClick={()=>cancelMarketplaceOrder(order)}>Cancel order</button></>:order.status==="unavailable"?<small>Elevoni marked an item unavailable. Contact support for help.</small>:null}</div></article>)}
      </section>

      <div className="container">
        {loading ? (
          <p role="status">Loading your orders…</p>
        ) : loadError ? (
          <div className="orders-state" role="alert"><p>{loadError}</p><button type="button" onClick={fetchOrders}>Try again</button></div>
        ) : data.length === 0 ? (
          <p>You haven't placed any direct-catalogue orders yet.</p>
        ) : (
          data.map((order, index) => {
            const items = Array.isArray(order.items) ? order.items : [];

            return (
              <div key={order._id || index} className="my-orders-order">
                <img src={assets.parcel_icon} alt="" />

                <p>
                  {items.map((item, itemIndex) => (
                    <React.Fragment key={itemIndex}>
                      {item.name} x {item.quantity}
                      {itemIndex !== items.length - 1 ? ", " : ""}
                    </React.Fragment>
                  ))}
                </p>

                <p>₦{Number(order.amount || 0).toLocaleString()}.00</p>

                <p>Items: {items.length}</p>

                <p><span>&#x25cf;</span> <b>{order.orderStatus || order.status || "Processing"}</b></p><p>Payment: {order.paymentStatus || (order.payment ? "successful" : "unpaid")}</p>

                <button
                  className="whatsapp-track-btn"
                  onClick={() => handleTrackOnWhatsApp(order)}
                >
                  Track on WhatsApp
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default MyOrders;
