import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { generateVapidKeys, encryptPushPayload, createVapidAuthorization, getVapidPublicKey, getVapidConfigurationStatus } from "../services/webPush.js";

const base64url = (buffer) => Buffer.from(buffer).toString("base64url");

test("VAPID key generation returns a P-256 public and private key", () => {
  const keys = generateVapidKeys();
  assert.equal(Buffer.from(keys.publicKey, "base64url").length, 65);
  assert.equal(Buffer.from(keys.privateKey, "base64url").length, 32);
  assert.equal(Buffer.from(keys.publicKey, "base64url")[0], 4);
});

test("Web Push payload encryption builds a decryptable aes128gcm record", () => {
  const subscriber = crypto.createECDH("prime256v1");
  subscriber.generateKeys();
  const auth = crypto.randomBytes(16);
  const subscription = {
    endpoint: "https://fcm.googleapis.com/fcm/send/test",
    keys: { p256dh: base64url(subscriber.getPublicKey()), auth: base64url(auth) },
  };
  const serverKeys = generateVapidKeys();
  const fixedSalt = Buffer.alloc(16, 7);
  const body = encryptPushPayload(subscription, { title: "Order update" }, Buffer.from(serverKeys.privateKey, "base64url"), fixedSalt);
  assert.deepEqual(body.subarray(0, 16), fixedSalt);
  assert.equal(body.readUInt32BE(16), 4096);
  assert.equal(body[20], 65);
  const serverPublicKey = body.subarray(21, 86);
  assert.equal(serverPublicKey[0], 4);
  const ciphertextAndTag = body.subarray(86);

  const hmac = (key, value) => crypto.createHmac("sha256", key).update(value).digest();
  const expand = (prk, info, length) => {
    let previous = Buffer.alloc(0); let output = Buffer.alloc(0); let counter = 1;
    while (output.length < length) {
      previous = hmac(prk, Buffer.concat([previous, Buffer.from(info), Buffer.from([counter++])]));
      output = Buffer.concat([output, previous]);
    }
    return output.subarray(0, length);
  };
  const sharedSecret = subscriber.computeSecret(serverPublicKey);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), subscription.keys.p256dh ? subscriber.getPublicKey() : Buffer.alloc(0), serverPublicKey]);
  const ikm = expand(hmac(auth, sharedSecret), keyInfo, 32);
  const prk = hmac(fixedSalt, ikm);
  const cek = expand(prk, "Content-Encoding: aes128gcm\0", 16);
  const nonce = expand(prk, "Content-Encoding: nonce\0", 12);
  const decipher = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(ciphertextAndTag.subarray(-16));
  const plaintext = Buffer.concat([decipher.update(ciphertextAndTag.subarray(0, -16)), decipher.final()]);
  assert.equal(plaintext.at(-1), 2);
  assert.deepEqual(JSON.parse(plaintext.subarray(0, -1).toString("utf8")), { title: "Order update" });
});

test("VAPID authorization creates a verifiable ES256 signature for the push origin", () => {
  const keys = generateVapidKeys();
  const publicBytes = Buffer.from(keys.publicKey, "base64url");
  const config = { publicKey: keys.publicKey, privateKey: Buffer.from(keys.privateKey, "base64url"), publicBytes, subject: "mailto:test@example.com" };
  const header = createVapidAuthorization("https://fcm.googleapis.com/fcm/send/example", config);
  const match = header.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.ok(match);
  const [encodedHeader, encodedClaims, encodedSignature] = match[1].split(".");
  const claims = JSON.parse(Buffer.from(encodedClaims, "base64url").toString("utf8"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  const x = publicBytes.subarray(1, 33);
  const y = publicBytes.subarray(33, 65);
  const publicKey = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: base64url(x), y: base64url(y) }, format: "jwk" });
  assert.equal(crypto.verify("sha256", Buffer.from(`${encodedHeader}.${encodedClaims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(encodedSignature, "base64url")), true);
});


test("VAPID public key is exposed only when matching keys and a subject are configured", () => {
  const previous = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY, subject: process.env.VAPID_SUBJECT };
  const keys = generateVapidKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  process.env.VAPID_SUBJECT = "mailto:push@test-domain.dev";
  assert.equal(getVapidPublicKey(), keys.publicKey);
  process.env.VAPID_PRIVATE_KEY = generateVapidKeys().privateKey;
  assert.equal(getVapidPublicKey(), "");
  if (previous.publicKey === undefined) delete process.env.VAPID_PUBLIC_KEY; else process.env.VAPID_PUBLIC_KEY = previous.publicKey;
  if (previous.privateKey === undefined) delete process.env.VAPID_PRIVATE_KEY; else process.env.VAPID_PRIVATE_KEY = previous.privateKey;
  if (previous.subject === undefined) delete process.env.VAPID_SUBJECT; else process.env.VAPID_SUBJECT = previous.subject;
});



test("VAPID configuration rejects placeholder and localhost subjects", () => {
  const previous = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY, subject: process.env.VAPID_SUBJECT };
  const keys = generateVapidKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  process.env.VAPID_SUBJECT = "mailto:your-support-email@example.com";
  const status = getVapidConfigurationStatus();
  assert.equal(status.configured, false);
  assert.match(status.reason, /real mailto: contact email or public HTTPS URL/);
  if (previous.publicKey === undefined) delete process.env.VAPID_PUBLIC_KEY; else process.env.VAPID_PUBLIC_KEY = previous.publicKey;
  if (previous.privateKey === undefined) delete process.env.VAPID_PRIVATE_KEY; else process.env.VAPID_PRIVATE_KEY = previous.privateKey;
  if (previous.subject === undefined) delete process.env.VAPID_SUBJECT; else process.env.VAPID_SUBJECT = previous.subject;
});

test("VAPID configuration diagnostics identify missing keys without exposing secrets", () => {
  const previous = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY, subject: process.env.VAPID_SUBJECT };
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  delete process.env.VAPID_SUBJECT;
  const status = getVapidConfigurationStatus();
  assert.equal(status.configured, false);
  assert.match(status.reason, /VAPID_PUBLIC_KEY/);
  assert.match(status.reason, /VAPID_PRIVATE_KEY/);
  assert.match(status.reason, /VAPID_SUBJECT/);
  assert.equal(JSON.stringify(status).includes("PRIVATE_KEY_VALUE"), false);
  if (previous.publicKey === undefined) delete process.env.VAPID_PUBLIC_KEY; else process.env.VAPID_PUBLIC_KEY = previous.publicKey;
  if (previous.privateKey === undefined) delete process.env.VAPID_PRIVATE_KEY; else process.env.VAPID_PRIVATE_KEY = previous.privateKey;
  if (previous.subject === undefined) delete process.env.VAPID_SUBJECT; else process.env.VAPID_SUBJECT = previous.subject;
});
