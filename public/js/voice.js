// Speaking and listening.
// Speaker: reads questions and answers aloud, with the exam server's natural Indian voice
//   when it has one, otherwise with the best voice this laptop has (or hands the text to the
//   student's own screen reader).
// BrowserEngine: the browser's built-in speech recognition (Chrome, Edge).
// ServerEngine: records audio and sends it to the server's optional Whisper endpoint.
// NoiseMonitor: notes loud sound near the seat while the student is not speaking.
import { api } from "./api.js";
import { language } from "./languages.js";

function splitForSpeech(text) {
  // Chrome stops long utterances part-way, so speak sentence by sentence.
  return String(text || "")
    .split(/(?<=[.?!।])\s+/)
    .flatMap((s) => (s.length > 220 ? s.match(/.{1,200}(\s|$)/g) || [s] : [s]))
    .map((s) => s.trim())
    .filter(Boolean);
}

const localeOf = (lang) => language(lang)?.locale || "en-IN";

// Joke and sound-effect voices that come with macOS: never for an exam.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph)\b/i;
// Older robotic voices: used only when nothing better speaks the language.
const ROBOTIC = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
// Women's and men's voices, by the names laptops and browsers give them. Among voices of the
// same quality, a woman's voice comes first. (Checked before MALE: "Female" contains "male".)
const FEMALE = /\bfemale\b|^google (हिन्दी|us english)$|samantha|karen|moira|tessa|martha|nicky|veena|lekha|vani\b|kalpana|heera|neerja|swara|aarohi|pallavi|shruti|sapna|sobhana|dhwani|tanishaa|zira|aria|jenny/i;
const MALE = /\bmale\b|rishi|daniel|arthur|aaron|ravi\b|hemant|prabhat|madhur|manohar|valluvar|mohan|gagan|midhun|niranjan|bashkar/i;
// Marathi is written in Devanagari, like Hindi. A laptop with no Marathi voice reads Marathi
// with its Hindi voice: a Hindi accent, but every word is said, so the student can check it.
// Kannada, Tamil, Telugu, Malayalam, Bengali and Gujarati do the same: their scripts line up
// letter for letter with Devanagari, so with no voice of their own the text is spelt in
// Devanagari (toDevanagari) and the Hindi voice says the student's own words.
const SAME_SCRIPT = { mr: ["hi"], hi: ["mr"], kn: ["hi"], ta: ["hi"], te: ["hi"], ml: ["hi"], bn: ["hi"], gu: ["hi"] };
const withSameScript = (lang) => {
  const code = String(lang).toLowerCase();
  return [code, ...(SAME_SCRIPT[code] || [])];
};

// Where each script starts in Unicode. Indian scripts keep the same order of letters, so a
// letter's place in its block is also its Devanagari letter's place (ಕ, க, క, ক are all क).
const BLOCK = { bn: 0x0980, gu: 0x0a80, ta: 0x0b80, te: 0x0c00, kn: 0x0c80, ml: 0x0d00 };
// The places that differ: the short e and o of Kannada, Tamil, Telugu and Malayalam (Hindi has
// only the long ones), and length marks, which have no sound of their own.
const PLACE_FIX = { 0x0e: "\u090f", 0x12: "\u0913", 0x46: "\u0947", 0x4a: "\u094b", 0x55: "", 0x56: "", 0x57: "" };
// Letters written as one sign that Devanagari writes as two: Bengali khanda ta, Malayalam chillus.
const LETTER_FIX = {
  "\u09ce": "\u0924\u094d",
  "\u0d4e": "\u0930\u094d",
  "\u0d7a": "\u0923\u094d",
  "\u0d7b": "\u0928\u094d",
  "\u0d7c": "\u0930\u094d",
  "\u0d7d": "\u0932\u094d",
  "\u0d7e": "\u0933\u094d",
  "\u0d7f": "\u0915\u094d",
};
export function toDevanagari(text, lang) {
  const base = BLOCK[lang];
  if (!base) return String(text);
  let out = "";
  for (const ch of String(text)) {
    const at = ch.codePointAt(0) - base;
    if (LETTER_FIX[ch] !== undefined) out += LETTER_FIX[ch];
    else if (at >= 0 && at < 0x80) out += at in PLACE_FIX ? PLACE_FIX[at] : String.fromCodePoint(0x0900 + at);
    else out += ch;
  }
  return out;
}

// How good a voice is likely to sound for a language. 0 means do not use it. Neural voices
// (Edge's "Natural" ones, macOS "Premium" and "Enhanced" downloads, Chrome's Google voices)
// sound far better than the basic voices a laptop ships with, so they come first.
export function voiceScore(voice, code) {
  const [base, region = ""] = String(voice.lang || "").toLowerCase().replace("_", "-").split("-");
  if (base !== code) return 0;
  const name = String(voice.name || "");
  if (NOVELTY.test(name)) return 0;
  let score = 10;
  if (region === "in") score += 30; // Indian names and places said the Indian way
  else if (code === "en" && region === "gb") score += 4;
  if (/natural|neural/i.test(name)) score += 100;
  else if (/premium/i.test(name)) score += 90;
  else if (/enhanced/i.test(name)) score += 70;
  else if (/\bonline\b/i.test(name)) score += 60;
  else if (/^google\b/i.test(name)) score += 50;
  if (ROBOTIC.test(name)) score -= 8;
  if (FEMALE.test(name)) score += 12;
  else if (MALE.test(name)) score -= 4;
  if (voice.default) score += 1;
  return score;
}

// For the natural voice: the first sentence goes alone so speech starts quickly, then
// sentences in the same language are joined, so there are few requests and fewer pauses.
const CHUNK_MAX = 400;
function joinChunks(pieces) {
  const chunks = [];
  for (const piece of pieces) {
    const last = chunks[chunks.length - 1];
    if (chunks.length > 1 && last.lang === piece.lang && last.text.length + piece.text.length < CHUNK_MAX) {
      last.text += " " + piece.text;
      last.pieces.push(piece);
    } else chunks.push({ text: piece.text, lang: piece.lang, pieces: [piece] });
  }
  return chunks;
}

export class Speaker {
  // lang: the language of the app's own words (English or Hindi). Parts of a message can
  // carry their own language, e.g. a Tamil answer read back inside an English sentence.
  // natural: when the exam server has natural voices, a function giving { token, room } to
  //   prove this is a seat; null otherwise.
  // choice: laptop voices the invigilator picked, by language ({ en: voiceURI }).
  constructor({ lang = "en", rate = 1, screenReader = false, live = null, caption = null, natural = null, choice = {} }) {
    this.lang = lang;
    this.rate = rate;
    this.screenReader = screenReader;
    this.live = live;
    this.caption = caption;
    this.natural = natural;
    this.useNatural = Boolean(natural);
    this.choice = choice;
    this.naturalBrokenUntil = 0;
    this.badVoices = new Set();
    this.clips = new Map();
    this.audio = null;
    this.gen = 0;
    this.busy = false;
    this.stopCurrent = null;
    this.current = null;
    this.available = "speechSynthesis" in window;
    this.voices = this.available ? speechSynthesis.getVoices() : [];
    if (this.available) {
      speechSynthesis.addEventListener?.("voiceschanged", () => (this.voices = speechSynthesis.getVoices()));
    }
  }

  // Chrome loads its voices a moment after the page. Wait for them (briefly) before asking
  // which languages this computer can speak.
  ready(timeout = 1500) {
    if (!this.available || this.voices.length) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        speechSynthesis.removeEventListener?.("voiceschanged", done);
        this.voices = speechSynthesis.getVoices();
        resolve();
      };
      const timer = setTimeout(done, timeout);
      speechSynthesis.addEventListener?.("voiceschanged", done);
    });
  }

  // This laptop's voices for a language, best first. A language with no voice of its own
  // borrows the voices of a language written in the same script (Marathi reads with Hindi).
  voicesFor(lang) {
    for (const code of withSameScript(lang || this.lang)) {
      const list = this.voices
        .map((voice) => ({ voice, score: voiceScore(voice, code) }))
        .filter((x) => x.score > 0 && !this.badVoices.has(x.voice.voiceURI))
        .sort((a, b) => b.score - a.score)
        .map((x) => x.voice);
      if (list.length) return list;
    }
    return [];
  }

  // The voice the invigilator picked for this language (or for the language it borrows from),
  // otherwise the best one.
  voiceFor(lang) {
    const list = this.voicesFor(lang);
    const picked = withSameScript(lang || this.lang).map((code) => this.choice[code]).filter(Boolean);
    return list.find((v) => picked.includes(v.voiceURI)) || list[0] || null;
  }

  naturalOn() {
    return Boolean(this.natural) && this.useNatural && Date.now() > this.naturalBrokenUntil;
  }

  hasVoice(lang) {
    return this.screenReader || this.naturalOn() || Boolean(this.voiceFor(lang));
  }

  get speaking() {
    return this.busy || (this.available && (speechSynthesis.speaking || speechSynthesis.pending));
  }

  cancel() {
    this.gen += 1;
    this.busy = false;
    this.stopCurrent?.();
    if (this.available) speechSynthesis.cancel();
  }

  // parts: a string, or a list of strings and { text, lang } pieces.
  // local: use the laptop's voice even when the natural voice is on (to try a laptop voice).
  speak(parts, { local = false } = {}) {
    const pieces = (Array.isArray(parts) ? parts : [parts])
      .filter(Boolean)
      .flatMap((p) => {
        const piece = typeof p === "string" ? { text: p, lang: this.lang } : p;
        return splitForSpeech(piece.text).map((text) => ({ text, lang: piece.lang || this.lang }));
      });
    const text = pieces.map((p) => p.text).join(" ");
    if (this.caption) this.caption.textContent = text;
    if (this.screenReader || (!this.available && !this.naturalOn())) {
      if (this.live) {
        this.live.textContent = "";
        setTimeout(() => (this.live.textContent = text), 60);
      }
      return Promise.resolve();
    }
    this.cancel();
    if (!pieces.length) return Promise.resolve();
    const gen = this.gen;
    this.busy = true;
    const run = this.naturalOn() && !local ? this.speakNatural(pieces, gen) : this.speakLocal(pieces, gen);
    return run
      .catch(() => {})
      .finally(() => {
        if (gen === this.gen) this.busy = false;
      });
  }

  // The laptop's own voice, one sentence at a time. If a network voice (Chrome's Google
  // voices) fails, for example without internet, the sentence is said again with the next
  // best voice and that voice is not used again.
  async speakLocal(pieces, gen) {
    if (!this.available) return;
    for (const piece of pieces) {
      if (gen !== this.gen) return;
      if ((await this.utter(piece)) === "failed" && gen === this.gen) await this.utter(piece);
    }
  }

  utter(piece) {
    return new Promise((resolve) => {
      const voice = this.voiceFor(piece.lang);
      // A Hindi voice reading Kannada (and so on) is given the same words in Devanagari.
      const voiceLang = voice ? String(voice.lang).toLowerCase().split(/[-_]/)[0] : piece.lang;
      const u = new SpeechSynthesisUtterance(voiceLang === "hi" ? toDevanagari(piece.text, piece.lang) : piece.text);
      if (voice) u.voice = voice;
      // The voice's own locale: a Hindi voice reading Marathi is told it reads Hindi, so the
      // browser does not swap it for a voice that cannot read Devanagari at all.
      u.lang = voice ? String(voice.lang).replace("_", "-") : localeOf(piece.lang);
      u.rate = this.rate;
      this.current = u; // Chrome drops events of utterances that are garbage-collected
      // Chrome sometimes never fires "end". Never let that leave the exam waiting.
      const guard = setTimeout(() => done("done"), 6000 + (piece.text.length * 110) / this.rate);
      const done = (result) => {
        clearTimeout(guard);
        u.onend = u.onerror = null;
        resolve(result);
      };
      u.onend = () => done("done");
      u.onerror = (e) => {
        if (e.error === "interrupted" || e.error === "canceled") return done("stopped");
        if (voice && !voice.localService) {
          this.badVoices.add(voice.voiceURI);
          return done("failed");
        }
        done("done");
      };
      speechSynthesis.resume?.();
      speechSynthesis.speak(u);
    });
  }

  // The exam server's natural voice. All the audio is requested at once and played in
  // order. If anything goes wrong, the rest is said by the laptop's voice and the natural
  // voice rests for a minute: the exam never waits on it.
  async speakNatural(pieces, gen) {
    const chunks = joinChunks(pieces);
    const clips = chunks.map((chunk) => this.clip(chunk));
    clips.forEach((p) => p.catch(() => {}));
    for (let i = 0; i < chunks.length; i++) {
      const url = await clips[i].catch(() => null);
      if (gen !== this.gen) return;
      const played = url ? await this.play(url) : "failed";
      if (gen !== this.gen) return;
      if (played === "failed") {
        this.naturalBrokenUntil = Date.now() + 60000;
        return this.speakLocal(chunks.slice(i).flatMap((c) => c.pieces), gen);
      }
    }
  }

  async clip(chunk) {
    const pace = Math.round(this.rate * 20) / 20;
    const key = chunk.lang + "|" + pace + "|" + chunk.text;
    if (this.clips.has(key)) return this.clips.get(key);
    const { token, room } = this.natural();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { "X-Session-Token": token } : {}) },
        body: JSON.stringify({ text: chunk.text, lang: chunk.lang, pace, room }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("natural voice: " + res.status);
      const url = URL.createObjectURL(await res.blob());
      this.clips.set(key, url);
      if (this.clips.size > 120) {
        const [oldKey, oldUrl] = this.clips.entries().next().value;
        this.clips.delete(oldKey);
        URL.revokeObjectURL(oldUrl);
      }
      return url;
    } finally {
      clearTimeout(timer);
    }
  }

  play(url) {
    return new Promise((resolve) => {
      const audio = this.audio || (this.audio = new Audio());
      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        audio.onended = audio.onerror = null;
        if (this.stopCurrent === stop) this.stopCurrent = null;
        resolve(result);
      };
      const stop = () => {
        audio.pause();
        finish("stopped");
      };
      this.stopCurrent = stop;
      audio.onended = () => finish("done");
      audio.onerror = () => finish("failed");
      audio.src = url;
      audio.play().catch((err) => finish(err && err.name === "AbortError" ? "stopped" : "failed"));
    });
  }
}

const FATAL_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"];

// Below this average confidence, browser speech is treated as unclear and not written.
export const UNCLEAR_BELOW = 0.4;

export class BrowserEngine {
  static supported() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  constructor({ lang }) {
    this.SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.kind = "browser";
    this.active = false;
    this.setLang(lang);
  }

  // Login happens in the instruction language, the exam in the answer language.
  setLang(lang) {
    this.lang = localeOf(lang);
    this.label = "Browser speech engine (" + this.lang + ")";
  }

  start(onInterim) {
    if (this.active) return;
    this.active = true;
    this.holding = true;
    this.finals = [];
    this.scores = []; // the engine's own confidence for each finished piece, 0 to 1
    this.interim = "";
    this.lastError = null;
    this.onInterim = onInterim;
    this.spawn();
  }

  spawn() {
    const rec = new this.SR();
    rec.lang = this.lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    // Events from an engine that was already stopped or replaced are ignored.
    rec.onresult = (event) => {
      if (this.rec !== rec) return;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          this.finals.push(result[0].transcript);
          // Chrome sometimes reports 0 when it has no score; that means "unknown", not "unsure".
          if (result[0].confidence > 0) this.scores.push(result[0].confidence);
        }
        else interim += result[0].transcript;
      }
      this.interim = interim;
      if (this.onInterim) this.onInterim(this.heard());
    };
    rec.onerror = (event) => {
      if (this.rec === rec) this.lastError = event.error;
    };
    rec.onend = () => {
      if (this.rec !== rec) return;
      // Words still waiting to be confirmed are kept, never dropped: they are on screen.
      if (this.interim) this.finals.push(this.interim);
      this.interim = "";
      // Chrome ends recognition after a pause; keep listening while the student is talking.
      if (this.holding && !FATAL_ERRORS.includes(this.lastError)) {
        try {
          this.spawn();
          return;
        } catch {
          /* fall through and finish */
        }
      }
      this.finish();
    };
    this.rec = rec;
    rec.start();
  }

  // True when the engine itself scored what it heard as unclear (mumbling, noise, gibberish).
  // The seat then asks the student to say it again instead of writing guessed words.
  unclear() {
    if (!this.scores.length) return false;
    const average = this.scores.reduce((a, b) => a + b, 0) / this.scores.length;
    return average < UNCLEAR_BELOW;
  }

  heard() {
    return (this.finals.join(" ") + " " + (this.interim || "")).replace(/\s+/g, " ").trim();
  }

  finish() {
    this.active = false;
    const text = this.heard();
    this.rec = null;
    const resolve = this.resolve;
    this.resolve = null;
    if (resolve) resolve(text);
  }

  stop() {
    return new Promise((resolve) => {
      this.holding = false;
      this.resolve = resolve;
      if (!this.active || !this.rec) return this.finish();
      try {
        this.rec.stop();
      } catch {
        this.finish();
      }
      // If the engine never reports that it ended, use what it has heard so far.
      setTimeout(() => {
        if (this.resolve === resolve) this.finish();
      }, 4000);
    });
  }

  // A single press of Space is not speech: throw away whatever was heard.
  cancel() {
    const rec = this.rec;
    this.holding = false;
    this.active = false;
    this.rec = null;
    this.finals = [];
    this.interim = "";
    this.resolve = null;
    try {
      rec?.abort();
    } catch {
      /* already stopped */
    }
  }
}

export class ServerEngine {
  static supported() {
    return typeof window.MediaRecorder !== "undefined";
  }

  constructor({ token, stream }) {
    this.token = token;
    this.stream = stream;
    this.kind = "server";
    this.label = "Server speech engine (Whisper)";
    this.lastError = null;
  }

  setLang() {
    // The server already knows the student's answer language.
  }

  cancel() {
    if (!this.recorder || this.recorder.state === "inactive") return;
    this.recorder.onstop = null;
    this.chunks = [];
    try {
      this.recorder.stop();
    } catch {
      /* already stopped */
    }
  }

  start(onInterim) {
    const types = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
    this.chunks = [];
    this.lastError = null;
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.recorder.ondataavailable = (e) => e.data && e.data.size && this.chunks.push(e.data);
    this.recorder.start();
    this.startedAt = Date.now();
    if (onInterim) onInterim("…");
  }

  stop() {
    return new Promise((resolve, reject) => {
      this.recorder.onstop = async () => {
        const blob = new Blob(this.chunks, { type: this.recorder.mimeType || "audio/webm" });
        if (Date.now() - this.startedAt < 400 || blob.size < 1500) return resolve("");
        try {
          const result = await api("/api/transcribe", { method: "POST", token: this.token, raw: blob, contentType: blob.type });
          resolve(result.text || "");
        } catch (err) {
          reject(err);
        }
      };
      this.recorder.stop();
    });
  }
}

// Watches the microphone level while the student is silent. Sustained loud sound near a seat
// is logged so the invigilator can check the seating. It never records or uploads audio.
export class NoiseMonitor {
  constructor(stream, onNoise) {
    this.stream = stream;
    this.onNoise = onNoise;
    this.paused = false;
    this.samples = [];
    this.baseline = null;
    this.loud = 0;
  }

  start() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      const source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      source.connect(this.analyser);
      this.buffer = new Float32Array(this.analyser.fftSize);
      this.timer = setInterval(() => this.sample(), 250);
    } catch {
      /* the noise check is optional */
    }
  }

  pause(flag) {
    this.paused = flag;
    if (flag) this.loud = 0;
  }

  sample() {
    if (this.paused || !this.analyser) return;
    this.analyser.getFloatTimeDomainData(this.buffer);
    let sum = 0;
    for (let i = 0; i < this.buffer.length; i++) sum += this.buffer[i] * this.buffer[i];
    const rms = Math.sqrt(sum / this.buffer.length);
    if (this.baseline === null) {
      // Learn how quiet the room is during the first 3 seconds.
      this.samples.push(rms);
      if (this.samples.length >= 12) {
        const sorted = this.samples.slice().sort((a, b) => a - b);
        this.baseline = sorted[Math.floor(sorted.length / 2)];
      }
      return;
    }
    const threshold = Math.max(0.02, this.baseline * 4);
    if (rms > threshold) this.loud += 1;
    else {
      this.loud = Math.max(0, this.loud - 1);
      this.baseline = this.baseline * 0.98 + rms * 0.02;
    }
    if (this.loud >= 8) {
      this.loud = 0;
      this.onNoise(Math.min(1, rms));
    }
  }

  stop() {
    clearInterval(this.timer);
    try {
      this.ctx?.close();
    } catch {
      /* already closed */
    }
  }
}
