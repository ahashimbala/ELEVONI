export const ASSISTANT_LANGUAGE_CODES = Object.freeze(["en-NG", "pcm-NG", "ha-NG", "ig-NG", "yo-NG"]);

const DETECTED_LANGUAGE_MAP = Object.freeze({
  en: "en-NG", eng: "en-NG", english: "en-NG",
  pcm: "pcm-NG", "pcm-ng": "pcm-NG", pidgin: "pcm-NG", "nigerian pidgin": "pcm-NG",
  ha: "ha-NG", hau: "ha-NG", hausa: "ha-NG",
  ig: "ig-NG", ibo: "ig-NG", igbo: "ig-NG",
  yo: "yo-NG", yor: "yo-NG", yoruba: "yo-NG",
});

/** Resolve the reply language from ASR language detection while respecting an explicit non-English choice. */
export function resolveAssistantLanguage(detectedLanguage, selectedLanguage = "en-NG", transcript = "") {
  const selected = ASSISTANT_LANGUAGE_CODES.includes(selectedLanguage) ? selectedLanguage : "en-NG";
  const key = String(detectedLanguage || "").trim().toLowerCase().replace(/_/g, "-");
  const detected = DETECTED_LANGUAGE_MAP[key] || DETECTED_LANGUAGE_MAP[key.split("-")[0]] || "";
  const spoken = String(transcript || "").toLowerCase().replace(/[^a-z0-9'\s]/g, " ").replace(/\s+/g, " ").trim();
  const strongPidginMarkers = ["wetin", "abeg", "wahala", "sabi", "no fit", "how far", "make we", "i dey", "you dey", "dem dey", "una dey", "e no dey"];
  const pidginMarkerCount = ["dey", "wan", "fit", "una", "dem", "abi", "na", "go", "am", "sef", "sha"].filter((word) => new RegExp(`\\b${word}\\b`, "i").test(spoken)).length;
  if (selected === "en-NG" && (strongPidginMarkers.some((marker) => spoken.includes(marker)) || pidginMarkerCount >= 2)) return "pcm-NG";
  if (!detected) return selected;
  // A user who explicitly selected a non-English language should not be switched
  // to English just because a few words or a code-switched utterance were heard.
  if (detected === "en-NG" && selected !== "en-NG") return selected;
  // English ASR cannot distinguish Pidgin reliably; preserve the selected Pidgin.
  if (selected === "pcm-NG" && detected === "en-NG") return selected;
  return detected;
}
