// One line of numerical working, the way a student actually says it, made exam-ready.
//   "x squared minus 5 x plus 6 equals 0"     -> x² − 5x + 6 = 0
//   "area equals pi r squared"                 -> Area = πr²       (a word label stays a word)
//   "x equals 2 or x equals 3"                 -> x = 2 or x = 3   (each side read on its own)
//   "therefore x equals 4"                     -> ∴ x = 4
// The maths itself goes through the maths engine, so the same rule holds: it writes exactly what
// was said and never computes, corrects or solves.
//
// Returns one of:
//   { kind: "maths", text, readBack }  write `text`, then speak `readBack` so the student can check it
//   { kind: "ask", ask }               the dictation could mean two things, or stopped halfway: ask, write nothing
//   { kind: "words" }                  this line is words, not maths: write it as ordinary dictation
import { readMaths } from "./maths.js";
import { OPERATORS, THEREFORE, OR_WORDS, OR_READ, THEREFORE_READ } from "./maths-vocab.js";

const norm = (s) => String(s).normalize("NFC").toLowerCase().trim();
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Word boundaries that also work for Hindi (\b does not).
const wordRe = (list) => new RegExp("(?:^|\\s)(" + list.map(escape).join("|") + ")(?=\\s|$)", "u");

const EQUALS = Object.keys(OPERATORS).filter((k) => OPERATORS[k] === "equals" && k !== "=").sort((a, b) => b.length - a.length);
const EQUALS_RE = new RegExp("(?:^|\\s)(" + EQUALS.map(escape).join("|") + ")(?=\\s|$)|=", "u");
const OR_RE = new RegExp("\\s(?:" + OR_WORDS.map(escape).join("|") + ")\\s", "u");
const THEREFORE_RE = wordRe(THEREFORE);
// "plus or minus" contains "or" but is one sign, so it becomes ± before the line is split on "or".
const PM_RE = new RegExp(Object.keys(OPERATORS).filter((k) => OPERATORS[k] === "pm" && k.includes(" ")).map(escape).join("|"), "gu");

// One piece of maths, possibly with a word label in front of "equals".
function readPiece(piece, lang) {
  const r = readMaths(piece, { lang });
  if (r.ok) return r.choices.length ? { kind: "ask", ask: r.choices[0] } : { kind: "maths", text: r.text, readBack: r.readBack };
  if (!r.unknown) return { kind: "ask", ask: r.ask }; // understood as maths, but unfinished: ask
  // Unknown words. If they are all before "equals" and the rest is maths, they are a label: "Area = πr²".
  const eq = EQUALS_RE.exec(piece);
  if (!eq) return { kind: "words" };
  const label = piece.slice(0, eq.index).trim();
  const rest = piece.slice(eq.index + eq[0].length).trim();
  if (!label || /\d/.test(label) || label.split(/\s+/).length > 5) return { kind: "words" };
  const right = readPiece(rest, lang);
  if (right.kind !== "maths") return right.kind === "ask" ? right : { kind: "words" };
  const name = label.charAt(0).toUpperCase() + label.slice(1);
  const said = (READ_EQUALS[lang] || READ_EQUALS.en);
  return { kind: "maths", text: name + " = " + right.text, readBack: name + ", " + said + " " + right.readBack };
}
const READ_EQUALS = { en: "equals", hi: "बराबर" };

export function readWorkingLine(said, lang = "en") {
  let line = norm(said).replace(/[.।]+$/, "").replace(PM_RE, "±");
  if (!line) return { kind: "words" };
  // "therefore" only counts at the very start of the line.
  let therefore = false;
  const t = THEREFORE_RE.exec(line);
  if (t && t.index === 0) {
    therefore = true;
    line = line.slice(t[0].length).replace(/^[\s,]+/, "");
  }
  const pieces = line.split(OR_RE).map((p) => p.trim()).filter(Boolean);
  const read = [];
  for (const piece of pieces) {
    const r = readPiece(piece, lang);
    if (r.kind !== "maths") return r;
    read.push(r);
  }
  const orWord = OR_READ[lang] || OR_READ.en;
  return {
    kind: "maths",
    text: (therefore ? "∴ " : "") + read.map((r) => r.text).join(" " + orWord + " "),
    readBack: (therefore ? (THEREFORE_READ[lang] || THEREFORE_READ.en) + ", " : "") + read.map((r) => r.readBack).join(", " + orWord + ", "),
  };
}

// For reading a stored line back: the maths read-back if it is maths, else the text itself.
export function speakWorking(text, lang = "en") {
  const r = readWorkingLine(String(text).replace(/^∴\s*/, "therefore "), lang);
  return r.kind === "maths" ? r.readBack : text;
}

// A sentence that starts in words and ends in an equation: "Substituting the values, 30 m by 15 m
// is equal to h by 70 m". The words stay words; the longest equation at the end is read as maths.
function wordsThenMaths(said, lang) {
  const ws = String(said).trim().split(/\s+/);
  for (let k = 1; k < ws.length; k++) {
    const r = readWorkingLine(ws.slice(k).join(" "), lang);
    if (r.kind === "ask" && /=|\s(equals|is equal to|बराबर)\s/.test(" " + ws.slice(k).join(" ") + " ")) return r;
    if (r.kind === "maths" && r.text.includes("=")) {
      const lead = ws.slice(0, k).join(" ").replace(/[,:;]+$/, "");
      const words = lead.charAt(0).toUpperCase() + lead.slice(1);
      return { kind: "maths", text: words + ", " + r.text, readBack: words + ", " + r.readBack };
    }
  }
  return { kind: "words" };
}

// What a student says in one go is often several steps: "Height of the tower. 2 is equal to h by
// 70 m. Therefore h is equal to 140 m." Each sentence becomes its own line of working.
export function readWorkingLines(said, lang = "en") {
  return String(said)
    .split(/[.?!।]+(?=\s|$)/)
    .map((p) => p.trim())
    .filter(Boolean)
    // Pressing Space to talk: the speech engine sometimes hears the key's click as the word "Space".
    .map((p) => p.replace(/^space[,]?\s+/i, ""))
    // "Therefore, h is ..." : the comma a speech engine puts after "therefore" is dropped.
    .map((p) => p.replace(/^(\S+),\s+/, (all, w) => (THEREFORE.includes(w.toLowerCase()) ? w + " " : all)))
    .map((sentence) => {
      const r = readWorkingLine(sentence, lang);
      return { said: sentence, ...(r.kind === "words" ? wordsThenMaths(sentence, lang) : r) };
    });
}
