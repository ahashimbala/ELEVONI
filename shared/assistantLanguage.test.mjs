import test from "node:test";
import assert from "node:assert/strict";
import { resolveAssistantLanguage } from "./assistantLanguage.mjs";

test("ASR language codes map to the supported assistant language", () => {
  assert.equal(resolveAssistantLanguage("hau", "en-NG"), "ha-NG");
  assert.equal(resolveAssistantLanguage("ibo", "en-NG"), "ig-NG");
  assert.equal(resolveAssistantLanguage("yor", "en-NG"), "yo-NG");
  assert.equal(resolveAssistantLanguage("eng", "pcm-NG"), "pcm-NG");
});

test("clear Nigerian Pidgin transcription is detected even when ASR labels it English", () => {
  assert.equal(resolveAssistantLanguage("en", "en-NG", "How far, wetin you dey find?"), "pcm-NG");
  assert.equal(resolveAssistantLanguage("en", "en-NG", "Abeg I no fit come today"), "pcm-NG");
});

test("explicit non-English language is preserved when ASR reports English code-switching", () => {
  assert.equal(resolveAssistantLanguage("en", "ha-NG"), "ha-NG");
  assert.equal(resolveAssistantLanguage("unknown", "yo-NG"), "yo-NG");
});

test("unsupported or missing ASR language falls back to the selected language", () => {
  assert.equal(resolveAssistantLanguage("fr", "ig-NG"), "ig-NG");
  assert.equal(resolveAssistantLanguage("", "en-NG"), "en-NG");
});
