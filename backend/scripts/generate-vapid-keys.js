import { generateVapidKeys } from "../services/webPush.js";

const keys = generateVapidKeys();
console.log("Add these values to your backend environment (keep the private key secret):\n");
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("Set VAPID_SUBJECT separately to a real contact, e.g. mailto:your-real-email@your-domain.com or https://your-domain.com");
