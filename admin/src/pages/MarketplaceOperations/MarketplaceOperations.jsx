import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../api";
import "./MarketplaceOperations.css";

const money = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
export default function MarketplaceOperations({ url }) {
  const [interests, setInterests] = useState([]);
  const [deals, setDeals] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [deliveryFees, setDeliveryFees] = useState({});
  const [orderNotes, setOrderNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [prices, setPrices] = useState({});
  const [delivery, setDelivery] = useState({});
  const [settings, setSettings] = useState({ commissionRate: 5, quoteValidityHours: 48 });
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        api.get(`${url}/api/admin/marketplace/buyer-interests`),
        api.get(`${url}/api/admin/marketplace/deals`),
        api.get(`${url}/api/admin/marketplace/settings`),
        api.get(`${url}/api/admin/marketplace/customer-orders`),
      ]);
      const [interestsResult, dealsResult, settingsResult, ordersResult] = results;
      if (interestsResult.status === "fulfilled") setInterests(interestsResult.value.data?.data || []);
      if (dealsResult.status === "fulfilled") setDeals(dealsResult.value.data?.data || []);
      if (settingsResult.status === "fulfilled") setSettings(settingsResult.value.data?.data || { commissionRate: 5, quoteValidityHours: 48 });
      if (ordersResult.status === "fulfilled") setCustomerOrders(ordersResult.value.data?.data || []);
      const failed = results.find(result => result.status === "rejected");
      if (failed) toast.error(failed.reason?.response?.data?.message || "Some marketplace operations could not be loaded.");
    } finally { setLoading(false); }
  }, [url]);
  useEffect(() => { load(); }, [load]);
  const saveSettings = async () => { try { await api.put(`${url}/api/admin/marketplace/settings`, settings); toast.success("Marketplace settings saved. New quotations will use these values."); } catch(e) { toast.error(e.response?.data?.message || "Unable to save settings."); } };
  const createQuote = async (interest) => {
    const price = Number(prices[interest._id]);
    const deliveryCost = Number(delivery[interest._id] || 0);
    if (!Number.isFinite(price) || price <= 0) return toast.error("Enter a valid unit price.");
    setBusy(interest._id);
    try { await api.post(`${url}/api/admin/marketplace/quotes`, { interestId: interest._id, unitPrice: price, deliveryCost }); toast.success("Quotation created using the configured validity."); await load(); }
    catch (e) { toast.error(e.response?.data?.message || "Could not create quotation."); }
    finally { setBusy(""); }
  };
  const updateCustomerOrder = async (order, action) => {
    if (busy) return;
    const note = orderNotes[order._id] || "";
    const deliveryFee = Number(deliveryFees[order._id] || 0);
    if (action === "confirm_availability" && (!Number.isFinite(deliveryFee) || deliveryFee < 0)) return toast.error("Enter a valid delivery fee.");
    if (!window.confirm(`${action.replaceAll("_", " ")} for ${order.reference}?`)) return;
    setBusy(order._id);
    try { await api.patch(`${url}/api/admin/marketplace/customer-orders/${order._id}`, { action, deliveryFee, note }); toast.success("Customer marketplace order updated."); await load(); }
    catch (e) { toast.error(e.response?.data?.message || "Unable to update customer order."); }
    finally { setBusy(""); }
  };
  const act = async (deal, action, askReference = false) => {
    let reference = "";
    if (askReference) { reference = window.prompt(action === "record_vendor_payout" ? "Enter vendor bank transfer reference:" : "Enter bank credit transaction reference:") || ""; if (!reference.trim()) return; }
    let note = "";
    if (["open_dispute","resolve_dispute","reject_transfer"].includes(action)) { note = window.prompt("Enter the review note:") || ""; if (!note.trim()) return; }
    if (!window.confirm(`Proceed with ${action.replaceAll("_"," ")} for ${deal.reference}?`)) return;
    setBusy(deal._id);
    try { await api.patch(`${url}/api/admin/marketplace/deals/${deal._id}`, { action, reference, note }); toast.success("Marketplace order updated."); await load(); }
    catch (e) { toast.error(e.response?.data?.message || "Action could not be completed."); }
    finally { setBusy(""); }
  };
  return <main className="market-ops"><header><div><p>Managed marketplace</p><h1>Enquiries, quotations & settlements</h1><span>Elevoni coordinates buyers and suppliers. Transfer screenshots are not payment verification; confirm the credit against the bank account.</span></div><button onClick={load} disabled={loading}>Refresh</button></header>
    {loading ? <p>Loading operations…</p> : <>
      <section className="market-ops-settings"><h2>Marketplace commercial settings</h2><label>Supplier commission (%)<input type="number" min="0" max="100" step="0.1" value={settings.commissionRate} onChange={e=>setSettings(v=>({...v,commissionRate:e.target.value}))}/></label><label>Quotation validity (hours)<input type="number" min="1" max="168" value={settings.quoteValidityHours} onChange={e=>setSettings(v=>({...v,quoteValidityHours:e.target.value}))}/></label><button onClick={saveSettings}>Save settings</button><small>Commission is calculated on product subtotal only. Separately quoted delivery cost is passed through to the supplier and is not commissioned. Existing quotations retain their original commission snapshot. Customer checkout uses the 5% rate accepted in the vendor application.</small></section>
      <section><h2>Supplier interest awaiting review</h2>{interests.filter(x=>["submitted","reviewed"].includes(x.status)).length===0?<p>No supplier interests yet.</p>:interests.filter(x=>["submitted","reviewed"].includes(x.status)).map(x=><article className="market-ops-card" key={x._id}><div><strong>{x.requirementId?.productName || "Buyer request"} · {x.requirementId?.quantity} {x.requirementId?.unit}</strong><p>Supplier: {x.vendorId?.businessName} · {x.productId?.name} · {money(x.productId?.price)}/{x.productId?.unitOfMeasure}</p><small>Buyer contact (admin only): {x.requirementId?.buyerName} · {x.requirementId?.buyerContact}</small></div><div className="market-ops-inputs"><label>Quoted unit price<input type="number" min="1" value={prices[x._id] || ""} onChange={e=>setPrices(v=>({...v,[x._id]:e.target.value}))}/></label><label>Delivery cost<input type="number" min="0" value={delivery[x._id] ?? "0"} onChange={e=>setDelivery(v=>({...v,[x._id]:e.target.value}))}/></label><button disabled={Boolean(busy)} onClick={()=>createQuote(x)}>{busy===x._id?"Creating…":"Create 48-hour quote"}</button></div></article>)}</section>
      <section><h2>Customer checkout orders</h2><p>New customer orders are held for availability confirmation. Confirm within 2 days, set delivery fee, then the customer can pay through the platform’s Paystack checkout.</p>{customerOrders.length===0?<p>No customer checkout orders yet.</p>:customerOrders.map(order=><article className="market-ops-card" key={order._id}><div><strong>{order.reference} · {order.items?.map(item=>`${item.productName} × ${item.quantity}`).join(", ")}</strong><p>Buyer: {order.buyerName} · <a href={`mailto:${order.buyerEmail}`}>{order.buyerEmail}</a> · <a href={`https://wa.me/${String(order.buyerPhone||"").replace(/\D/g,"")}?text=${encodeURIComponent(`Hello ${order.buyerName}, Elevoni has confirmed availability for your marketplace order ${order.reference}. Please sign in to My Orders on Elevoni to complete payment through Paystack.`)}`} target="_blank" rel="noreferrer">{order.buyerPhone}</a></p><p>Delivery address: {order.deliveryAddress}</p><p>Product subtotal: {money(order.subtotal)} · Commission ({order.commissionRate}%): {money(order.commissionAmount)} · Vendor net: {money(order.vendorNetAmount)} · Delivery: {money(order.deliveryFee)} · Customer total: <b>{money(order.amount)}</b></p><small>Status: {order.status} · Payment: {order.paymentStatus} · Availability due: {new Date(order.availabilityDueAt).toLocaleString()}{new Date(order.availabilityDueAt).getTime()<Date.now()?" · OVERDUE":""}</small>{order.adminNote&&<p>{order.adminNote}</p>}</div><div className="market-ops-actions">{order.status==="pending_availability"&&<><label>Delivery fee (₦)<input type="number" min="0" value={deliveryFees[order._id]??"0"} onChange={e=>setDeliveryFees(v=>({...v,[order._id]:e.target.value}))}/></label><label>Customer note<textarea rows="2" value={orderNotes[order._id]||""} onChange={e=>setOrderNotes(v=>({...v,[order._id]:e.target.value}))}/></label><button disabled={Boolean(busy)} onClick={()=>updateCustomerOrder(order,"confirm_availability")}>Confirm availability</button><button disabled={Boolean(busy)} onClick={()=>updateCustomerOrder(order,"mark_unavailable")}>Mark unavailable</button></>}{order.paymentStatus==="successful"&&order.status==="paid"&&<button disabled={Boolean(busy)} onClick={()=>updateCustomerOrder(order,"mark_delivered")}>Mark delivered</button>}</div></article>)}</section>
      <section><h2>Marketplace orders & manual transfers</h2>{deals.length===0?<p>No marketplace quotations or orders yet.</p>:deals.map(d=><article className="market-ops-card" key={d._id}><div><strong>{d.reference} · {d.productName}</strong><p>Buyer quote link: {import.meta.env.VITE_CUSTOMER_APP_URL ? <a href={`${import.meta.env.VITE_CUSTOMER_APP_URL}/marketplace/quote/${d.reference}`} target="_blank" rel="noreferrer">Open buyer quotation</a> : <span>Set VITE_CUSTOMER_APP_URL in admin deployment to generate a shareable link.</span>}</p><p>{d.quantity} {d.unit} × {money(d.unitPrice)} = {money(d.productSubtotal)} + delivery {money(d.deliveryCost)} = <b>{money(d.totalAmount)}</b></p><p>Commission ({d.commissionRate}%): {money(d.commissionAmount)} · Vendor net: {money(d.vendorNetAmount)}</p><small>Quote: {d.quoteStatus} · Payment: {d.paymentStatus} {d.paymentReference ? `(${d.paymentReference})` : ""} · Delivery: {d.orderStatus} · Payout: {d.payoutStatus}{d.payoutTargetAt ? ` · Target by ${new Date(d.payoutTargetAt).toLocaleDateString()}` : ""}</small></div><div className="market-ops-actions">
        {d.quoteStatus==="sent"&&<button disabled={Boolean(busy)} onClick={()=>act(d,"record_quote_acceptance")}>Record buyer acceptance</button>}
        {["unpaid","evidence_submitted"].includes(d.paymentStatus)&&d.quoteStatus==="accepted"&&<><button disabled={Boolean(busy)} onClick={()=>act(d,"verify_transfer",true)}>Verify bank transfer</button>{d.paymentStatus==="evidence_submitted"&&<button disabled={Boolean(busy)} onClick={()=>act(d,"reject_transfer")}>Reject transfer claim</button>}</>}
        {["paid","supplier_fulfilling"].includes(d.orderStatus)&&<button disabled={Boolean(busy)} onClick={()=>{const evidenceUrl=window.prompt("Enter supplier delivery evidence URL or reference:")||"";if(evidenceUrl.trim()){setBusy(d._id);api.patch(`${url}/api/admin/marketplace/deals/${d._id}`,{action:"submit_delivery",evidenceUrl}).then(load).catch(e=>toast.error(e.response?.data?.message||"Unable to record evidence")).finally(()=>setBusy(""));}}}>Record delivery evidence</button>}
        {d.orderStatus==="delivery_submitted"&&d.deliveryConfirmationStatus!=="confirmed"&&<><button disabled={Boolean(busy)} onClick={()=>act(d,"record_buyer_confirmation")}>Record buyer confirmation</button><button disabled={Boolean(busy)} onClick={()=>act(d,"record_buyer_followup")}>Record follow-up</button>{d.deliveryFollowUpCount>=2&&<button disabled={Boolean(busy)} onClick={()=>act(d,"move_to_manual_review")}>Move to manual review</button>}</>}
        {d.orderStatus==="delivery_submitted"&&["confirmed","manual_review"].includes(d.deliveryConfirmationStatus)&&<button disabled={Boolean(busy)} onClick={()=>act(d,"confirm_delivery")}>Confirm delivery</button>}
        {d.disputeStatus!=="open"&&!["completed","cancelled"].includes(d.orderStatus)&&<button disabled={Boolean(busy)} onClick={()=>act(d,"open_dispute")}>Open dispute / hold</button>}
        {d.disputeStatus==="open"&&<button disabled={Boolean(busy)} onClick={()=>act(d,"resolve_dispute")}>Resolve dispute</button>}
        {d.orderStatus==="delivered"&&d.payoutStatus==="under_manual_review"&&<button disabled={Boolean(busy)} onClick={()=>act(d,"record_vendor_payout",true)}>Record vendor payout</button>}
      </div></article>)}</section>
    </>}
  </main>;
}
