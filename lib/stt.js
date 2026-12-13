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

// Context for the speech model: the words it should expect (the question being answered, its
// given data). Whisper uses this only to pick between sounds that are alike ("at rest" or
// "address"); it does not add the prompt to the transcript. At most about 200 words are used.
export function contextPrompt(parts) {
  return parts
    .map((p) => String(p || "").trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 800);
}

export async function transcribe(audio, contentType, lang, prompt = "") {
  const mime = String(contentType || "audio/webm").split(";")[0].trim().toLowerCase();
  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime }), "speech." + (EXTENSIONS[mime] || "webm"));
  form.append("model", STT_MODEL);
  form.append("language", WHISPER_LANGS.has(lang) ? lang : "en");
  // verbose_json gives each piece of speech with the model's own scores, so silence and noise
  // that the model turned into words ("Thank you.", repeated junk) can be dropped.
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  if (prompt) form.append("prompt", prompt);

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
    if (process.env.STT_DEBUG) console.log("[stt] heard " + JSON.stringify(data.text) + " " + JSON.stringify((data.segments || []).map((g) => [g.no_speech_prob?.toFixed(2), g.avg_logprob?.toFixed(2)])));
    return dropPromptEcho(keepSpeech(data), prompt);
  } finally {
    clearTimeout(timer);
  }
}

// Whisper's own rules for "this was not speech": a piece that is probably silence and also
// low-confidence, a very low-confidence piece, or text that repeats itself (a known failure on noise).
export function keepSpeech(data) {
  if (!Array.isArray(data?.segments)) return String(data?.text || "").trim();
  return data.segments
    .filter((seg) => {
      const silent = seg.no_speech_prob > 0.6 && seg.avg_logprob < -1;
      const unsure = seg.avg_logprob < -1.5;
      const looping = seg.compression_ratio > 2.4;
      return !(silent || unsure || looping);
    })
    .map((seg) => String(seg.text || "").trim())
    .filter(Boolean)
    .join(" ");
}

// On silent or unclear audio, Whisper can return its prompt (the question) as if it were heard.
// A transcript made almost entirely of the question's own phrases is that echo, not the student:
// it is dropped, and the seat says it did not hear. A student who reads part of the question and
// then adds their own working keeps it, because their own words break the match.
export function dropPromptEcho(text, prompt) {
  const norm = (t) => String(t || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const said = norm(text);
  const asked = norm(prompt);
  if (said.length < 4 || asked.length < 4) return text;
  const phrases = new Set();
  for (let i = 0; i + 3 <= asked.length; i++) phrases.add(asked.slice(i, i + 3).join(" "));
  let copied = 0;
  const total = said.length - 2;
  for (let i = 0; i < total; i++) if (phrases.has(said.slice(i, i + 3).join(" "))) copied += 1;
  return copied / total >= 0.8 ? "" : text;
}
