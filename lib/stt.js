// Optional server speech engine: any OpenAI-compatible /audio/transcriptions API
// (for example Groq or OpenAI Whisper). It only turns audio into text. It never rewrites,
// corrects or adds to what the student said. Without STT_API_KEY the browser's own
// speech engine is used and everything else works the same.

// The placeholder from .env.example counts as no key, so copying that file unedited
// leaves the browser engine in charge instead of a server engine that always fails.
const RAW_KEY = String(process.env.STT_API_KEY || "").trim();
const KEY = /^(your-key-here|changeme|xxx+)?$/i.test(RAW_KEY) ? "" : RAW_KEY;
// Whisper is told the student's language, so a Tamil answer is written in Tamil.
const WHISPER_LANGS = new Set(["en", "hi", "bn", "mr", "ta", "te", "kn", "ml", "gu"]);
const BASE_URL = (process.env.STT_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");

export const STT_MODEL = process.env.STT_MODEL || "whisper-large-v3";
export const sttEnabled = Boolean(KEY);

const EXTENSIONS = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

export async function transcribe(audio, contentType, lang) {
  const mime = String(contentType || "audio/webm").split(";")[0].trim().toLowerCase();
  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime }), "speech." + (EXTENSIONS[mime] || "webm"));
  form.append("model", STT_MODEL);
  form.append("language", WHISPER_LANGS.has(lang) ? lang : "en");
  form.append("response_format", "json");
  form.append("temperature", "0");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(BASE_URL + "/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + KEY, "User-Agent": "apni-kalam/1.0" },
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("speech service returned " + res.status);
    const data = await res.json();
    return String(data.text || "").trim();
  } finally {
    clearTimeout(timer);
  }
}
