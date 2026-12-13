// Apni Kalam server: serves the web app and the exam API.
// Plain Node, no npm packages. Runs fully without any API key.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Store, HttpError } from "./lib/store.js";
import { RateLimiter } from "./lib/ratelimit.js";
import { sttEnabled, STT_MODEL, transcribe, contextPrompt } from "./lib/stt.js";
import { ttsEnabled, TTS_MODEL, MAX_TTS_TEXT, synthesize } from "./lib/tts.js";
import { language } from "./public/js/languages.js";
import { parsePaper, questionText } from "./lib/paper.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE =
  process.env.DATA_FILE === "off" ? null : process.env.DATA_FILE || path.join(ROOT, "data", "store.json");

const store = new Store({ file: DATA_FILE, dataKey: process.env.DATA_KEY || null });
if (DATA_FILE && !process.env.DATA_KEY) console.warn("DATA_KEY is not set: the data file is saved unencrypted.");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; " +
    "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}

function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on("data", (chunk) => {
      if (tooBig) return;
      size += chunk.length;
      if (size > limit) {
        tooBig = true;
        chunks.length = 0;
        reject(new HttpError(413, "Request too large."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!tooBig) resolve(Buffer.concat(chunks));
    });
    req.on("error", reject);
  });
}

async function readJson(req, max = 64 * 1024) {
  const buf = await readBody(req, max);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    throw new HttpError(400, "Bad JSON.");
  }
}

// Limits per address. The address is the TCP peer, never a header a client can set.
// Note: a whole exam centre behind one router shares one address, so the general limit is generous.
const MINUTE = 60 * 1000;
const limits = {
  api: new RateLimiter({ max: 1200, windowMs: MINUTE }), // every API call
  // Roll number lookups and joins. A full exam hall behind one router logs in at once, so this is roomy;
  // seat keys (32^8 possibilities) still cannot be guessed at this rate.
  login: new RateLimiter({ max: 300, windowMs: MINUTE }),
  rooms: new RateLimiter({ max: 20, windowMs: 60 * MINUTE }), // teacher rooms created
  practice: new RateLimiter({ max: 30, windowMs: 10 * MINUTE }), // practice rooms created
};
const clientAddress = (req) => String(req.socket.remoteAddress || "");
function limit(name, req) {
  if (!limits[name].take(clientAddress(req))) throw new HttpError(429, "Too many requests from this computer. Wait a minute and try again.");
}

const header = (req, name) => String(req.headers[name] || "");
const sessionOf = (req) => store.sessionForToken(header(req, "x-session-token"));
const roomOf = (req, code) => store.checkPin(code, header(req, "x-room-pin"), clientAddress(req));

async function transcribeAudio(req) {
  const s = sessionOf(req);
  if (!sttEnabled) {
    throw new HttpError(503, "Server speech engine is off: STT_API_KEY is not set. The browser speech engine still works.");
  }
  store.expire(s);
  if (!s.startedAt || s.submittedAt) throw new HttpError(409, "The exam is not running.");
  const audio = await readBody(req, 8 * 1024 * 1024);
  if (audio.length < 1000) return { text: "" };
  try {
    // The question this student is answering, so the speech model expects its words.
    // No prompt: given the question text, Whisper returned pieces of the question on unclear audio,
    // and those were written as the student's answer. Without it, it can only write what it hears.
    const text = await transcribe(audio, header(req, "content-type"), s.lang, "");
    if (process.env.STT_DEBUG) console.log("[stt] " + audio.length + " bytes -> " + JSON.stringify(text));
    return { text };
  } catch (err) {
    console.error("Transcription failed:", err.message);
    throw new HttpError(502, "The speech service did not answer. Try again, or type.");
  }
}

// Natural voice for one short piece of text. Only seats may use it: a student's session
// token, or (before login, while the app asks for the roll number) the code of a real room.
async function speakText(req) {
  if (!ttsEnabled) {
    throw new HttpError(503, "Natural voice is off: TTS_API_KEY is not set. Seats use the laptop's own voices.");
  }
  const body = await readJson(req);
  const text = String(body.text || "").trim();
  if (!text) throw new HttpError(400, "Nothing to say.");
  if (text.length > MAX_TTS_TEXT) throw new HttpError(413, "Too much text at once.");
  if (header(req, "x-session-token")) sessionOf(req);
  else store.room(body.room);
  const lang = language(body.lang) ? body.lang : "en";
  try {
    const clip = await synthesize(text, lang, body.pace);
    return { binary: clip.audio, type: clip.type };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error("Natural voice failed:", err.message);
    throw new HttpError(502, "The voice service did not answer. The laptop's own voice is used instead.");
  }
}

const routes = [
  {
    method: "GET",
    pattern: /^\/api\/health$/,
    run: () => ({
      ok: true,
      stt: sttEnabled,
      sttModel: sttEnabled ? STT_MODEL : null,
      tts: ttsEnabled,
      ttsModel: ttsEnabled ? TTS_MODEL : null,
    }),
  },

  // Teacher and invigilator (everything except creating a room needs the room PIN)
  {
    method: "POST",
    pattern: /^\/api\/rooms$/,
    run: async (req) => {
      limit("rooms", req);
      // An uploaded paper with spoken forms and given data can be larger than an ordinary request.
      return store.createRoom({ ...(await readJson(req, 512 * 1024)), practice: false });
    },
  },
  // How a pasted or uploaded paper is encoded, before the room is created. Nothing is saved.
  {
    method: "POST",
    pattern: /^\/api\/paper-preview$/,
    run: async (req) => {
      const body = await readJson(req, 512 * 1024);
      return parsePaper({ text: body.paperText, lang: body.paperLang || "en", title: body.title });
    },
  },
  { method: "GET", pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})$/, run: (req, m) => store.roomView(roomOf(req, m[1])) },
  {
    method: "GET",
    pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/seats\/(\d{1,3})\/script$/,
    run: (req, m) => store.scriptView(store.sessionAtSeat(roomOf(req, m[1]), Number(m[2]))),
  },
  { method: "GET", pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/scripts$/, run: (req, m) => store.allScripts(roomOf(req, m[1])) },
  // The invigilator starts the exam for every seat in the room at once.
  { method: "POST", pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/start$/, run: (req, m) => store.startRoom(roomOf(req, m[1])) },
  // The invigilator's links for seats from..to, each carrying that seat's key.
  {
    method: "GET",
    pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/seat-keys$/,
    run: (req, m, url) => {
      const room = roomOf(req, m[1]);
      const from = Math.max(1, Number(url.searchParams.get("from")) || 1);
      const to = Math.min(500, from + 99, Number(url.searchParams.get("to")) || from + 3);
      const seats = [];
      for (let seat = from; seat <= to; seat++) seats.push({ seat, key: store.seatKey(room.code, seat) });
      return { seats };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/seats\/(\d{1,3})\/ack$/,
    run: (req, m) => {
      store.ackCall(roomOf(req, m[1]), Number(m[2]));
      return { ok: true };
    },
  },

  // A seat being prepared (room code only: it is printed on every seat and reveals no names).
  { method: "GET", pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/info$/, run: (req, m) => store.roomInfo(store.room(m[1])) },
  // Voice login needs the seat's key too, because the answer says the student's name.
  {
    method: "POST",
    pattern: /^\/api\/rooms\/([A-Za-z0-9]{6})\/lookup$/,
    run: async (req, m) => {
      limit("login", req);
      const room = store.room(m[1]);
      const body = await readJson(req);
      store.checkSeatKey(room, body.seat, body.key);
      return store.lookupStudent(room, body);
    },
  },
  // One-click practice room from the start page: a demo paper (the mixed one, or a subject), no class list.
  {
    method: "POST",
    pattern: /^\/api\/practice$/,
    run: async (req) => {
      limit("practice", req);
      const body = await readJson(req).catch(() => ({}));
      const { code } = store.createRoom({ practice: true, demo: body && body.paper });
      return { room: code, seat: 1, key: store.seatKey(code, 1) };
    },
  },

  // Student
  {
    method: "POST",
    pattern: /^\/api\/join$/,
    run: async (req) => {
      limit("login", req);
      const { token, session } = store.join(await readJson(req));
      return { token, view: store.candidateView(session) };
    },
  },
  { method: "GET", pattern: /^\/api\/me$/, run: (req) => store.candidateView(sessionOf(req)) },
  {
    method: "POST",
    pattern: /^\/api\/event$/,
    run: async (req) => {
      const s = sessionOf(req);
      store.apply(s, await readJson(req));
      return store.candidateView(s);
    },
  },
  { method: "GET", pattern: /^\/api\/me\/script$/, run: (req) => store.scriptView(sessionOf(req)) },
  { method: "POST", pattern: /^\/api\/transcribe$/, run: transcribeAudio },
  { method: "POST", pattern: /^\/api\/speak$/, run: speakText },
];

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return send(res, 400, "Bad request");
  }
  // A null byte (/%00) makes fs throw, so refuse it before it reaches the disk.
  if (rel.includes("\0")) return send(res, 400, "Bad request");
  if (rel === "/" || rel === "") rel = "/index.html";
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, "Forbidden");
  fs.readFile(filePath, (err, data) => {
    if (!err) {
      return send(res, 200, data, {
        "Content-Type": TYPES[path.extname(filePath)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
    }
    if (path.extname(rel)) return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
    // Unknown page paths show the app, never a default server page.
    fs.readFile(path.join(PUBLIC_DIR, "index.html"), (e2, html) =>
      send(res, e2 ? 500 : 200, e2 ? "Server error" : html, { "Content-Type": TYPES[".html"] })
    );
  });
}

// One bad request must never take the server down for every other student.
// Anything that escapes the handler becomes a 400, or a closed socket if a reply already started.
const server = http.createServer(async (req, res) => {
  try {
    await handleRequest(req, res);
  } catch (err) {
    console.error(err);
    if (res.headersSent) res.destroy();
    else send(res, 400, "Bad request");
  }
});

async function handleRequest(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const who = clientAddress(req);
    if (!limits.api.take(who)) {
      return send(res, 429, JSON.stringify({ error: "Too many requests from this computer. Wait a minute and try again." }), {
        "Content-Type": TYPES[".json"],
        "Retry-After": String(limits.api.retryAfter(who)),
      });
    }
    const matches = routes.filter((r) => r.pattern.test(url.pathname));
    const route = matches.find((r) => r.method === req.method);
    if (!route) {
      return sendJson(res, matches.length ? 405 : 404, { error: matches.length ? "Method not allowed." : "Not found." });
    }
    try {
      const data = await route.run(req, url.pathname.match(route.pattern), url);
      if (data && Buffer.isBuffer(data.binary)) {
        return send(res, 200, data.binary, { "Content-Type": data.type, "Cache-Control": "no-store" });
      }
      return sendJson(res, 200, data);
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      return sendJson(res, 500, { error: "Something went wrong on the server." });
    }
  }
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res, url.pathname);
  send(res, 405, "Method not allowed");
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    store.flush();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  });
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    "Apni Kalam running on http://localhost:" +
      PORT +
      (sttEnabled ? " (server speech engine on: " + STT_MODEL + ")" : " (server speech engine off: STT_API_KEY not set; browser speech is used)") +
      (ttsEnabled ? " (natural voice on: " + TTS_MODEL + ")" : " (natural voice off: TTS_API_KEY not set; laptop voices are used)")
  );
});
