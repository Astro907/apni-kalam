// All exam state lives here: rooms, seats and each student's event log.
// The answer script is never stored on its own. It is rebuilt from the verified log,
// so what gets printed is exactly what the log proves was said.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { HttpError } from "./errors.js";
import { isSealed, seal, unseal } from "./seal.js";
import {
  SAMPLE_PAPER,
  ROLL_PATTERN,
  compensatoryMinutes,
  parsePaper,
  parseRoster,
  paperLanguageFor,
  paperTitle,
  questionText,
  questionSpoken,
  rollFromSpeech,
  matchRoster,
} from "./paper.js";
import { sha256, genesisHash, linkEvent, verifyChain, verificationCode } from "./chain.js";
import { findEchoes } from "./echo.js";
import { language, instructionLanguage } from "../public/js/languages.js";
import { DEMO_PAPERS } from "./demo-papers.js";

export { HttpError };

const MAX_TEXT = 2000;
const MAX_ROOMS = 1000; // teacher rooms
const MAX_PRACTICE_ROOMS = 300; // practice rooms have their own cap, so they can never crowd out a teacher
const PRACTICE_TTL_MS = 12 * 60 * 60 * 1000;
const NOISE_MIN_GAP_MS = 20000;
const CALL_MIN_GAP_MS = 10000;
const GRACE_MS = 5000;
const PIN_MAX_TRIES = 8;
const PIN_LOCK_MS = 60000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0, O, 1 or I
const SEAT_KEY_LENGTH = 8;

function randomCode(length) {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return code;
}

function randomPin() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}

// Each seat's key: an HMAC of the seat number under a secret only the server knows (one per room).
// The room code is printed on every seat, so it proves nothing. The seat key is only in that seat's
// link, so someone who knows the room code and a roll number still cannot log in at that seat.
// Derived, not stored, so the invigilator can make a link for any seat number.
function deriveSeatKey(salt, seat) {
  const mac = crypto.createHmac("sha256", salt).update("seat/" + seat).digest();
  let key = "";
  for (let i = 0; i < SEAT_KEY_LENGTH; i++) key += CODE_ALPHABET[mac[i] % CODE_ALPHABET.length];
  return key;
}

// The PIN is stored as scrypt(PIN, random salt): a slow hash, so a copied data file cannot be
// turned back into PINs by trying all 1,000,000 of them quickly, and the salt makes every room's
// hash different even for the same PIN. Stored as "scrypt$salt$hash".
function pinHash(pin, salt = crypto.randomBytes(16).toString("hex")) {
  return "scrypt$" + salt + "$" + crypto.scryptSync(String(pin), salt, 32).toString("hex");
}

function pinMatches(stored, code, pin) {
  if (!stored) return false; // practice rooms have no PIN at all
  if (!stored.startsWith("scrypt$")) {
    // A room saved before salting: its old unsalted hash, checked once and then upgraded.
    const given = Buffer.from(sha256("pin/" + code + "/" + pin));
    return given.length === stored.length && crypto.timingSafeEqual(given, Buffer.from(stored));
  }
  const [, salt, hash] = stored.split("$");
  const given = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(given, Buffer.from(hash, "hex"));
}

export function wordCount(text) {
  return String(text)
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

// Each seat hears the questions in a different order. Seats 1 to N are rotations of one
// shuffle, so neighbours never share an order. Seats N+1 to 2N are rotations of the same
// shuffle reversed, which (for 3 or more questions) can never equal any order in the first
// block. Every further pair of blocks uses a fresh shuffle.
export function seatOrder(ids, code, seat) {
  const block = Math.floor((seat - 1) / ids.length);
  const seed = crypto.createHash("sha256").update(code + "/" + Math.floor(block / 2)).digest();
  const shuffled = ids.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = seed[i % seed.length] % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (block % 2 === 1) shuffled.reverse();
  const shift = (seat - 1) % ids.length;
  return shuffled.slice(shift).concat(shuffled.slice(0, shift));
}

function lastTextIndex(items) {
  for (let i = items.length - 1; i >= 0; i--) if (items[i].kind === "text") return i;
  return -1;
}

function lastEventIndex(s, type) {
  for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i].type === type) return i;
  return -1;
}

// Where line n (counted from 1, text only) sits in an answer's items, or -1.
function lineIndex(items, n) {
  let seen = 0;
  for (let i = 0; i < items.length; i++) if (items[i].kind === "text" && ++seen === n) return i;
  return -1;
}

const lineCount = (items) => items.filter((item) => item.kind === "text").length;

// Rebuilds every answer from the log: dictations add text, "para" starts a new paragraph,
// "delete" removes the last sentence (and any paragraph breaks after it).
// A line anywhere in the answer can be changed: "edit" replaces line n, "insert" adds a line
// after line n (0: at the very start), "remove" takes line n out.
export function replayAnswers(session) {
  const answers = Object.fromEntries(session.order.map((q) => [q, []]));
  for (const e of session.events) {
    const items = answers[e.q];
    if (!items) continue;
    if (e.type === "dictate") items.push({ kind: "text", text: e.text });
    else if (e.type === "para") items.push({ kind: "para" });
    else if (e.type === "delete") {
      const idx = lastTextIndex(items);
      if (idx >= 0) items.splice(idx);
    } else if (e.type === "edit") {
      const idx = lineIndex(items, e.line);
      if (idx >= 0) items[idx] = { kind: "text", text: e.text };
    } else if (e.type === "insert") {
      const idx = e.line === 0 ? 0 : lineIndex(items, e.line) + 1;
      if (idx > 0 || e.line === 0) items.splice(idx, 0, { kind: "text", text: e.text });
    } else if (e.type === "remove") {
      const idx = lineIndex(items, e.line);
      if (idx >= 0) items.splice(idx, 1);
    }
  }
  return answers;
}

// steps: a numerical answer keeps every dictation on its own line (one step of working each).
export function toParagraphs(items, steps = false) {
  const paragraphs = [];
  let current = [];
  for (const item of items) {
    if (steps && item.kind === "text") {
      if (current.length) paragraphs.push(current);
      paragraphs.push([item.text]);
      current = [];
    } else if (item.kind === "para") {
      if (current.length) paragraphs.push(current);
      current = [];
    } else current.push(item.text);
  }
  if (current.length) paragraphs.push(current);
  return paragraphs.map((parts) => parts.join(" ").replace(/\s+([.,?!।])/g, "$1"));
}

// Rooms saved by the first version of the app used a different paper shape.
function upgradeRoom(room) {
  if (!room.paper.languages) {
    room.paper = {
      ...room.paper,
      languages: ["en", "hi"],
      questions: room.paper.questions.map((q) => ({ id: q.id, marks: q.marks, text: { en: q.en, hi: q.hi } })),
    };
  }
  room.roster ||= [];
  room.uiLang ||= "en";
  room.practice ||= false;
  room.seatSalt ||= crypto.randomBytes(32).toString("hex");
}

export class Store {
  constructor({ file = null, now = () => Date.now(), dataKey = null } = {}) {
    this.file = file;
    this.dataKey = dataKey; // when set, the data file is saved encrypted
    this.now = now;
    this.rooms = {};
    this.sessions = {};
    this.byToken = {};
    this.pinMisses = new Map(); // "ROOM/address" -> { count, lockedUntil }
    // The live view asks every 3 seconds; after one slow scrypt check, a quick check of the same PIN
    // is enough. Kept in memory only, never saved.
    this.pinSeen = new Map(); // room code -> sha256 of the last correct PIN
    this.load();
  }

  load() {
    if (!this.file || !fs.existsSync(this.file)) return;
    let text = fs.readFileSync(this.file, "utf8");
    if (isSealed(text)) {
      // Stop rather than start empty: starting empty would overwrite the students' answers.
      if (!this.dataKey) throw new Error("The data file is encrypted. Set DATA_KEY in .env to open it.");
      text = unseal(text, this.dataKey); // throws on a wrong key or a changed file
    }
    try {
      const data = JSON.parse(text);
      this.rooms = data.rooms || {};
      this.sessions = data.sessions || {};
      Object.values(this.rooms).forEach(upgradeRoom);
      for (const s of Object.values(this.sessions)) {
        s.uiLang ||= s.lang === "hi" ? "hi" : "en";
        s.paperLang ||= s.lang === "hi" ? "hi" : "en";
        this.byToken[s.tokenHash] = s.id;
      }
    } catch (err) {
      console.error("Could not read saved data, starting empty:", err.message);
    }
  }

  save() {
    if (!this.file) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    if (!this.file) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + ".tmp";
      const json = JSON.stringify({ rooms: this.rooms, sessions: this.sessions });
      fs.writeFileSync(tmp, this.dataKey ? seal(json, this.dataKey) : json);
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error("Could not save data:", err.message);
    }
  }

  iso(ms = this.now()) {
    return new Date(ms).toISOString();
  }

  // ---- Rooms ----

  // Practice rooms (one click from the start page) are removed after 12 hours.
  prune() {
    const cutoff = this.now() - PRACTICE_TTL_MS;
    for (const room of Object.values(this.rooms)) {
      if (!room.practice || Date.parse(room.createdAt) > cutoff) continue;
      for (const id of Object.values(room.seats)) {
        delete this.byToken[this.sessions[id]?.tokenHash];
        delete this.sessions[id];
      }
      delete this.rooms[room.code];
    }
  }

  createRoom(input = {}) {
    this.prune();
    const practice = Boolean(input.practice);
    const sameKind = Object.values(this.rooms).filter((r) => Boolean(r.practice) === practice).length;
    if (sameKind >= (practice ? MAX_PRACTICE_ROOMS : MAX_ROOMS)) {
      throw new HttpError(503, practice ? "Too many practice rooms right now. Try again later." : "Too many rooms on this server. Try again later.");
    }
    const durationMinutes =
      input.durationMinutes === undefined || input.durationMinutes === "" ? 60 : Number(input.durationMinutes);
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 300) {
      throw new HttpError(400, "The exam length must be a whole number of minutes, from 5 to 300.");
    }
    const title = String(input.title || "").trim().slice(0, 100);
    let paper;
    if (String(input.paperText || "").trim()) {
      paper = parsePaper({
        text: input.paperText,
        lang: input.paperLang || "en",
        title,
        durationMinutes,
        languagePaper: Boolean(input.languagePaper),
      });
    } else {
      const demo = Object.hasOwn(DEMO_PAPERS, String(input.demo)) ? DEMO_PAPERS[input.demo] : SAMPLE_PAPER;
      paper = {
        ...demo,
        durationMinutes,
        title: title ? Object.fromEntries(demo.languages.map((l) => [l, title])) : demo.title,
      };
    }
    const roster = parseRoster(input.rosterText || "");

    let code;
    do code = randomCode(6);
    while (this.rooms[code]);
    // A practice room has no invigilator, so it gets no PIN and its live view cannot be opened.
    const pin = practice ? null : randomPin();
    this.rooms[code] = {
      code,
      pinHash: practice ? null : pinHash(pin),
      paper,
      roster,
      uiLang: input.uiLang === "hi" ? "hi" : "en",
      practice,
      // A room the invigilator starts: seats wait at the instructions, then all start on one clock.
      together: !practice && Boolean(input.together),
      startedAt: null,
      endsAt: null,
      createdAt: this.iso(),
      seats: {},
      seatSalt: crypto.randomBytes(32).toString("hex"),
    };
    this.save();
    return { code, pin };
  }

  // One seat's clock starts. In a room the invigilator starts, every seat ends at the room's end
  // time, so a student who joins late does not get extra time.
  startSession(s, room, by) {
    const paper = room.paper;
    const extra = compensatoryMinutes(paper.durationMinutes);
    const now = this.now();
    s.startedAt = this.iso(now);
    s.endsAt = room.together && room.endsAt ? room.endsAt : this.iso(now + (paper.durationMinutes + extra) * 60000);
    this.addEvent(s, "start", { endsAt: s.endsAt, minutes: paper.durationMinutes, extraMinutes: extra, by });
  }

  // The invigilator starts the exam for the whole room: one clock for every seat. Seats already
  // waiting start now; seats that join later start at once, with the same end time.
  startRoom(room) {
    if (!room.together) throw new HttpError(400, "This room's seats start on their own.");
    if (!room.startedAt) {
      const now = this.now();
      const extra = compensatoryMinutes(room.paper.durationMinutes);
      room.startedAt = this.iso(now);
      room.endsAt = this.iso(now + (room.paper.durationMinutes + extra) * 60000);
      for (const s of this.roomSessions(room)) if (!s.startedAt && !s.submittedAt) this.startSession(s, room, "invigilator");
      this.save();
    }
    return { startedAt: room.startedAt, endsAt: room.endsAt };
  }

  room(code) {
    const room = this.rooms[String(code || "").trim().toUpperCase()];
    if (!room) throw new HttpError(404, "No exam room with that code.");
    return room;
  }

  // The PIN is stored only as a hash, compared in constant time, and locked after repeated misses.
  // The lock is per address (`who`), not per room: someone guessing PINs locks out only themselves,
  // never the real invigilator on another computer.
  checkPin(code, pin, who = "") {
    const room = this.room(code);
    const now = this.now();
    const key = room.code + "/" + who;
    const misses = this.pinMisses.get(key);
    if (misses && misses.lockedUntil > now) throw new HttpError(429, "Too many wrong PINs. Try again in a minute.");
    const pinText = String(pin || "");
    const quick = Buffer.from(sha256(room.code + "/" + pinText));
    const seen = this.pinSeen.get(room.code);
    const ok = (seen && crypto.timingSafeEqual(quick, seen)) || pinMatches(room.pinHash, room.code, pinText);
    if (!ok) {
      // A lock that has run out starts the count again from zero.
      const count = (misses && !misses.lockedUntil ? misses.count : 0) + 1;
      if (this.pinMisses.size > 50000) this.pinMisses.clear();
      this.pinMisses.set(key, count >= PIN_MAX_TRIES ? { count: 0, lockedUntil: now + PIN_LOCK_MS } : { count, lockedUntil: 0 });
      throw new HttpError(403, "Wrong PIN for this room.");
    }
    this.pinMisses.delete(key);
    this.pinSeen.set(room.code, quick);
    if (!room.pinHash.startsWith("scrypt$")) {
      room.pinHash = pinHash(pinText);
      this.save();
    }
    return room;
  }

  seatKey(code, seat) {
    return deriveSeatKey(this.room(code).seatSalt, Number(seat));
  }

  // The seat key from the seat's link must match. One message for every failure, so it reveals nothing.
  checkSeatKey(room, seat, key) {
    const n = Number(seat);
    const given = Buffer.from(String(key || "").trim().toUpperCase());
    const ok =
      Number.isInteger(n) && n >= 1 && n <= 500 &&
      given.length === SEAT_KEY_LENGTH &&
      crypto.timingSafeEqual(given, Buffer.from(deriveSeatKey(room.seatSalt, n)));
    if (!ok) throw new HttpError(403, "This seat's link is not valid. Ask the invigilator to prepare the seat again.");
  }

  sessionAtSeat(room, seat) {
    const id = room.seats[seat];
    if (!id) throw new HttpError(404, "Nobody has joined seat " + seat + ".");
    return this.sessions[id];
  }

  // What a seat needs to know before anyone logs in. No names, no PIN.
  roomInfo(room) {
    return {
      code: room.code,
      title: paperTitle(room.paper, room.uiLang),
      uiLang: room.uiLang,
      durationMinutes: room.paper.durationMinutes,
      extraMinutes: compensatoryMinutes(room.paper.durationMinutes),
      questionCount: room.paper.questions.length,
      // A language paper is answered in its own language, so the seat does not ask for one.
      answerLang: room.paper.answerLang || null,
      hasRoster: room.roster.length > 0,
      practice: room.practice,
    };
  }

  // ---- Students ----

  // Voice login: the student says their roll number, the seat asks "is that you?".
  // Typed roll numbers (from the invigilator) are taken as they are.
  lookupStudent(room, input = {}) {
    const heard = input.typed ? String(input.spoken || "").trim().toUpperCase() : rollFromSpeech(input.spoken);
    if (!heard || !ROLL_PATTERN.test(heard)) throw new HttpError(400, "I could not hear a roll number.");
    if (!room.roster.length) return { roll: heard, name: "", lang: null, known: false };
    const entry = matchRoster(room.roster, heard);
    if (!entry) throw new HttpError(404, "That roll number is not on the list for this room.");
    return { roll: entry.roll, name: entry.name, lang: entry.lang, known: true };
  }

  join(input = {}) {
    const room = this.room(input.room);
    const seat = Number(input.seat);
    if (!Number.isInteger(seat) || seat < 1 || seat > 500) {
      throw new HttpError(400, "Seat must be a number from 1 to 500.");
    }
    this.checkSeatKey(room, seat, input.key);
    let roll = String(input.roll || "").trim();
    if (!ROLL_PATTERN.test(roll)) {
      throw new HttpError(400, "Roll number can use letters, numbers, / and - (up to 30 characters).");
    }
    let name = String(input.name || "").trim().slice(0, 60);
    let lang = language(input.lang) ? input.lang : "en";
    if (room.roster.length) {
      const entry = room.roster.find((r) => r.roll.toUpperCase() === roll.toUpperCase());
      if (!entry) throw new HttpError(404, "That roll number is not on the list for this room.");
      roll = entry.roll;
      name = entry.name;
      lang = entry.lang;
    }
    const token = crypto.randomBytes(24).toString("hex");

    for (const [otherSeat, id] of Object.entries(room.seats)) {
      const other = this.sessions[id];
      if (other.roll.toUpperCase() === roll.toUpperCase() && Number(otherSeat) !== seat) {
        // Never say which seat: that would tell a stranger where a student is sitting.
        throw new HttpError(409, "That roll number is already logged in at another seat. Please call the invigilator.");
      }
    }

    const existingId = room.seats[seat];
    if (existingId) {
      // Same student coming back (browser closed, device swapped): issue a new token,
      // which also cuts off the old device.
      const s = this.sessions[existingId];
      if (s.roll.toUpperCase() !== roll.toUpperCase()) {
        throw new HttpError(409, "This seat is already taken by another student. Please call the invigilator.");
      }
      delete this.byToken[s.tokenHash];
      s.tokenHash = sha256(token);
      this.byToken[s.tokenHash] = s.id;
      this.addEvent(s, "rejoin", {});
      this.save();
      return { token, session: s };
    }

    // The seat says which languages it can read aloud. Without that list, assume all of them.
    // A language paper (English, Hindi, Kannada...) is answered in that language, whatever the
    // student's own language: a Kannada student taking the English paper is heard in English.
    // The screen is always in the student's own language. Only the voice falls back: on a laptop
    // with no Kannada voice, the question shows in Kannada and is read aloud in English.
    if (room.paper.answerLang) lang = room.paper.answerLang;
    const speaks = Array.isArray(input.speaks) ? input.speaks.filter((code) => language(code)) : null;
    const canSpeak = (code) => !speaks || speaks.includes(code);
    const uiLang = instructionLanguage(lang, room.uiLang, canSpeak);
    const ids = room.paper.questions.map((q) => q.id);
    const s = {
      id: crypto.randomBytes(8).toString("hex"),
      tokenHash: sha256(token),
      room: room.code,
      seat,
      roll,
      name,
      lang,
      uiLang,
      screenLang: instructionLanguage(lang, room.uiLang),
      paperLang: paperLanguageFor(room.paper, lang, uiLang),
      readLang: paperLanguageFor(room.paper, lang, uiLang, canSpeak),
      order: seatOrder(ids, room.code, seat),
      events: [],
      current: null,
      startedAt: null,
      endsAt: null,
      submittedAt: null,
      submitReason: null,
      lastNoiseAt: 0,
      lastCallAt: 0,
    };
    s.current = s.order[0];
    this.sessions[s.id] = s;
    this.byToken[s.tokenHash] = s.id;
    room.seats[seat] = s.id;
    this.addEvent(s, "join", { seat, roll, lang, order: s.order });
    this.save();
    return { token, session: s };
  }

  sessionForToken(token) {
    const id = this.byToken[sha256(String(token || ""))];
    const s = id && this.sessions[id];
    if (!s) throw new HttpError(401, "Exam session not found. Ask the invigilator to prepare this seat again.");
    return s;
  }

  addEvent(s, type, data = {}) {
    const prev = s.events.length ? s.events[s.events.length - 1].hash : genesisHash(s.id);
    const event = linkEvent(prev, { i: s.events.length, t: this.iso(), type, ...data });
    s.events.push(event);
    return event;
  }

  // The server clock decides when time is up, whatever the student's device says.
  expire(s) {
    if (s.startedAt && !s.submittedAt && this.now() > Date.parse(s.endsAt) + GRACE_MS) {
      s.submittedAt = this.iso();
      s.submitReason = "time";
      this.addEvent(s, "submit", { reason: "time" });
      this.save();
    }
  }

  // The invigilator went to a student who called. Logged in that student's record.
  ackCall(room, seat) {
    const s = this.sessionAtSeat(room, seat);
    if (lastEventIndex(s, "call") > lastEventIndex(s, "ack")) {
      this.addEvent(s, "ack", { by: "invigilator" });
      this.save();
    }
  }

  apply(s, input = {}) {
    this.expire(s);
    const type = String(input.type || "");
    const q = input.q;
    const now = this.now();

    const needQuestion = () => {
      if (!s.order.includes(q)) throw new HttpError(400, "Unknown question.");
    };
    const needRunning = () => {
      if (!s.startedAt) throw new HttpError(409, "The exam has not started yet.");
      if (s.submittedAt) {
        throw new HttpError(
          409,
          s.submitReason === "time" ? "Time is over. Your answers were submitted." : "This exam is already submitted."
        );
      }
    };
    const needOpen = () => {
      if (s.submittedAt) throw new HttpError(409, "This exam is already submitted.");
    };

    switch (type) {
      case "start": {
        needOpen();
        const room = this.rooms[s.room];
        if (room.together && !room.startedAt) throw new HttpError(409, "The invigilator has not started the exam yet.");
        if (!s.startedAt) this.startSession(s, room, room.together ? "invigilator" : "student");
        break;
      }
      case "dictate": {
        needRunning();
        needQuestion();
        const text = String(input.text || "").trim();
        if (!text) throw new HttpError(400, "Nothing to write.");
        if (text.length > MAX_TEXT) {
          throw new HttpError(400, "That was too long to save in one go. Please say it in shorter parts.");
        }
        this.addEvent(s, "dictate", { q, text, via: input.via === "typed" ? "typed" : "voice" });
        break;
      }
      case "para": {
        needRunning();
        needQuestion();
        const items = replayAnswers(s)[q];
        if (items.length && items[items.length - 1].kind === "text") this.addEvent(s, "para", { q });
        break;
      }
      case "delete": {
        needRunning();
        needQuestion();
        const items = replayAnswers(s)[q];
        const idx = lastTextIndex(items);
        if (idx < 0) throw new HttpError(409, "Nothing to delete.");
        this.addEvent(s, "delete", { q, text: items[idx].text });
        break;
      }
      // Changing a line in the middle of an answer. The log keeps what the line said before,
      // so the examiner can see every correction.
      case "edit":
      case "insert":
      case "remove": {
        needRunning();
        needQuestion();
        const items = replayAnswers(s)[q];
        const line = Number(input.line);
        const lowest = type === "insert" ? 0 : 1;
        if (!Number.isInteger(line) || line < lowest || line > lineCount(items)) {
          throw new HttpError(409, "There is no line " + input.line + " in this answer.");
        }
        if (type === "remove") {
          this.addEvent(s, "remove", { q, line, text: items[lineIndex(items, line)].text });
          break;
        }
        const text = String(input.text || "").trim();
        if (!text) throw new HttpError(400, "Nothing to write.");
        if (text.length > MAX_TEXT) {
          throw new HttpError(400, "That was too long to save in one go. Please say it in shorter parts.");
        }
        const via = input.via === "typed" ? "typed" : "voice";
        if (type === "edit") this.addEvent(s, "edit", { q, line, text, was: items[lineIndex(items, line)].text, via });
        else this.addEvent(s, "insert", { q, line, text, via });
        break;
      }
      case "nav": {
        needRunning();
        needQuestion();
        if (s.current !== q) {
          s.current = q;
          this.addEvent(s, "nav", { q });
        }
        break;
      }
      case "noise": {
        needRunning();
        if (now - s.lastNoiseAt < NOISE_MIN_GAP_MS) break;
        s.lastNoiseAt = now;
        const level = Math.max(0, Math.min(1, Number(input.level) || 0));
        this.addEvent(s, "noise", { level: Math.round(level * 1000) / 1000 });
        break;
      }
      case "focus": {
        needRunning();
        this.addEvent(s, "focus", { state: input.state === "visible" ? "visible" : "hidden" });
        break;
      }
      case "check": {
        // What this computer can do: a working microphone, a voice for the answer language.
        needOpen();
        const engine = ["browser", "server"].includes(input.engine) ? input.engine : "none";
        this.addEvent(s, "check", { mic: Boolean(input.mic), voice: Boolean(input.voice), engine });
        break;
      }
      case "call": {
        needOpen();
        if (now - (s.lastCallAt || 0) < CALL_MIN_GAP_MS) break;
        s.lastCallAt = now;
        this.addEvent(s, "call", {});
        break;
      }
      case "submit": {
        if (!s.startedAt) throw new HttpError(409, "The exam has not started yet.");
        if (!s.submittedAt) {
          s.submittedAt = this.iso(now);
          s.submitReason = input.auto ? "time" : "student";
          this.addEvent(s, "submit", { reason: s.submitReason });
        }
        break;
      }
      default:
        throw new HttpError(400, "Unknown action.");
    }
    this.save();
  }

  // ---- Views ----

  candidateView(s) {
    this.expire(s);
    const room = this.rooms[s.room];
    const paper = room.paper;
    const started = Boolean(s.startedAt);
    // The language the questions are read aloud in (it differs from the screen's only when this
    // seat has no voice for the student's language).
    const read = s.readLang || s.paperLang;
    return {
      room: s.room,
      seat: s.seat,
      roll: s.roll,
      name: s.name,
      lang: s.lang,
      uiLang: s.uiLang,
      screenLang: s.screenLang || s.uiLang,
      paperLang: s.paperLang,
      readLang: read,
      langFromPaper: Boolean(paper.answerLang),
      practice: room.practice,
      waitingForStart: Boolean(room.together && !room.startedAt),
      title: paperTitle(paper, s.paperLang),
      spokenTitle: paperTitle(paper, read),
      durationMinutes: paper.durationMinutes,
      extraMinutes: compensatoryMinutes(paper.durationMinutes),
      count: s.order.length,
      startedAt: s.startedAt,
      endsAt: s.endsAt,
      submittedAt: s.submittedAt,
      submitReason: s.submitReason,
      serverNow: this.iso(),
      current: s.current,
      // Questions are only sent once the exam has started.
      questions: started
        ? s.order.map((id, i) => {
            const q = paper.questions.find((x) => x.id === id);
            const text = questionText(q, s.paperLang);
            // What is read aloud: the paper's spoken form if it has one, in the language this seat can say.
            const said = questionSpoken(q, read);
            return {
              id,
              number: i + 1,
              marks: q.marks,
              text,
              spoken: said === text ? undefined : said,
              answerType: q.answerType || "text",
              // A ready-made paper can say its values in each language ({ en, hi }); an uploaded one says them once.
              given: (q.given || []).map((g) => ({
                kind: g.kind,
                text: g.text,
                spoken: typeof g.spoken === "object" ? g.spoken[read] || g.spoken.en || g.text : g.spoken,
              })),
            };
          })
        : [],
      answers: started ? replayAnswers(s) : {},
    };
  }

  roomSessions(room) {
    return Object.values(room.seats)
      .map((id) => this.sessions[id])
      .sort((a, b) => a.seat - b.seat);
  }

  roomView(room) {
    const sessions = this.roomSessions(room);
    sessions.forEach((s) => this.expire(s));
    const seated = new Set(sessions.map((s) => s.roll.toUpperCase()));
    return {
      code: room.code,
      title: paperTitle(room.paper, room.uiLang),
      durationMinutes: room.paper.durationMinutes,
      extraMinutes: compensatoryMinutes(room.paper.durationMinutes),
      questionCount: room.paper.questions.length,
      uiLang: room.uiLang,
      practice: room.practice,
      together: Boolean(room.together),
      startedAt: room.startedAt || null,
      endsAt: room.endsAt || null,
      rosterSize: room.roster.length,
      waiting: room.roster.filter((r) => !seated.has(r.roll.toUpperCase())),
      seats: sessions.map((s) => this.seatSummary(room, s)),
      flags: this.flagsFor(room),
      serverNow: this.iso(),
    };
  }

  seatSummary(room, s) {
    const answers = replayAnswers(s);
    const chain = verifyChain(s.id, s.events);
    const texts = Object.values(answers).flatMap((items) => items.filter((i) => i.kind === "text"));
    const count = (type, test) => s.events.filter((e) => e.type === type && (!test || test(e))).length;
    const paperIds = room.paper.questions.map((q) => q.id);
    const last = s.events[s.events.length - 1];
    const callIndex = lastEventIndex(s, "call");
    const checkIndex = lastEventIndex(s, "check");
    const check = checkIndex >= 0 ? s.events[checkIndex] : null;
    return {
      seat: s.seat,
      roll: s.roll,
      name: s.name,
      lang: s.lang,
      langName: language(s.lang)?.name || s.lang,
      status: s.submittedAt ? "submitted" : s.startedAt ? "writing" : "joined",
      order: s.order.map((id) => paperIds.indexOf(id) + 1),
      currentNumber: s.order.indexOf(s.current) + 1,
      answered: Object.values(answers).filter((items) => items.some((i) => i.kind === "text")).length,
      total: s.order.length,
      words: texts.reduce((n, i) => n + wordCount(i.text), 0),
      spoken: count("dictate", (e) => e.via === "voice"),
      typed: count("dictate", (e) => e.via === "typed"),
      deletions: count("delete"),
      noise: count("noise"),
      leftScreen: count("focus", (e) => e.state === "hidden"),
      calling: callIndex > lastEventIndex(s, "ack"),
      calledAt: callIndex >= 0 ? s.events[callIndex].t : null,
      calls: count("call"),
      // Logging in again at the same seat (closed browser, swapped laptop). Normal once; more is worth a look.
      rejoins: count("rejoin"),
      check: check ? { mic: check.mic, voice: check.voice, engine: check.engine } : null,
      events: s.events.length,
      logOk: chain.ok,
      code: verificationCode(chain.head),
      lastActivity: last ? last.t : null,
      startedAt: s.startedAt,
      endsAt: s.endsAt,
      submittedAt: s.submittedAt,
    };
  }

  // Runs the copy-by-ear check over everything said in the room, including sentences later deleted:
  // what matters is what was said out loud.
  flagsFor(room) {
    const paperTexts = room.paper.questions.flatMap((q) => Object.values(q.text));
    const seats = this.roomSessions(room).map((s) => ({
      seat: s.seat,
      dictations: s.events.filter((e) => e.type === "dictate").map((e) => ({ t: e.t, text: e.text })),
    }));
    return findEchoes(seats, paperTexts);
  }

  scriptView(s) {
    this.expire(s);
    const room = this.rooms[s.room];
    const paper = room.paper;
    const answers = replayAnswers(s);
    const chain = verifyChain(s.id, s.events);
    const count = (type, test) => s.events.filter((e) => e.type === type && (!test || test(e))).length;
    const questions = paper.questions.map((q, i) => {
      const paragraphs = toParagraphs(answers[q.id] || [], q.answerType === "numerical");
      return {
        number: i + 1,
        askedAs: s.order.indexOf(q.id) + 1,
        marks: q.marks,
        text: questionText(q, s.paperLang),
        answerType: q.answerType || "text",
        given: (q.given || []).map((g) => g.text),
        paragraphs,
        words: paragraphs.reduce((n, p) => n + wordCount(p), 0),
      };
    });
    return {
      title: paperTitle(paper, s.paperLang),
      room: s.room,
      seat: s.seat,
      roll: s.roll,
      name: s.name,
      lang: s.lang,
      langName: language(s.lang)?.name || s.lang,
      paperLang: s.paperLang,
      durationMinutes: paper.durationMinutes,
      extraMinutes: compensatoryMinutes(paper.durationMinutes),
      startedAt: s.startedAt,
      endsAt: s.endsAt,
      submittedAt: s.submittedAt,
      submitReason: s.submitReason,
      questions,
      totalWords: questions.reduce((n, q) => n + q.words, 0),
      integrity: {
        ok: chain.ok,
        brokenAt: chain.brokenAt,
        events: chain.count,
        head: chain.head,
        code: verificationCode(chain.head),
        spoken: count("dictate", (e) => e.via === "voice"),
        typed: count("dictate", (e) => e.via === "typed"),
        deletions: count("delete") + count("remove"),
        corrections: count("edit") + count("insert"),
        noise: count("noise"),
        leftScreen: count("focus", (e) => e.state === "hidden"),
        calls: count("call"),
      },
      flags: this.flagsFor(room).filter((f) => f.sourceSeat === s.seat || f.echoSeat === s.seat),
      generatedAt: this.iso(),
    };
  }

  allScripts(room) {
    return this.roomSessions(room).map((s) => this.scriptView(s));
  }
}
