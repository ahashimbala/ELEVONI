import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import axios from "axios";
import { FaMicrophone, FaStop, FaPaperPlane, FaArrowRight } from "react-icons/fa";
import { resolveApiBaseUrl } from "../../utils/apiBase";
import { formatNaira } from "../../utils/marketplace";
import { addMarketplaceCartProduct } from "../../utils/marketplaceCart.js";
import { ASSISTANT_CLIENT_TIMEOUT_MS, ASSISTANT_TRANSCRIPTION_TIMEOUT_MS } from "../../../../shared/assistantConfig.mjs";
import { getAssistantVisitorId } from "../../../../shared/assistantVisitor.mjs";
import { StoreContext } from "../../context/StoreContext";
import { requestMicrophoneStream, MICROPHONE_PERMISSION_HELP } from "../../utils/microphone.js";
import "./ElevoniAssistant.css";
import BuyerRequirementForm from "../../components/BuyerRequirementForm/BuyerRequirementForm";

const API = resolveApiBaseUrl();
const LANGUAGES = [
  { code: "en-NG", label: "English", greeting: "Hello! What are you looking for today?", placeholder: "Tell me what you need…", quickPrompts: ["I want to buy chickens", "Find rice sellers", "Show me the marketplace"] },
  { code: "pcm-NG", label: "Pidgin", greeting: "How far! Wetin you dey find today?", placeholder: "Tell me wetin you need…", quickPrompts: ["I wan buy chicken", "Find people wey dey sell rice", "Show me market"] },
  { code: "ha-NG", label: "Hausa", greeting: "Sannu! Me kake nema a yau?", placeholder: "Faɗa min abin da kake nema…", quickPrompts: ["Ina son sayen kaji", "Nemo masu sayar da shinkafa", "Nuna min kasuwa"] },
  { code: "yo-NG", label: "Yorùbá", greeting: "Ẹ káàbọ̀! Kí ni ẹ ń wá lónìí?", placeholder: "Sọ ohun tí o ń wá…", quickPrompts: ["Mo fẹ́ ra adìẹ", "Wa àwọn tó ń ta ìrẹsì", "Fi ọjà hàn mí"] },
  { code: "ig-NG", label: "Igbo", greeting: "Ndewo! Kedu ihe ị na-achọ taa?", placeholder: "Gwa m ihe ị na-achọ…", quickPrompts: ["Achọrọ m ịzụta ọkụkọ", "Chọta ndị na-ere osikapa", "Gosi m ahịa"] },
];

const LANGUAGE_ERROR_MESSAGES = {
  "en-NG": "Elevoni Assistant could not complete that request. Please try again.",
  "pcm-NG": "Elevoni Assistant no fit complete that request. Abeg try again.",
  "ha-NG": "Mataimakin Elevoni bai iya kammala wannan buƙatar ba. Da fatan za a sake gwadawa.",
  "ig-NG": "Onye enyemaka Elevoni enweghị ike imecha arịrịọ a. Biko nwaa ọzọ.",
  "yo-NG": "Olùrànlọ́wọ́ Elevoni kò lè parí ìbéèrè yìí. Jọ̀wọ́ tún gbìyànjú.",
};

function getErrorMessage(error, language = "en-NG") {
  if (error?.code === "ERR_CANCELED" || error?.name === "AbortError") return LANGUAGE_ERROR_MESSAGES[language] || LANGUAGE_ERROR_MESSAGES["en-NG"];
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") return LANGUAGE_ERROR_MESSAGES[language] || LANGUAGE_ERROR_MESSAGES["en-NG"];
  // Never surface provider/server English text in a non-English conversation.
  return LANGUAGE_ERROR_MESSAGES[language] || LANGUAGE_ERROR_MESSAGES["en-NG"];
}

const ASSISTANT_CARD_COPY = {
  "en-NG": { direct: "Elevoni Direct", marketplace: "Marketplace listing", supplier: "Supplier", location: "Location not provided", stock: "Stock quantity is not confirmed", sufficient: "Recorded quantity meets the request; stock is not live-confirmed", partial: "Recorded stock is below the requested quantity", view: "View product", add: "Add to order", added: "Added to order", found: "Products found", original: "Catalogue name", from: "From", available: "Listed as available", preorder: "Pre-order", seasonal: "Seasonal", out: "Out of stock", directAvailability: "Confirm current availability with Elevoni", marketplaceAvailability: "Availability is checked before payment", addError: "Could not add this product to the cart. Open the product page and try again." },
  "pcm-NG": { direct: "Elevoni Direct", marketplace: "Market listing", supplier: "Supplier", location: "Location no dey available", stock: "Dem never confirm stock quantity", sufficient: "Recorded quantity reach wetin you request; dem never confirm live stock", partial: "Stock wey dem record no reach the quantity wey you request", view: "View product", add: "Add to order", added: "Don add to order", found: "Products wey we find", original: "Catalogue name", from: "From", available: "Dem list am as available", preorder: "Pre-order", seasonal: "Seasonal", out: "E no dey stock", directAvailability: "Confirm availability with Elevoni", marketplaceAvailability: "Dem go confirm availability before payment", addError: "I no fit add am. Open the product page try again." },
  "ha-NG": { direct: "Elevoni Direct", marketplace: "Jerin kasuwa", supplier: "Mai kaya", location: "Ba a bayar da wurin ba", stock: "Ba a tabbatar da adadin kaya ba", sufficient: "Adadin da aka rubuta ya kai wanda aka nema; ba a tabbatar da kaya a yanzu ba", partial: "Adadin kaya da aka rubuta bai kai wanda aka nema ba", view: "Duba kaya", add: "Ƙara zuwa oda", added: "An ƙara zuwa oda", found: "Kayayyakin da aka samu", original: "Sunan katalogi", from: "Daga", available: "An nuna yana samuwa", preorder: "Oda kafin shigowa", seasonal: "Na yanayi", out: "Babu kaya", directAvailability: "A tabbatar da samuwa tare da Elevoni", marketplaceAvailability: "Za a tabbatar da samuwa kafin biyan kuɗi", addError: "Ba a iya ƙara kayan ba. Buɗe shafin kayan sannan ka sake gwadawa." },
  "ig-NG": { direct: "Elevoni Direct", marketplace: "Ngwaahịa ahịa", supplier: "Onye na-ebunye ngwaahịa", location: "E nyeghị ebe", stock: "Ekwenyebeghị ọnụọgụ ngwaahịa", sufficient: "Ọnụọgụ e dekọrọ ruru nke a chọrọ; a kwadobeghị ngwaahịa dị ugbu a", partial: "Ọnụọgụ e dekọrọ erughị nke a chọrọ", view: "Lee ngwaahịa", add: "Tinye n'usoro ịzụta", added: "Etinyela n'usoro ịzụta", found: "Ngwaahịa achọtara", original: "Aha katalọgụ", from: "Malite na", available: "E depụtara ya dị", preorder: "Ịtụ tupu ọ bịa", seasonal: "Nke oge", out: "Ọ dịghị ngwaahịa", directAvailability: "Kwenye na Elevoni ma ngwaahịa dị", marketplaceAvailability: "A ga-akwado ngwaahịa dị tupu ịkwụ ụgwọ", addError: "Enweghị ike itinye ngwaahịa a. Mepee ibe ngwaahịa ma nwaa ọzọ." },
  "yo-NG": { direct: "Elevoni Direct", marketplace: "Ọjà ọjà", supplier: "Olùpèsè", location: "A kò sọ ibi tí ó wà", stock: "A kò tíì jẹ́rìí iye ọjà", sufficient: "Iye tí a kọ sílẹ̀ tó iye tí a béèrè; a kò tíì jẹ́rìí ọjà tó wà nísinsìnyí", partial: "Iye tí a kọ sílẹ̀ kò tó iye tí a béèrè", view: "Wo ọjà", add: "Fi kún àṣẹ rírà", added: "A ti fi kún àṣẹ rírà", found: "Àwọn ọjà tí a rí", original: "Orúkọ inú àkójọ", from: "Láti", available: "A ṣe àkójọ rẹ̀ pé ó wà", preorder: "Pàṣẹ ṣáájú", seasonal: "Ọjà àsìkò", out: "Ọjà kò sí", directAvailability: "Jẹ́rìí pé ọjà wà pẹ̀lú Elevoni", marketplaceAvailability: "A ó jẹ́rìí pé ọjà wà kí a tó sanwó", addError: "A kò lè fi ọjà yìí kún àṣẹ. Ṣí ojú-ìwé ọjà kí o sì tún gbìyànjú." },
};

function ListingCard({ listing, language }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [actionError, setActionError] = useState("");
  const navigate = useNavigate();
  const { fish_list, cartItems, setCartQuantity } = useContext(StoreContext);
  const imageSrc = !listing.image ? "" : /^https?:\/\//i.test(listing.image)
    ? listing.image
    : listing.image.startsWith("/") ? `${API}${listing.image}` : `${API}/images/${listing.image}`;
  const isDirect = listing.source === "direct";
  const copy = ASSISTANT_CARD_COPY[language] || ASSISTANT_CARD_COPY["en-NG"];
  const addToOrder = async () => {
    setActionError("");
    const requestedQuantity = Number(listing.requestedQuantity);
    const quantity = isDirect ? (Number.isSafeInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1) : (requestedQuantity > 0 ? requestedQuantity : 1);
    if (isDirect) {
      const fish = fish_list.find((item) => String(item._id) === String(listing.id));
      if (!fish) { setActionError(copy.addError); return; }
      const result = await setCartQuantity(String(listing.id), Number(cartItems?.[listing.id] || 0) + quantity);
      if (result !== true) { setActionError(copy.addError); return; }
    } else {
      addMarketplaceCartProduct({
        _id: listing.id, name: listing.name, price: Number(listing.price || 0),
        unitOfMeasure: listing.unit || "unit", images: listing.image ? [listing.image] : [],
        category: listing.category || "", subcategory: listing.subcategory || "",
        description: listing.description || "", vendorId: { businessName: listing.vendorName || "" },
      }, quantity);
    }
    navigate("/cart");
  };
  return (
    <article className="elevoni-assistant-listing">
      {imageSrc && !imageFailed ? <img src={imageSrc} alt={listing.localizedName || listing.name} loading="lazy" onError={() => setImageFailed(true)} /> : <div className="elevoni-assistant-listing-placeholder" aria-hidden="true">E</div>}
      <div className="elevoni-assistant-listing-content">
        <strong>{listing.localizedName || listing.name}</strong>
        {listing.localizedName && listing.localizedName !== listing.name && <small className="elevoni-assistant-original-name">{copy.original}: {listing.name}</small>}
        <span className={`elevoni-assistant-source ${isDirect ? "direct" : "marketplace"}`}>{isDirect ? copy.direct : copy.marketplace}</span>
        <span className="elevoni-assistant-listing-price">{listing.pricePrefix ? `${copy.from} ` : ""}{formatNaira(listing.price)} / {listing.unit || "unit"}</span>
        <span className="elevoni-assistant-listing-vendor">{copy.supplier}: {listing.vendorName || (isDirect ? copy.direct : "Elevoni marketplace")}</span>
        <span className="elevoni-assistant-listing-location">{[listing.lga, listing.state].filter(Boolean).join(", ") || copy.location}</span>
        {listing.availability && <span className="elevoni-assistant-listing-location">{(isDirect ? copy.directAvailability : listing.availability === "Pre-order" ? copy.preorder : listing.availability === "Seasonal" ? copy.seasonal : listing.availability === "Out of stock" ? copy.out : /available/i.test(listing.availability) ? copy.available : copy.marketplaceAvailability)}</span>}
        {listing.stockMatch === "sufficient" && <small className="elevoni-assistant-stock-note">{copy.sufficient}</small>}
        {listing.stockMatch === "not_confirmed" && <small className="elevoni-assistant-stock-note">{copy.stock}</small>}
        {listing.stockMatch === "insufficient" && <small className="elevoni-assistant-stock-note">{copy.partial}</small>}
        {actionError && <small className="elevoni-assistant-stock-note" role="status">{actionError}</small>}
        <div className="elevoni-assistant-listing-actions">
          <Link to={`/product/${listing.id}${isDirect ? "?source=direct-catalogue" : ""}`}>{copy.view} <FaArrowRight aria-hidden="true" /></Link>
          <button type="button" onClick={addToOrder}>{copy.add}</button>
        </div>
      </div>
    </article>
  );
}

export default function ElevoniAssistant() {
  const navigate = useNavigate();
  const { cartItems, fish_list, setCartQuantity } = useContext(StoreContext);
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem("elevoni-assistant-customer-language") || localStorage.getItem("tinka-customer-language") || localStorage.getItem("konekta-customer-language");
    return LANGUAGES.some((item) => item.code === saved) ? saved : "en-NG";
  });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const requestRef = useRef(null);
  const mountedRef = useRef(false);
  const conversationEndRef = useRef(null);
  const languageInfo = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];

  useEffect(() => { localStorage.setItem("elevoni-assistant-customer-language", language); }, [language]);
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

  const authHeaders = () => {
    const headers = { "X-Elevoni-Visitor-ID": getAssistantVisitorId() };
    try {
      const token = window.localStorage.getItem("token");
      if (token) headers.token = token;
    } catch { /* public storefront requests can remain anonymous */ }
    return headers;
  };

  const send = async (value = input) => {
    const text = value.trim();
    if (!text || busy) return;
    const history = messages.slice(-8).map(({ role, text: body }) => ({ role, text: body.slice(0, 700) }));
    setMessages((current) => [...current, { id: `u-${Date.now()}`, role: "user", text }]);
    setInput("");
    setNotice("");
    setBusy(true);
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const cartContext = fish_list
        .filter((product) => Number(cartItems?.[product._id] || 0) > 0)
        .slice(0, 30)
        .map((product) => ({ id: product._id, name: product.name, quantity: Number(cartItems[product._id]) }));
      const response = await axios.post(`${API}/api/assistant/customer/chat`, { message: text, language, history, cart: cartContext }, { signal: controller.signal, timeout: ASSISTANT_CLIENT_TIMEOUT_MS, headers: authHeaders() });
      const result = response.data?.data;
      if (response.data?.success !== true || !result?.reply) throw new Error("Unexpected response from Elevoni Assistant.");
      let cartSyncFailed = false;
      for (const action of Array.isArray(result.cartActions) ? result.cartActions : []) {
        if (action?.type !== "set_quantity" || typeof action.productId !== "string" || !Number.isSafeInteger(action.quantity) || action.quantity < 0) continue;
        const synced = await setCartQuantity(action.productId, action.quantity);
        if (synced === false || synced === "forbidden") cartSyncFailed = true;
      }
      if (!mountedRef.current) return;
      if (LANGUAGES.some((item) => item.code === result.language) && result.language !== language) setLanguage(result.language);
      if (cartSyncFailed) setNotice("Your cart was updated on this device, but account synchronisation needs attention. Please check your cart before checkout.");
      setMessages((current) => [...current, { id: `a-${Date.now()}`, role: "assistant", text: result.reply, language: result.language || language, listings: Array.isArray(result.listings) ? result.listings : [], navigation: result.navigation || null }]);
    } catch (error) {
      if (!mountedRef.current || error?.code === "ERR_CANCELED" || error?.name === "AbortError") return;
      const message = getErrorMessage(error, language);
      setNotice(message);
      setMessages((current) => [...current, { id: `e-${Date.now()}`, role: "assistant", text: message, error: true, listings: [] }]);
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      if (mountedRef.current) setBusy(false);
    }
  };

  const transcribe = async (blob, mimeType) => {
    if (!blob?.size) { setNotice("No voice was recorded. Please try again."); return; }
    if (blob.size > 12 * 1024 * 1024) { setNotice("That recording is too large. Please record a shorter message."); return; }
    const extension = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
    const form = new FormData();
    form.append("file", blob, `elevoni-assistant-voice.${extension}`);
    form.append("language", language);
    setBusy(true);
    setNotice("Listening to your voice message…");
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await axios.post(`${API}/api/assistant/customer/transcribe`, form, { timeout: ASSISTANT_TRANSCRIPTION_TIMEOUT_MS, signal: controller.signal, headers: authHeaders() });
      const transcript = response.data?.data?.text;
      if (!response.data?.success || typeof transcript !== "string" || !transcript.trim()) throw new Error("No clear words were detected. Try again or type your request.");
      const spokenLanguage = response.data?.data?.assistantLanguage;
      if (LANGUAGES.some((item) => item.code === spokenLanguage) && spokenLanguage !== language) setLanguage(spokenLanguage);
      setInput(transcript.trim());
      const readyMessages = { "en-NG": "Your words are written below. Review them, then tap Send.", "pcm-NG": "I don write wetin you talk below. Check am, then tap Send.", "ha-NG": "An rubuta abin da ka faɗa a ƙasa. Duba shi, sannan ka aika.", "ig-NG": "Edela ihe ị kwuru n’okpuru. Lelee ya, wee zipụ.", "yo-NG": "A ti kọ ohun tí o sọ sílẹ̀. Ṣàyẹ̀wò rẹ̀, kí o sì fi ránṣẹ́." };
      setNotice(response.data?.data?.notice || readyMessages[spokenLanguage] || readyMessages[language]);
    } catch (error) {
      if (error?.code !== "ERR_CANCELED" && error?.name !== "AbortError" && mountedRef.current) {
        setNotice(LANGUAGE_ERROR_MESSAGES[language] || LANGUAGE_ERROR_MESSAGES["en-NG"]);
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
    <main className="elevoni-assistant-page">
      <Helmet>
        <title>Elevoni Assistant | Elevoni Farms</title>
        <meta name="description" content="Use Elevoni Assistant to find agricultural products on Elevoni by voice or text." />
      </Helmet>
      <header className="elevoni-assistant-toolbar">
        <div className="elevoni-assistant-page-heading">
          <h1>Elevoni Assistant</h1>
          <p>Find products by speaking or typing.</p>
        </div>
        <label className="elevoni-assistant-language">
          <span>Language</span>
          <select value={language} disabled={busy || listening} onChange={(event) => {
            const nextLanguage = event.target.value;
                    setLanguage(nextLanguage);
            setMessages([]);
            setInput("");
            setNotice(nextLanguage === "pcm-NG" ? "Nigerian Pidgin selected. A new conversation will use this language." : `Language changed to ${LANGUAGES.find((item) => item.code === nextLanguage)?.label || "the selected language"}. A new conversation has started.`);
          }} aria-label="Choose Elevoni Assistant language">
            {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
      </header>

      <section className="elevoni-assistant-content" aria-label="Elevoni Assistant customer assistant">
        {messages.length === 0 ? (
          <div className="elevoni-assistant-welcome">
            <h2>{languageInfo.greeting}</h2>
            <p className="elevoni-assistant-intro">What do you need today?</p>
            <div className="elevoni-assistant-quick-prompts">{languageInfo.quickPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => send(prompt)} disabled={busy}>{prompt}</button>)}</div>
          </div>
        ) : (
          <div className="elevoni-assistant-thread">
            <div className="elevoni-assistant-thread-heading"><strong>Conversation</strong><button type="button" onClick={resetChat}>New chat</button></div>
            {messages.map((message) => (
              <article className={`elevoni-assistant-message ${message.role}`} key={message.id}>
                <div className="elevoni-assistant-message-mark">{message.role === "assistant" ? "E" : "You"}</div>
                <div className="elevoni-assistant-message-body">
                  <strong>{message.role === "assistant" ? "Elevoni Assistant" : "You"}</strong>
                  <p>{message.text}</p>
                  {message.navigation?.path && <button type="button" className="elevoni-assistant-navigation" onClick={() => navigate(message.navigation.path)}>{message.navigation.label} <FaArrowRight aria-hidden="true" /></button>}
                  {message.listings?.length > 0 && <div className="elevoni-assistant-listings"><h3>{(ASSISTANT_CARD_COPY[message.language || language] || ASSISTANT_CARD_COPY["en-NG"]).found}</h3>{message.listings.map((listing) => <ListingCard key={listing.id} listing={listing} language={message.language || language} />)}</div>}
                </div>
              </article>
            ))}
            {busy && <div className="elevoni-assistant-loading" role="status"><span /><span /><span /> <small>Elevoni Assistant is listening and preparing your answer…</small></div>}
            <div ref={conversationEndRef} />
          </div>
        )}
      </section>

      <section className="elevoni-assistant-composer-area">
        {notice && <p className="elevoni-assistant-notice" role="status">{notice}</p>}
        <form className="elevoni-assistant-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder={languageInfo.placeholder} rows={2} aria-label="Type what you are looking for" disabled={busy || listening} />
          <div className="elevoni-assistant-composer-actions">
            <span>{listening ? "Recording…" : "Speak or type"}</span>
            <div>
              <button type="button" className={`elevoni-assistant-record ${listening ? "recording" : ""}`} onClick={listening ? stopRecording : startRecording} disabled={busy} aria-label={listening ? "Stop recording" : "Record a voice message"}>{listening ? <FaStop aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}<span>{listening ? "Stop" : "Speak"}</span></button>
              <button type="submit" className="elevoni-assistant-send" disabled={!input.trim() || busy || listening} aria-label="Send message"><FaPaperPlane aria-hidden="true" /><span>Send</span></button>
            </div>
          </div>
        </form>
        <p className="elevoni-assistant-disclaimer">Check availability, final price and delivery with the seller before paying.</p>
        <p className="elevoni-assistant-attribution">AI by <strong>OpenAI</strong></p>
      </section>
      <section className="elevoni-assistant-request-section"><BuyerRequirementForm url={API} /></section>
    </main>
  );
}
