// Optional natural voices: Sarvam AI's Bulbul text-to-speech, which speaks all nine answer
// languages with Indian voices. Without TTS_API_KEY the laptop's own voices are used and
// everything else works the same. Seats fall back to the laptop's voice whenever this fails.
import { HttpError } from "./errors.js";

const RAW_KEY = String(process.env.TTS_API_KEY || "").trim();
const KEY = /^(your-key-here|changeme|xxx+)?$/i.test(RAW_KEY) ? "" : RAW_KEY;
const BASE_URL = (process.env.TTS_BASE_URL || "https://api.sarvam.ai").replace(/\/+$/, "");
const SPEAKER = String(process.env.TTS_SPEAKER || "").trim();
// A cost guard: characters sent to the service per hour (cached clips are free).
const MAX_CHARS_PER_HOUR = Number(process.env.TTS_MAX_CHARS_PER_HOUR) || 60000;

export const TTS_MODEL = process.env.TTS_MODEL || "bulbul:v3";
export const ttsEnabled = Boolean(KEY);
export const MAX_TTS_TEXT = 600;

const LOCALES = { en: "en-IN", hi: "hi-IN", bn: "bn-IN", mr: "mr-IN", ta: "ta-IN", te: "te-IN", kn: "kn-IN", ml: "ml-IN", gu: "gu-IN" };

// The same sentences come up again and again ("Is that right? Say yes or no.", every seat's
// questions), so finished clips are kept in memory, most recently used last.
const cache = new Map();
const CACHE_MAX = 400;
let windowStart = 0;
let charsThisHour = 0;

export function audioType(buf) {
  const head = buf.subarray(0, 4).toString("latin1");
  if (head === "RIFF") return "audio/wav";
  if (head === "OggS") return "audio/ogg";
  if (head === "fLaC") return "audio/flac";
  if (head.startsWith("ID3") || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return "application/octet-stream";
}

function budget(chars, now) {
  if (now - windowStart > 3600000) {
    windowStart = now;
    charsThisHour = 0;
  }
  if (charsThisHour + chars > MAX_CHARS_PER_HOUR) {
    throw new HttpError(429, "Natural voice is paused for this hour to limit cost. Seats use the laptop's own voices.");
  }
  charsThisHour += chars;
}

async function post(body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(BASE_URL + "/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": KEY, "Content-Type": "application/json", "User-Agent": "apni-kalam/1.0" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Returns { audio: Buffer, type } for one short piece of text in one language.
export async function synthesize(text, lang, pace = 1, now = Date.now()) {
  const languageCode = LOCALES[lang] || "en-IN";
  const p = Math.min(2, Math.max(0.5, Math.round((Number(pace) || 1) * 20) / 20));
  const key = [languageCode, p, text].join("|");
  if (cache.has(key)) {
    const hit = cache.get(key);
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  budget(text.length, now);

  const body = { text, language_code: languageCode, model: TTS_MODEL, pace: p, enable_preprocessing: true, output_audio_codec: "mp3" };
  if (SPEAKER) body.speaker = SPEAKER;
  // The service has renamed fields before. If it rejects one, adapt once and try again.
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await post(body);
    if (res.ok) {
      const data = await res.json();
      const b64 = Array.isArray(data.audios) ? data.audios[0] : null;
      if (!b64) throw new Error("voice service sent no audio");
      const audio = Buffer.from(b64, "base64");
      const clip = { audio, type: audioType(audio) };
      cache.set(key, clip);
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      return clip;
    }
    const detail = (await res.text()).slice(0, 300);
    if ((res.status === 400 || res.status === 422) && /target_language_code/.test(detail) && body.language_code) {
      body.target_language_code = body.language_code;
      delete body.language_code;
      continue;
    }
    if ((res.status === 400 || res.status === 422) && /output_audio_codec/.test(detail) && body.output_audio_codec) {
      delete body.output_audio_codec;
      continue;
    }
    throw new Error("voice service returned " + res.status + ": " + detail);
  }
  throw new Error("voice service rejected the request");
}
