import crypto from "node:crypto";
import https from "node:https";

const base64url = (value) => Buffer.from(value).toString("base64url");
const fromBase64url = (value) => Buffer.from(String(value || "").replace(/-/g, "+").replace(/_/g, "/"), "base64");

const hmac = (key, value) => crypto.createHmac("sha256", key).update(value).digest();
const hkdfExpand = (prk, info, length) => {
  let previous = Buffer.alloc(0);
  let output = Buffer.alloc(0);
  let counter = 1;
  while (output.length < length) {
    previous = hmac(prk, Buffer.concat([previous, Buffer.from(info), Buffer.from([counter])]));
    output = Buffer.concat([output, previous]);
    counter += 1;
  }
  return output.subarray(0, length);
};
const hkdf = (salt, ikm, info, length) => hkdfExpand(hmac(salt, ikm), info, length);

export function generateVapidKeys() {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const rawPrivateKey = ecdh.getPrivateKey();
  // P-256 private scalars are fixed-width 32-byte values; Node may omit leading zero bytes.
  const privateKey = Buffer.alloc(32);
  rawPrivateKey.copy(privateKey, 32 - rawPrivateKey.length);
  return { publicKey: base64url(ecdh.getPublicKey()), privateKey: base64url(privateKey) };
}

function isValidVapidSubject(subject) {
  if (typeof subject !== "string" || !subject.trim()) return false;
  const value = subject.trim();
  if (value.startsWith("mailto:")) {
    const email = value.slice("mailto:".length);
    const match = email.match(/^([^\s@]+)@([^\s@]+)$/);
    if (!match) return false;
    const domain = match[2].toLowerCase();
    return !["localhost", "example.com", "example.org", "example.net"].includes(domain)
      && !domain.endsWith(".localhost")
      && !domain.endsWith(".local");
  }
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value);
      return Boolean(url.hostname.includes(".")
        && !["localhost", "example.com", "example.org", "example.net"].includes(url.hostname.toLowerCase())
        && !url.hostname.toLowerCase().endsWith(".localhost")
        && !url.hostname.toLowerCase().endsWith(".local"));
    } catch {
      return false;
    }
  }
  return false;
}

function vapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !isValidVapidSubject(subject)) {
    if (subject && !isValidVapidSubject(subject)) {
      throw new Error("VAPID_SUBJECT must be a real mailto: contact email or public HTTPS URL (not a placeholder or localhost)");
    }
    return null;
  }
  const pub = fromBase64url(publicKey);
  const priv = fromBase64url(privateKey);
  if (pub.length !== 65 || priv.length !== 32) throw new Error("VAPID keys must be valid P-256 base64url keys");
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(priv);
  const derivedPublicKey = ecdh.getPublicKey();
  if (!crypto.timingSafeEqual(pub, derivedPublicKey)) throw new Error("VAPID public and private keys do not match");
  return { publicKey, privateKey: priv, publicBytes: pub, subject };
}

export function getVapidConfigurationStatus() {
  const missing = [
    !process.env.VAPID_PUBLIC_KEY && "VAPID_PUBLIC_KEY",
    !process.env.VAPID_PRIVATE_KEY && "VAPID_PRIVATE_KEY",
    !process.env.VAPID_SUBJECT && "VAPID_SUBJECT",
  ].filter(Boolean);
  if (missing.length) return { configured: false, reason: `Missing environment variables: ${missing.join(", ")}` };
  try {
    vapidConfig();
    return { configured: true, reason: "configured" };
  } catch (error) {
    return { configured: false, reason: String(error?.message || "invalid_vapid_config").slice(0, 160) };
  }
}

export function getVapidPublicKey() {
  try { return vapidConfig()?.publicKey || ""; } catch { return ""; }
}

export function createVapidAuthorization(endpoint, config) {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = base64url(JSON.stringify({ aud: audience, exp: now + 12 * 60 * 60, sub: config.subject }));
  const input = `${header}.${claims}`;
  const x = config.publicBytes.subarray(1, 33);
  const y = config.publicBytes.subarray(33, 65);
  const privateKey = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", x: base64url(x), y: base64url(y), d: base64url(config.privateKey) },
    format: "jwk",
  });
  const signature = crypto.sign("sha256", Buffer.from(input), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `vapid t=${input}.${base64url(signature)}, k=${config.publicKey}`;
}

export function encryptPushPayload(subscription, payload, serverPrivateKey = null, salt = null) {
  const uaPublicKey = fromBase64url(subscription.keys?.p256dh);
  const authSecret = fromBase64url(subscription.keys?.auth);
  if (uaPublicKey.length !== 65 || authSecret.length < 16) throw new Error("Invalid push subscription encryption keys");

  const ecdh = crypto.createECDH("prime256v1");
  if (serverPrivateKey) ecdh.setPrivateKey(Buffer.from(serverPrivateKey));
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublicKey);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublicKey, asPublic]);
  const ikm = hkdf(authSecret, sharedSecret, keyInfo, 32);
  const recordSalt = salt ? Buffer.from(salt) : crypto.randomBytes(16);
  if (recordSalt.length !== 16) throw new Error("Push salt must be 16 bytes");
  const prk = hmac(recordSalt, ikm);
  const cek = hkdfExpand(prk, "Content-Encoding: aes128gcm\0", 16);
  const nonce = hkdfExpand(prk, "Content-Encoding: nonce\0", 12);
  const plaintext = Buffer.concat([Buffer.from(typeof payload === "string" ? payload : JSON.stringify(payload)), Buffer.from([2])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);
  return Buffer.concat([recordSalt, rs, Buffer.from([asPublic.length]), asPublic, ciphertext]);
}

export function sendWebPush(subscription, payload) {
  const config = vapidConfig();
  if (!config) return Promise.reject(new Error("Web Push VAPID keys are not configured"));
  const endpoint = new URL(subscription.endpoint);
  const host = endpoint.hostname.toLowerCase();
  const trustedPushHost = host === "fcm.googleapis.com" || host === "push.services.mozilla.com" || host.endsWith(".push.services.mozilla.com") || host === "web.push.apple.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || (endpoint.port && endpoint.port !== "443") || !trustedPushHost) return Promise.reject(new Error("Push endpoint is not an approved browser push service"));
  const body = encryptPushPayload(subscription, payload);
  const authorization = createVapidAuthorization(subscription.endpoint, config);
  return new Promise((resolve, reject) => {
    const request = https.request(endpoint, {
      method: "POST",
      headers: {
        Authorization: authorization,
        TTL: "60",
        Urgency: "normal",
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        "Content-Length": body.length,
      },
      timeout: 10000,
    }, (response) => {
      const chunks = [];
      let received = 0;
      response.on("data", (chunk) => {
        if (received >= 4096) return;
        const buffer = Buffer.from(chunk);
        const remaining = 4096 - received;
        chunks.push(buffer.subarray(0, remaining));
        received += Math.min(buffer.length, remaining);
      });
      response.on("end", () => {
        const responseBody = Buffer.concat(chunks).toString("utf8").replace(/[\r\n\t]+/g, " ").slice(0, 1200);
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve({ statusCode: response.statusCode, endpointHost: endpoint.hostname });
        const error = new Error(`Push service returned HTTP ${response.statusCode}`);
        error.statusCode = response.statusCode;
        error.endpointHost = endpoint.hostname;
        error.responseBody = responseBody;
        reject(error);
      });
    });
    request.on("timeout", () => request.destroy(new Error("Push request timed out")));
    request.on("error", reject);
    request.end(body);
  });
}
