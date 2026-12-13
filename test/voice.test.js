import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceScore, Speaker, toDevanagari } from "../public/js/voice.js";

const best = (voices, code) =>
  voices
    .map((v) => ({ v, s: voiceScore(v, code) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)[0]?.v.name;

// What Chrome on a Mac offers, trimmed.
const macChrome = [
  { name: "Rishi", lang: "en-IN", default: true },
  { name: "Albert", lang: "en-US" },
  { name: "Eddy (English (United Kingdom))", lang: "en-GB" },
  { name: "Samantha", lang: "en-US" },
  { name: "Lekha", lang: "hi-IN" },
  { name: "Vani", lang: "ta-IN" },
  { name: "Google US English", lang: "en-US" },
  { name: "Google UK English Female", lang: "en-GB" },
  { name: "Google हिन्दी", lang: "hi-IN" },
];

test("Chrome's Google voices beat the basic voices a laptop ships with", () => {
  assert.equal(best(macChrome, "en"), "Google UK English Female");
  assert.equal(best(macChrome, "hi"), "Google हिन्दी");
  assert.equal(best(macChrome, "ta"), "Vani");
  assert.equal(best(macChrome, "te"), undefined);
});

test("Edge's natural voices and downloaded premium voices come first", () => {
  const edge = [
    { name: "Microsoft Heera - English (India)", lang: "en-IN" },
    { name: "Google UK English Female", lang: "en-GB" },
    { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
    { name: "Microsoft Pallavi Online (Natural) - Tamil (India)", lang: "ta-IN" },
  ];
  assert.equal(best(edge, "en"), "Microsoft Neerja Online (Natural) - English (India)");
  assert.equal(best(edge, "ta"), "Microsoft Pallavi Online (Natural) - Tamil (India)");
  assert.equal(best([...macChrome, { name: "Lekha (Enhanced)", lang: "hi-IN" }], "hi"), "Lekha (Enhanced)");
});

test("joke voices are never used, and voices must match the language", () => {
  assert.equal(voiceScore({ name: "Albert", lang: "en-US" }, "en"), 0);
  assert.equal(voiceScore({ name: "Bad News", lang: "en-US" }, "en"), 0);
  assert.equal(voiceScore({ name: "Lekha", lang: "hi_IN" }, "hi") > 0, true);
  assert.equal(voiceScore({ name: "Lekha", lang: "hi-IN" }, "en"), 0);
});

test("among voices of the same quality, a woman's voice comes first", () => {
  const pairs = [
    ["en", "Google UK English Male", "en-GB", "Google UK English Female", "en-GB"],
    ["hi", "Microsoft Madhur Online (Natural) - Hindi (India)", "hi-IN", "Microsoft Swara Online (Natural) - Hindi (India)", "hi-IN"],
    ["mr", "Microsoft Manohar Online (Natural) - Marathi (India)", "mr-IN", "Microsoft Aarohi Online (Natural) - Marathi (India)", "mr-IN"],
    ["en", "Microsoft Ravi - English (India)", "en-IN", "Microsoft Heera - English (India)", "en-IN"],
  ];
  for (const [code, man, manLang, woman, womanLang] of pairs) {
    assert.equal(best([{ name: man, lang: manLang }, { name: woman, lang: womanLang }], code), woman);
  }
  // A better-sounding voice still beats a basic one.
  const hindi = [{ name: "Lekha", lang: "hi-IN" }, { name: "Microsoft Madhur Online (Natural) - Hindi (India)", lang: "hi-IN" }];
  assert.equal(best(hindi, "hi"), "Microsoft Madhur Online (Natural) - Hindi (India)");
});

// A stand-in for the browser's speech synthesis, with the voices a laptop has.
function fakeBrowser(voices) {
  const spoken = [];
  globalThis.window = globalThis;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    speaking: false,
    pending: false,
    getVoices: () => voices.map((v) => ({ voiceURI: v.name, localService: true, ...v })),
    addEventListener() {},
    cancel() {},
    resume() {},
    speak(u) {
      spoken.push(u);
      setTimeout(() => u.onend?.(), 0);
    },
  };
  return spoken;
}

test("Marathi is read aloud with the Hindi voice when the laptop has no Marathi voice", async () => {
  const spoken = fakeBrowser(macChrome);
  const speaker = new Speaker({ lang: "hi" });
  assert.equal(speaker.hasVoice("mr"), true);
  await speaker.speak(["लिखा गया:", { text: "पाणी जपून वापरा.", lang: "mr" }]);
  const [label, answer] = spoken;
  assert.equal(label.voice.name, "Google हिन्दी");
  assert.equal(answer.text, "पाणी जपून वापरा.");
  assert.equal(answer.voice.name, "Google हिन्दी");
  assert.equal(answer.lang, "hi-IN", "the voice is told the language it actually speaks");
});

test("with no Kannada or Tamil voice, the Hindi voice reads the student's own words in Devanagari", async () => {
  assert.equal(toDevanagari("ಕನ್ನಡ ಪರೀಕ್ಷೆ ಶುರು ಮಾಡಿ", "kn"), "कन्नड परीक्षे शुरु माडि");
  assert.equal(toDevanagari("ಎರಡು ಒಂದು ಬೆಳೆ ಕೊನೆಯ ೧೦", "kn"), "एरडु ओंदु बेळे कोनेय १०", "short e and o, and digits");
  assert.equal(toDevanagari("தமிழ் தேர்வு", "ta"), "तमिऴ् तेर्वु");
  assert.equal(toDevanagari("മലയാളം അവൻ", "ml"), "मलयाळं अवन्", "a Malayalam chillu becomes a full letter");
  assert.equal(toDevanagari("Question 1 ಪ್ರಶ್ನೆ", "kn"), "Question 1 प्रश्ने", "English and numbers stay as they are");
  assert.equal(toDevanagari("नमस्ते", "hi"), "नमस्ते");

  const spoken = fakeBrowser(macChrome);
  const speaker = new Speaker({ lang: "kn" });
  for (const code of ["kn", "ta", "te", "ml", "bn", "gu"]) assert.equal(speaker.hasVoice(code), true, code);
  await speaker.speak(["ಬರೆಯಲಾಗಿದೆ:", { text: "ಸಸ್ಯಗಳು ಆಹಾರ ತಯಾರಿಸುತ್ತವೆ.", lang: "kn" }]);
  assert.deepEqual(spoken.map((u) => u.text), ["बरेयलागिदे:", "सस्यगळु आहार तयारिसुत्तवे."]);
  assert.ok(spoken.every((u) => u.voice.name === "Google हिन्दी" && u.lang === "hi-IN"));
});

test("a real Kannada voice reads Kannada as it is written", async () => {
  const spoken = fakeBrowser([...macChrome, { name: "Soumya", lang: "kn-IN", localService: true }]);
  await new Speaker({ lang: "kn" }).speak("ಶುರು ಮಾಡಿ.");
  assert.equal(spoken[0].text, "ಶುರು ಮಾಡಿ.");
  assert.equal(spoken[0].voice.name, "Soumya");
});

test("a voice picked for Hindi also reads Marathi, and a real Marathi voice wins", () => {
  fakeBrowser(macChrome);
  assert.equal(new Speaker({ lang: "hi", choice: { hi: "Lekha" } }).voiceFor("mr").name, "Lekha");
  fakeBrowser([...macChrome, { name: "Microsoft Aarohi Online (Natural) - Marathi (India)", lang: "mr-IN" }]);
  const speaker = new Speaker({ lang: "hi", choice: { hi: "Lekha" } });
  assert.equal(speaker.voiceFor("mr").name, "Microsoft Aarohi Online (Natural) - Marathi (India)");
  assert.equal(speaker.voiceFor("hi").name, "Lekha");
});

test("the placeholder key from .env.example counts as no key", async () => {
  process.env.TTS_API_KEY = "your-key-here";
  const tts = await import("../lib/tts.js");
  assert.equal(tts.ttsEnabled, false);
});

test("server speech: silence, unsure and looping pieces are dropped", async () => {
  const { keepSpeech } = await import("../lib/stt.js");
  assert.equal(keepSpeech({ text: "plain" }), "plain");
  const data = {
    segments: [
      { text: " Plants make food.", avg_logprob: -0.2, no_speech_prob: 0.01, compression_ratio: 1.2 },
      { text: " Thank you.", avg_logprob: -1.2, no_speech_prob: 0.9, compression_ratio: 1.0 },
      { text: " the the the the the the", avg_logprob: -0.5, no_speech_prob: 0.1, compression_ratio: 3.1 },
      { text: " blorf", avg_logprob: -2.0, no_speech_prob: 0.2, compression_ratio: 1.0 },
    ],
  };
  assert.equal(keepSpeech(data), "Plants make food.");
});

test("the speech model is told the question being answered", async () => {
  const { contextPrompt } = await import("../lib/stt.js");
  assert.equal(contextPrompt(["State Newton's first law of motion.", "", "h = 20 m"]), "State Newton's first law of motion. h = 20 m");
  assert.equal(contextPrompt(["x".repeat(2000)]).length, 800);
});

test("the question echoed back by the speech model is not written as the student's answer", async () => {
  const { dropPromptEcho } = await import("../lib/stt.js");
  const q = "Question 27. Find the zeroes of the quadratic polynomial x² − 5x − 6 and verify the relationship between the zeroes and the coefficients.";
  assert.equal(dropPromptEcho("Find the zeroes of the quadratic polynomial x² – 5x – 6 and verify the relationship.", q), "");
  assert.equal(dropPromptEcho("x square minus 6 x plus x minus 6 equals 0.", q), "x square minus 6 x plus x minus 6 equals 0.");
  assert.equal(dropPromptEcho("The zeroes of the quadratic polynomial are 6 and minus 1.", q), "The zeroes of the quadratic polynomial are 6 and minus 1.");
});
