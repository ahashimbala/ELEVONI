import { useCallback, useEffect, useState } from "react";
import "./Order.css";
import { toast } from "react-toastify";
import api from "../../api";
import { assets } from "../../assets/assets";
import Pagination from "../../components/Pagination/Pagination";

const PAGE_SIZE = 20;
const statuses = ["pending confirmation", "confirmed", "processing", "out_for_delivery", "delivered", "cancelled"];
const label = (value) => ({ pending_confirmation: "Pending confirmation", confirmed: "Confirmed", processing: "Processing", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled", pending: "Awaiting payment", failed: "Failed" }[value] || value || "Unknown");
const legacyStatus = (value) => ({ "Fish Processing": "processing", "Out for delivery": "out_for_delivery", Delivered: "delivered" }[value] || "pending confirmation");
const money = (value) => `₦${Number(value || 0).toLocaleString("en-NG")}`;

const Order = ({ url }) => {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [marketplaceOrders, setMarketplaceOrders] = useState([]);
  const [marketplaceLoading, setMarketplaceLoading] = useState(true);
  const [marketplaceError, setMarketplaceError] = useState("");
  const [deliveryFees, setDeliveryFees] = useState({});
  const [orderNotes, setOrderNotes] = useState({});
  const [marketplaceBusy, setMarketplaceBusy] = useState("");

  const fetchAllOrders = useCallback(async (targetPage = 1) => {
    try {
      const response = await api.get(url + "/api/order/list", { params: { page: targetPage, limit: PAGE_SIZE } });
      if (response.data.success) {
        setOrders(response.data.data);
        setPagination(response.data.pagination || null);
        setPage(targetPage);
      } else toast.error(response.data.message || "Unable to load orders");
    } catch (error) { toast.error(error.response?.data?.message || "Unable to load orders"); }
  }, [url]);

  const fetchMarketplaceOrders = useCallback(async () => {
    setMarketplaceLoading(true);
    setMarketplaceError("");
    try {
      const response = await api.get(url + "/api/admin/marketplace/customer-orders");
      if (!response.data?.success) throw new Error(response.data?.message || "Unable to load marketplace checkout orders.");
      setMarketplaceOrders(Array.isArray(response.data.data) ? response.data.data : []);
    } catch (error) {
      const message = error.response?.data?.message || error.message || "Unable to load marketplace checkout orders.";
      setMarketplaceError(message);
      toast.error(message);
    } finally { setMarketplaceLoading(false); }
  }, [url]);

  const statusHandler = async (event, orderId) => {
    try {
      const response = await api.post(url + "/api/order/status", { orderId, status: event.target.value });
      if (response.data.success) await fetchAllOrders(page);
      else toast.error(response.data.message || "Unable to update status");
    } catch (error) { toast.error(error.response?.data?.message || "Unable to update status"); }
  };

  const updateMarketplaceOrder = async (order, action) => {
    if (marketplaceBusy) return;
    const deliveryFee = Number(deliveryFees[order._id] ?? order.deliveryFee ?? 0);
    const note = orderNotes[order._id] || "";
    if (action === "confirm_availability" && (!Number.isFinite(deliveryFee) || deliveryFee < 0)) {
      toast.error("Enter a valid delivery fee.");
      return;
    }
    if (!window.confirm(`${action.replaceAll("_", " ")} for ${order.reference}?`)) return;
    setMarketplaceBusy(order._id);
    try {
      await api.patch(url + `/api/admin/marketplace/customer-orders/${order._id}`, { action, deliveryFee, note });
      toast.success("Marketplace checkout order updated.");
      await fetchMarketplaceOrders();
    } catch (error) { toast.error(error.response?.data?.message || "Unable to update marketplace order."); }
    finally { setMarketplaceBusy(""); }
  };

  useEffect(() => {
    fetchAllOrders(1);
    fetchMarketplaceOrders();
  }, [fetchAllOrders, fetchMarketplaceOrders]);

  return <div className="order add">
    <h3>Orders</h3>
    <section className="admin-marketplace-orders">
      <header className="admin-marketplace-orders-header">
        <div><h3>Marketplace checkout orders</h3><p>Customer orders placed from the agricultural marketplace.</p></div>
        <button type="button" onClick={fetchMarketplaceOrders} disabled={marketplaceLoading}>{marketplaceLoading ? "Refreshing…" : "Refresh"}</button>
      </header>
      {marketplaceLoading ? <p className="admin-marketplace-orders-empty">Loading marketplace orders…</p>
        : marketplaceError ? <p className="admin-marketplace-orders-error">Could not load marketplace orders: {marketplaceError}</p>
        : marketplaceOrders.length === 0 ? <p className="admin-marketplace-orders-empty">No marketplace checkout orders found.</p>
        : marketplaceOrders.map(order => <article className="admin-marketplace-order-card" key={order._id}>
          <div className="admin-marketplace-order-main">
            <strong>{order.reference}</strong>
            <p>{(order.items || []).map(item => `${item.productName || "Product"} × ${item.quantity} ${item.unit || ""}`).join(", ")}</p>
            <p><b>Buyer:</b> {order.buyerName} · {order.buyerPhone} · {order.buyerEmail}</p>
            <p><b>Delivery:</b> {order.deliveryAddress}</p>
            <p><b>Subtotal:</b> {money(order.subtotal)} · <b>Delivery:</b> {money(order.deliveryFee)} · <b>Total:</b> {money(order.amount)}</p>
            <p><b>Payment:</b> {label(order.paymentStatus)} · <b>Order status:</b> {label(order.status)}</p>
            <small>Placed {order.createdAt ? new Date(order.createdAt).toLocaleString() : "date unavailable"} · Availability due {order.availabilityDueAt ? new Date(order.availabilityDueAt).toLocaleString() : "not set"}</small>
            {order.adminNote && <p className="admin-marketplace-order-note">Admin note: {order.adminNote}</p>}
          </div>
          <div className="admin-marketplace-order-actions">
            {order.status === "pending_availability" && <>
              <label>Delivery fee (₦)<input type="number" min="0" value={deliveryFees[order._id] ?? "0"} onChange={event => setDeliveryFees(current => ({ ...current, [order._id]: event.target.value }))}/></label>
              <label>Customer note<textarea rows="2" value={orderNotes[order._id] || ""} onChange={event => setOrderNotes(current => ({ ...current, [order._id]: event.target.value }))}/></label>
              <button type="button" disabled={Boolean(marketplaceBusy)} onClick={() => updateMarketplaceOrder(order, "confirm_availability")}>{marketplaceBusy === order._id ? "Updating…" : "Confirm availability"}</button>
              <button type="button" className="secondary" disabled={Boolean(marketplaceBusy)} onClick={() => updateMarketplaceOrder(order, "mark_unavailable")}>Mark unavailable</button>
            </>}
            {order.paymentStatus === "successful" && order.status !== "delivered" && <button type="button" disabled={Boolean(marketplaceBusy)} onClick={() => updateMarketplaceOrder(order, "mark_delivered")}>Mark delivered</button>}
          </div>
        </article>)}
    </section>

    <h3>Elevoni Direct orders</h3>
    <div className="order-list">
      {orders.map((order) => {
        const currentStatus = order.orderStatus || legacyStatus(order.status);
        const paymentStatus = order.paymentStatus || (order.payment ? "successful" : "unpaid");
        return <div key={order._id} className="order-item">
          <img src={assets.parcel_icon} alt="" />
          <div>
            <p className="order-item-food">{(order.items || []).map((item) => (item.name || item.productName || "Product") + " x " + item.quantity).join(", ")}</p>
            <p className="order-item-name">{order.address?.firstName} {order.address?.lastName}</p>
            <div className="order-item-address"><p>{order.address?.street},</p><p>{order.address?.city}, {order.address?.state}, {order.address?.country}</p></div>
            <p className="order-item-phone">{order.address?.phone}</p>
          </div>
          <div><p>Items: {(order.items || []).length}</p><p>NGN {Number(order.amount || 0).toLocaleString()}</p><p>Payment: {label(paymentStatus)}</p><p>Channel: {label(order.source || (order.payment ? "online" : "whatsapp_manual"))}</p></div>
          <select aria-label="Order status" onChange={(event) => statusHandler(event, order._id)} value={statuses.includes(currentStatus) ? currentStatus : "pending confirmation"}>
            {statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
          </select>
        </div>;
      })}
    </div>
    <Pagination pagination={pagination} onPageChange={(nextPage) => fetchAllOrders(nextPage)} />
  </div>;
};
export default Order;
