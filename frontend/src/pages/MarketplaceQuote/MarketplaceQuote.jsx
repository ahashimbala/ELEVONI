import { useCallback, useContext, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";
import "./MarketplaceQuote.css";
const money = n => `₦${Number(n || 0).toLocaleString("en-NG")}`;
export default function MarketplaceQuote() {
  const { reference } = useParams();
  const store = useContext(StoreContext);
  const [quote,setQuote]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false),[transferReference,setTransferReference]=useState("");
  const load=useCallback(async()=>{setLoading(true);try{const r=await axios.get(`${store.url}/api/marketplace/quotes/${encodeURIComponent(reference)}`);setQuote(r.data?.data||null);setError("");}catch(e){setError(e.response?.data?.message||"Quotation not found.");}finally{setLoading(false);}},[reference,store.url]);
  useEffect(()=>{load();},[load]);
  const action=async(path,body={})=>{setBusy(true);try{await axios.post(`${store.url}/api/marketplace/quotes/${encodeURIComponent(reference)}/${path}`,body);await load();}catch(e){setError(e.response?.data?.message||"Unable to update this quotation.");}finally{setBusy(false);}};
  if(loading)return <main className="market-quote"><p>Loading quotation…</p></main>;
  if(error&&!quote)return <main className="market-quote"><h1>Quotation unavailable</h1><p>{error}</p></main>;
  const expired=new Date(quote.quoteValidUntil)<new Date();
  return <main className="market-quote"><p className="eyebrow">ELEVONI MANAGED MARKETPLACE</p><h1>Your quotation</h1><p>Elevoni coordinates the supplier, payment verification and delivery process for this request.</p>
    <section className="quote-panel"><div><span>Reference</span><strong>{quote.reference}</strong></div><div><span>Product</span><strong>{quote.productName}</strong></div><div><span>Quantity</span><strong>{quote.quantity} {quote.unit}</strong></div><div><span>Unit price</span><strong>{money(quote.unitPrice)}</strong></div><div><span>Product subtotal</span><strong>{money(quote.productSubtotal)}</strong></div><div><span>Delivery cost</span><strong>{money(quote.deliveryCost)}</strong></div><div className="quote-total"><span>Total to transfer</span><strong>{money(quote.totalAmount)}</strong></div><small>Quotation valid until {new Date(quote.quoteValidUntil).toLocaleString()}</small></section>
    {quote.quoteStatus==="sent"&&<div className="quote-actions"><button disabled={busy||expired} onClick={()=>action("accept")}>{expired?"Quotation expired":busy?"Processing…":"Accept quotation"}</button><button className="quote-decline" disabled={busy||expired} onClick={()=>action("reject")}>Decline quotation</button></div>}
    {quote.quoteStatus==="accepted"&&["unpaid","rejected"].includes(quote.paymentStatus)&&<section className="quote-panel"><h2>Bank transfer details</h2>{quote.bankDetails?.accountNumber?<><p><b>Bank:</b> {quote.bankDetails.bankName}</p><p><b>Account name:</b> {quote.bankDetails.accountName}</p><p><b>Account number:</b> {quote.bankDetails.accountNumber}</p><p>Transfer the exact total above and enter your bank transaction reference below.</p><input value={transferReference} onChange={e=>setTransferReference(e.target.value)} placeholder="Bank transaction reference / narration" maxLength={120}/><button disabled={busy||transferReference.trim().length<4} onClick={()=>action("transfer-reference",{transferReference})}>{busy?"Submitting…":"Submit transfer details"}</button></>:<p>Elevoni’s bank account details have not yet been configured. Please contact Elevoni before transferring.</p>}</section>}
    {quote.paymentStatus==="evidence_submitted"&&<p className="quote-note">Transfer details received. Your order is not yet marked as paid. Elevoni will verify the actual bank credit.</p>}
    {quote.paymentStatus==="verified"&&<p className="quote-note">Payment verified by Elevoni.</p>}
    {error&&<p role="alert">{error}</p>}
  </main>;
}
