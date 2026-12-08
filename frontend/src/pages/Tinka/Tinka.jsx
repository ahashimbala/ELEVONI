import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import axios from "axios";
import { FaMicrophone, FaStop, FaPaperPlane, FaArrowRight } from "react-icons/fa";
import { resolveApiBaseUrl } from "../../utils/apiBase";
import { formatNaira } from "../../utils/marketplace";
import { addMarketplaceCartProduct } from "../../utils/marketplaceCart.js";
import { StoreContext } from "../../context/StoreContext";
import { NATLAS_CLIENT_TIMEOUT_MS } from "../../../../shared/natlasConfig.mjs";
import { requestMicrophoneStream, MICROPHONE_PERMISSION_HELP } from "../../utils/microphone.js";
import "./Tinka.css";

const API = resolveApiBaseUrl();
function createVisitorUuid() {
  return window.crypto?.randomUUID?.() || "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function getOrCreateVisitorId() {
  const key = "elevoni-natlas-visitor-id";
  const valid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || "");
  try {
    const existing = window.localStorage.getItem(key);
    if (valid(existing)) return existing;
    const id = createVisitorUuid();
    window.localStorage.setItem(key, id);
    return id;
  } catch {
    try {
      const sessionId = window.sessionStorage.getItem(key);
      if (valid(sessionId)) return sessionId;
      const id = createVisitorUuid();
      window.sessionStorage.setItem(key, id);
      return id;
    } catch {
      return createVisitorUuid();
    }
  }
}
const LANGUAGES = [
  { code: "en-NG", label: "English", greeting: "Hello! What are you looking for today?", placeholder: "Tell me what you need…", quickPrompts: ["I want to buy chickens", "Find rice sellers", "Show me the marketplace"] },
  { code: "pcm-NG", label: "Pidgin", greeting: "How far! Wetin you dey find today?", placeholder: "Tell me wetin you need…", quickPrompts: ["I wan buy chicken", "Find people wey dey sell rice", "Show me market"] },
  { code: "ha-NG", label: "Hausa", greeting: "Sannu! Me kake nema a yau?", placeholder: "Faɗa min abin da kake nema…", quickPrompts: ["Ina son sayen kaji", "Nemo masu sayar da shinkafa", "Nuna min kasuwa"] },
  { code: "yo-NG", label: "Yorùbá", greeting: "Ẹ káàbọ̀! Kí ni ẹ ń wá lónìí?", placeholder: "Sọ ohun tí o ń wá…", quickPrompts: ["Mo fẹ́ ra adìẹ", "Wa àwọn tó ń ta ìrẹsì", "Fi ọjà hàn mí"] },
  { code: "ig-NG", label: "Igbo", greeting: "Ndewo! Kedu ihe ị na-achọ taa?", placeholder: "Gwa m ihe ị na-achọ…", quickPrompts: ["Achọrọ m ịzụta ọkụkọ", "Chọta ndị na-ere osikapa", "Gosi m ahịa"] },
];

function getErrorMessage(error) {
  if (error?.code === "ERR_CANCELED" || error?.name === "AbortError") return "Request cancelled.";
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") return "TINKA is taking longer than expected. Please try again.";
  return error?.response?.data?.message || "TINKA could not complete that request. Please try again.";
}

function ListingCard({ listing }) {
  const [imageFailed, setImageFailed] = useState(false);
  const navigate = useNavigate();
  const { fish_list, cartItems, setCartQuantity } = useContext(StoreContext);
  const imageSrc = !listing.image ? "" : /^https?:\/\//i.test(listing.image)
    ? listing.image
    : listing.image.startsWith("/") ? `${API}${listing.image}` : `${API}/images/${listing.image}`;
  const isDirect = listing.source === "direct";
  const addToOrder = async () => {
    const requested = Number(listing.requestedQuantity);
    const quantity = isDirect ? (Number.isSafeInteger(requested) && requested > 0 ? requested : 1) : (requested > 0 ? requested : 1);
    if (isDirect) {
      const fish = fish_list.find((item) => String(item._id) === String(listing.id));
      if (!fish) return;
      const saved = await setCartQuantity(String(listing.id), Number(cartItems?.[listing.id] || 0) + quantity);
      if (saved !== true) return;
    } else {
      addMarketplaceCartProduct({ _id: listing.id, name: listing.name, price: Number(listing.price || 0), unitOfMeasure: listing.unit || "unit", images: listing.image ? [listing.image] : [], category: listing.category || "", subcategory: listing.subcategory || "", description: listing.description || "", vendorId: { businessName: listing.vendorName || "" } }, quantity);
    }
    navigate("/cart");
  };
  return (
    <article className="tinka-listing">
      {imageSrc && !imageFailed ? <img src={imageSrc} alt={listing.name} loading="lazy" onError={() => setImageFailed(true)} /> : <div className="tinka-listing-placeholder" aria-hidden="true">E</div>}
      <div className="tinka-listing-content">
        <strong>{listing.name}</strong>
        <span className="tinka-listing-price">{listing.pricePrefix ? "From " : ""}{formatNaira(listing.price)} / {listing.unit || "unit"}</span>
        <span className="tinka-listing-vendor">{listing.vendorName || "Approved Elevoni vendor"}</span>
        <span className="tinka-listing-location">{[listing.lga, listing.state].filter(Boolean).join(", ") || "Location not provided"}</span>
        <div className="tinka-listing-actions">
          <Link to={`/product/${listing.id}${isDirect ? "?source=direct-catalogue" : ""}`}>View product <FaArrowRight aria-hidden="true" /></Link>
          <button type="button" onClick={addToOrder}>Add to order</button>
        </div>
      </div>
    </article>
  );
}

export default function Tinka() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem("tinka-customer-language") || localStorage.getItem("konekta-customer-language");
    return LANGUAGES.some((item) => item.code === saved) ? saved : "en-NG";
  });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const visitorIdRef = useRef(getOrCreateVisitorId());
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const requestRef = useRef(null);
  const mountedRef = useRef(false);
  const conversationEndRef = useRef(null);
  const languageInfo = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];

  useEffect(() => { localStorage.setItem("tinka-customer-language", language); }, [language]);
  useEffect(() => { conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.onstop = null;
        recorderRef.current.onerror = null;
        recorderRef.current.ondataavailable = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const visitorHeaders = () => {
    const headers = { "X-Elevoni-Visitor-ID": visitorIdRef.current };
    try {
      const token = window.localStorage.getItem("token");
      if (token) headers.token = token;
    } catch { /* anonymous browser identity remains available */ }
    return headers;
  };

  const transcribe = async (blob, mimeType) => {
    if (!blob?.size) { setNotice("No voice was recorded. Please try again."); return; }
    if (blob.size > 12 * 1024 * 1024) { setNotice("That recording is too large. Please record a shorter message."); return; }
    const extension = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
    const form = new FormData();
    form.append("file", blob, `tinka-voice.${extension}`);
    form.append("language", language);
    setBusy(true);
    setNotice("Listening to your voice message…");
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await axios.post(`${API}/api/n-atlas/customer/transcribe`, form, { timeout: NATLAS_CLIENT_TIMEOUT_MS, signal: controller.signal, headers: visitorHeaders() });
      const transcript = response.data?.data?.text;
      if (!response.data?.success || typeof transcript !== "string" || !transcript.trim()) throw new Error("No clear words were detected. Try again or type your request.");
      setInput(transcript.trim());
      setNotice(response.data?.data?.notice || "Your words have been written below. Check them, then tap Send.");
    } catch (error) {
      if (error?.code !== "ERR_CANCELED" && error?.name !== "AbortError" && mountedRef.current) {
        setNotice(error.response?.data?.message || error.message || "TINKA could not understand that recording. Please try again.");
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      if (mountedRef.current) setBusy(false);
    }
  };

  const startRecording = async () => {
    setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Voice recording is not supported in this browser. You can type your request instead.");
      return;
    }
    try {
      const stream = await requestMicrophoneStream({ onPrompt: () => setNotice(MICROPHONE_PERMISSION_HELP) });
      if (!mountedRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const supported = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
      const mimeType = supported.find((type) => MediaRecorder.isTypeSupported?.(type)) || "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data?.size) chunksRef.current.push(event.data); };
      recorder.onerror = () => setNotice("The recording stopped unexpectedly. Please try again.");
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" });
        chunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setListening(false);
        void transcribe(blob, blob.type || "audio/webm");
      };
      recorderRef.current = recorder;
      recorder.start();
      setListening(true);
      setNotice("Recording… Speak clearly, then tap the microphone again to finish.");
    } catch (error) {
      if (mountedRef.current) {
        setNotice(error?.name === "NotAllowedError" ? `Microphone permission was denied. ${MICROPHONE_PERMISSION_HELP}` : "Could not open your microphone. Check your device settings and try again.");
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    else setListening(false);
  };

  const resetChat = () => {
    requestRef.current?.abort();
    setMessages([]); setInput(""); setNotice(""); setBusy(false);
  };

  return (
    <main className="tinka-page">
      <Helmet>
        <title>TINKA | Elevoni Assistant</title>
        <meta name="description" content="Use TINKA to find agricultural products on Elevoni by voice or text." />
      </Helmet>
      <header className="tinka-header">
        <Link to="/" className="tinka-brand"><span className="tinka-brand-mark">T</span><span><strong>TINKA</strong><small>By Elevoni</small></span></Link>
        <Link to="/marketplace" className="tinka-marketplace-link">Marketplace</Link>
        <label className="tinka-language"><span>Choose language</span><select value={language} disabled={busy || listening} onChange={(event) => { const nextLanguage = event.target.value; setLanguage(nextLanguage); setNotice(nextLanguage === "pcm-NG" ? "Pidgin voice input uses English-based speech recognition. Please review the transcript before sending." : "Language selected. Voice input is transcribed; assistant responses are text."); }} aria-label="Choose TINKA language">{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label>
      </header>

      <section className="tinka-content" aria-label="TINKA customer assistant">
        {messages.length === 0 ? (
          <div className="tinka-welcome">
            <div className="tinka-welcome-icon" aria-hidden="true">T</div>
            <p className="tinka-eyebrow">YOUR ELEVONI MARKETPLACE ASSISTANT</p>
            <h1>{languageInfo.greeting}</h1>
            <p className="tinka-intro">You can speak or type. Tell me the product, quantity and where you need it. I’ll look for real listings on Elevoni.</p>
            <div className="tinka-quick-prompts">{languageInfo.quickPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => send(prompt)} disabled={busy}>{prompt}</button>)}</div>
          </div>
        ) : (
          <div className="tinka-thread">
            <div className="tinka-thread-heading"><div><span>YOUR CONVERSATION</span><strong>Finding the right products</strong></div><button type="button" onClick={resetChat}>New chat</button></div>
            {messages.map((message) => (
              <article className={`tinka-message ${message.role}`} key={message.id}>
                <div className="tinka-message-mark">{message.role === "assistant" ? "T" : "You"}</div>
                <div className="tinka-message-body">
                  <strong>{message.role === "assistant" ? "TINKA" : "You"}</strong>
                  <p>{message.text}</p>
                  {message.navigation?.path && <button type="button" className="tinka-navigation" onClick={() => navigate(message.navigation.path)}>{message.navigation.label} <FaArrowRight aria-hidden="true" /></button>}
                  {message.listings?.length > 0 && <div className="tinka-listings"><h3>Listings found</h3>{message.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>}
                </div>
              </article>
            ))}
            {busy && <div className="tinka-loading" role="status"><span /><span /><span /> <small>TINKA is listening and preparing your answer…</small></div>}
            <div ref={conversationEndRef} />
          </div>
        )}
      </section>

      <section className="tinka-composer-area">
        {notice && <p className="tinka-notice" role="status">{notice}</p>}
        <form className="tinka-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder={languageInfo.placeholder} rows={2} aria-label="Type what you are looking for" disabled={busy || listening} />
          <div className="tinka-composer-actions">
            <span>{listening ? "Recording your voice" : "Speak or type — it’s your choice"}</span>
            <div>
              <button type="button" className={`tinka-record ${listening ? "recording" : ""}`} onClick={listening ? stopRecording : startRecording} disabled={busy} aria-label={listening ? "Stop recording" : "Record a voice message"}>{listening ? <FaStop aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}<span>{listening ? "Stop" : "Speak"}</span></button>
              <button type="submit" className="tinka-send" disabled={!input.trim() || busy || listening} aria-label="Send message"><FaPaperPlane aria-hidden="true" /><span>Send</span></button>
            </div>
          </div>
        </form>
        <p className="tinka-disclaimer">TINKA helps you discover listings. It does not confirm stock, place orders or take payments. Voice recordings are transcribed by the configured speech-recognition service; Elevoni Assistant responses are generated by the configured language model. Confirm quantity, final price and delivery before paying.</p>
        <p className="tinka-usage-note">To meet Awarri’s usage condition, N-ATLaS chat access is subject to a rolling 30-day user condition. If you are not signed in, a random browser ID is stored for this count; message content is not stored in the usage record.</p>
      </section>
      <footer className="tinka-footer"><span>Designed for simple access to agricultural markets</span><span>N-ATLaS intelligence · Elevoni</span>
        <details className="tinka-attribution"><summary>About the technology</summary>
          <p>N-ATLaS is an initiative of the Federal Ministry of Communications, Innovation and Digital Economy, and powered by Awarri Technologies.</p>
          <p>Awarri Technologies and the Federal Government of Nigeria, developers of N-ATLaS (Hausa-ASR / Igbo-ASR / Yoruba-ASR / NigerianAccentedEnglish).</p>
        </details>
      </footer>
    </main>
  );
}
