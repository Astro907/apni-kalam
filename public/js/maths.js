// Apni Kalam maths engine (foundation): one spoken line of maths becomes typeset maths and a
// spoken read-back. Shared by the seat and the server, like languages.js.
//
// The rule that makes it exam-legal: it NEVER computes, corrects or solves. It writes exactly what
// the student said. "two plus two equals five" is written 2 + 2 = 5. When the dictation can be read
// two ways, it asks which one was meant; it never asks about the maths itself.
//
// Steps: words -> tokens (using maths-vocab.js) -> a tree (the grammar below) -> three outputs:
//   latex     for typesetting
//   text      plain Unicode for the printed script (30 × ½ = 15)
//   readBack  words the seat speaks so the student can confirm
import {
  OPERATORS, NUMBER_WORDS, SCALE_WORDS, SPECIAL_NUMBERS, PLUS_HALF, FRACTION_WORDS,
  POINT_WORDS, NUMBER_AND, FILLERS, READ_BACK, QUESTIONS, UNITS, PER_WORDS, UNIT_NAMES, CONSTANTS, CAPITAL_WORDS, TWO_LETTER_WORDS, UNIT_AFTER_NUMBER, TRIG, TRIG_READ, BARE_ROOT, GREEK_READ, INTEGRAL_WORDS, LIMIT_WORDS, TENDS_WORDS, INFINITY_WORDS,
} from "./maths-vocab.js";

// Unicode has two ways to write some Hindi letters (ढ़ as one character or as ढ + dot).
// NFC plus lower case makes the student's words and the vocabulary's words compare equal.
const norm = (s) => String(s).normalize("NFC").toLowerCase();
const keyed = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [norm(k), v]));
const OPS = keyed(OPERATORS);
const NUMS = keyed(NUMBER_WORDS);
const SCALES = keyed(SCALE_WORDS);
const SPECIAL = keyed(SPECIAL_NUMBERS);
const FRACS = keyed(FRACTION_WORDS);
const HALF_PREFIX = new Set(PLUS_HALF.map(norm));
const POINT = new Set(POINT_WORDS.map(norm));
const AND = new Set(NUMBER_AND.map(norm));
const SKIP = new Set(FILLERS.map(norm));
const UNIT = keyed(UNITS);
const PER = new Set(PER_WORDS.map(norm));
const CONST = keyed(CONSTANTS);
const CAPITAL = new Set(CAPITAL_WORDS.map(norm));
const REAL_WORDS = new Set(TWO_LETTER_WORDS.map(norm));
const PHRASES = [...Object.keys(OPS), ...Object.keys(FRACS), ...Object.keys(UNIT)];
const LONGEST = Math.max(...PHRASES.map((p) => p.split(" ").length));

// ---- 1. Words to tokens ----

// Splits symbols away from words ("1/2" -> "1 / 2", "x²" -> "x squared"), but keeps decimals ("3.5").
function words(text) {
  return norm(text)
    // Speech engines hear "limit x tends to" as "limit extends to". Only right after "limit".
    .replace(/\b(limit|lim)\s+extends\s+to\b/g, "$1 x tends to")
    .replace(/²/g, " squared ")
    .replace(/³/g, " cubed ")
    .replace(/π/g, " π ")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d)([a-z])(?![a-z])/g, "$1 $2") // a speech engine writes "2x"; the student said 2 x
    .replace(/\b(\d+)([abcpqrxyz]{2,3})\b/g, (m, n, ls) => n + " " + [...ls].join(" ")) // "2xy" is 2 x y; units like "kg" or "cm" are left alone
    .replace(/([+\-−±×*÷/=^()√])/g, " $1 ")
    .replace(/(\d)\.(?=\d)/g, "$1\u0000") // protect decimal points
    .replace(/[.,?!;:।]/g, " ")
    .replace(/\u0000/g, ".")
    .split(/\s+/)
    .filter(Boolean);
}

// The longest vocabulary phrase starting at word i, if any.
function phraseAt(ws, i) {
  for (let len = Math.min(LONGEST, ws.length - i); len >= 1; len--) {
    const phrase = ws.slice(i, i + len).join(" ");
    if (OPS[phrase] !== undefined || FRACS[phrase] !== undefined || UNIT[phrase] !== undefined) return { phrase, len };
  }
  return null;
}

const isNumberWord = (w) => NUMS[w] !== undefined || SCALES[w] !== undefined;
const isDigit = (w) => NUMS[w] !== undefined && NUMS[w] <= 9;

// Reads number words by place value ("two hundred and five" -> "205"). This is reading a number,
// not arithmetic on the student's maths. Stops where a second number would begin ("five thirty"),
// so the parser can ask about two numbers in a row instead of guessing.
function readNumber(ws, i) {
  let total = 0;
  let current = 0;
  let used = 0;
  let any = false;
  while (i + used < ws.length) {
    const w = ws[i + used];
    if (NUMS[w] !== undefined) {
      const v = NUMS[w];
      const fits = !any || current % 100 === 0 || (current % 10 === 0 && current % 100 >= 20 && v < 10);
      if (!fits) break;
      current += v;
    } else if (SCALES[w] !== undefined) {
      const scale = SCALES[w];
      if (scale === 100) {
        if (current >= 100) break;
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * scale;
        current = 0;
      }
    } else if (AND.has(w) && any && NUMS[ws[i + used + 1]] !== undefined && current % 100 === 0) {
      used += 1;
      continue;
    } else break;
    any = true;
    used += 1;
  }
  let value = String(total + current);
  // "point one four": each digit after the point is written as said.
  if (POINT.has(ws[i + used]) && (isDigit(ws[i + used + 1]) || /^\d+$/.test(ws[i + used + 1] || ""))) {
    used += 1;
    let decimals = "";
    while (i + used < ws.length && (isDigit(ws[i + used]) || /^\d+$/.test(ws[i + used]))) {
      decimals += isDigit(ws[i + used]) ? String(NUMS[ws[i + used]]) : ws[i + used];
      used += 1;
    }
    value += "." + decimals;
  }
  return { value, used };
}

export function tokenize(text) {
  const ws = words(text);
  const tokens = [];
  const unknown = [];
  let i = 0;
  let calculus = false; // set once the line says integral, limit or d by d x
  const letter = (x) => /^[a-z]$/.test(x || "");
  while (i < ws.length) {
    const w = ws[i];
    // A bare "bracket" (not "open bracket" or "bracket close"): students say "bracket ... bracket".
    // The first one opens; once one is open, the next one closes it.
    if ((w === "bracket" || w === "brackets") && !["open", "close"].includes(ws[i - 1]) && !["open", "close"].includes(ws[i + 1])) {
      const depth = tokens.filter((t) => t.k === "open").length - tokens.filter((t) => t.k === "close").length;
      tokens.push({ k: depth > 0 ? "close" : "open" });
      i += 1;
      continue;
    }
    // ---- Calculus. "d y by d x" is dy/dx; "d by d x" is d/dx; "d x" after an integral ends it.
    if (w === "d" && letter(ws[i + 1]) && ws[i + 2] === "by" && ws[i + 3] === "d" && letter(ws[i + 4])) {
      tokens.push({ k: "var", v: "d" + ws[i + 1] + "/d" + ws[i + 4] });
      calculus = true;
      i += 5;
      continue;
    }
    if (w === "d" && ws[i + 1] === "by" && ((ws[i + 2] === "d" && letter(ws[i + 3])) || /^d[a-z]$/.test(ws[i + 2] || ""))) {
      const v = ws[i + 2] === "d" ? ws[i + 3] : ws[i + 2][1];
      tokens.push({ k: "deriv", v });
      calculus = true;
      i += ws[i + 2] === "d" ? 4 : 3;
      continue;
    }
    if (INTEGRAL_WORDS.includes(w)) {
      tokens.push({ k: "integral" });
      calculus = true;
      i += 1;
      continue;
    }
    if (LIMIT_WORDS.includes(w)) {
      tokens.push({ k: "limit" });
      calculus = true;
      i += 1;
      continue;
    }
    if (calculus) {
      const integral = tokens.some((t) => t.k === "integral");
      let used = 0;
      if (integral && w === "d" && letter(ws[i + 1])) (tokens.push({ k: "dvar", v: ws[i + 1] }), (used = 2));
      else if (integral && /^d[a-z]$/.test(w)) (tokens.push({ k: "dvar", v: w[1] }), (used = 1));
      else if (TENDS_WORDS.includes(w)) (tokens.push({ k: "tends" }), (used = ws[i + 1] === "to" ? 2 : 1));
      else if (INFINITY_WORDS.includes(w)) (tokens.push({ k: "var", v: "∞" }), (used = 1));
      else if (w === "from" || w === "as") (tokens.push({ k: w }), (used = 1));
      // "to" of "from 0 to 1", not of "to the power"; "of" right after integral, d by d x or a
      // limit's value, not of "root of".
      else if (w === "to" && !["the", "power"].includes(ws[i + 1]) && tokens.some((t) => t.k === "from")) (tokens.push({ k: "to" }), (used = 1));
      else if (w === "of" && !/root|वर्गमूल/.test(ws[i - 1] || "") && !tokens.some((t) => t.k === "of")) (tokens.push({ k: "of" }), (used = 1));
      if (used) {
        i += used;
        continue;
      }
    }
    const found = phraseAt(ws, i);
    if (found && UNIT[found.phrase]) {
      tokens.push({ k: "unit", v: UNIT[found.phrase] });
      i += found.len;
    } else if (PER.has(w)) {
      tokens.push({ k: "per" });
      i += 1;
    } else if (found && FRACS[found.phrase]) {
      const [n, d] = FRACS[found.phrase];
      tokens.push({ k: "fraclit", n, d });
      i += found.len;
    } else if (found) {
      tokens.push({ k: OPS[found.phrase] });
      i += found.len;
    } else if (/^\d+(\.\d+)?$/.test(w)) {
      tokens.push({ k: "num", v: w });
      i += 1;
    } else if (SPECIAL[w] !== undefined) {
      tokens.push({ k: "num", v: SPECIAL[w] });
      i += 1;
    } else if (HALF_PREFIX.has(w) && (isNumberWord(ws[i + 1]) || /^\d+$/.test(ws[i + 1] || ""))) {
      // साढ़े तीन -> 3.5. Only a whole number can take साढ़े.
      const n = /^\d+$/.test(ws[i + 1]) ? { value: ws[i + 1], used: 1 } : readNumber(ws, i + 1);
      if (n.value.includes(".")) unknown.push(ws.slice(i, i + 1 + n.used).join(" "));
      else tokens.push({ k: "num", v: n.value + ".5" });
      i += 1 + n.used;
    } else if (isNumberWord(w)) {
      const n = readNumber(ws, i);
      tokens.push({ k: "num", v: n.value });
      i += n.used;
    } else if (CAPITAL.has(w) && /^[a-z]$/.test(ws[i + 1] || "")) {
      tokens.push({ k: "var", v: ws[i + 1].toUpperCase() });
      i += 2;
    } else if (TRIG[w]) {
      tokens.push({ k: "fn", v: TRIG[w] });
      i += 1;
    } else if (BARE_ROOT.includes(w)) {
      tokens.push({ k: "root1" });
      i += 1;
    } else if (CONST[w] !== undefined) {
      tokens.push({ k: "var", v: CONST[w] });
      i += 1;
    } else if (UNIT_AFTER_NUMBER[w] && tokens.length && tokens[tokens.length - 1].k === "num") {
      tokens.push({ k: "unit", v: UNIT_AFTER_NUMBER[w] }); // "30 m" from a speech engine is 30 metres
      i += 1;
    } else if (/^[a-z]$/.test(w)) {
      tokens.push({ k: "var", v: w });
      i += 1;
    } else if (SKIP.has(w)) {
      i += 1;
    } else if (/^[a-z]{2}$/.test(w) && !REAL_WORDS.has(w)) {
      // "ut" is how a speech engine writes "u t"
      tokens.push({ k: "var", v: w[0] }, { k: "var", v: w[1] });
      i += 1;
    } else {
      unknown.push(w);
      i += 1;
    }
  }
  return { tokens, unknown };
}

// ---- 2. Tokens to a tree ----
// Grammar, from loosest to tightest:
//   equation := sum ("equals" sum)*
//   sum      := product (("plus" | "minus") product)*
//   product  := fraction (("times" | "divide") fraction | fraction)*   (no word: 4 a c is 4ac)
//   fraction := signed ("over" signed)?
//   signed   := "minus" signed | power
//   power    := atom ("squared" | "cubed" | "to the power" signed)*
//   atom     := number | letter | half | "open bracket" sum "close bracket" | "root of" sum "end root"
//             | "fraction" sum "over" sum "end fraction"
//   units    := after a power: unit (squared|cubed)? (unit | "per" unit (squared|cubed)?)*

class Ask extends Error {}
// "x squared by 2" or "7 x squared by 2": a term that is itself a fraction over a number.
const termIsFraction = (n) => (n.t === "frac" && !n.explicit && n.d.t === "num") || (n.t === "imp" && (termIsFraction(n.a) || termIsFraction(n.b)));
// How many terms of a sum are fractions over a number: two or more means the student is listing terms.
const fractionTerms = (n) => (n.t === "bin" ? fractionTerms(n.a) + fractionTerms(n.b) : termIsFraction(n) ? 1 : 0);
const isNumberFraction = (n) => n.t === "frac" && n.n.t === "num" && n.d.t === "num";

const ATOM_START = new Set(["num", "var", "fraclit", "open", "root", "fracopen", "fn", "root1", "integral", "limit", "deriv"]);
const SIMPLE = new Set(["num", "var", "fraclit", "group", "root", "fn"]);
const simple = (n) => SIMPLE.has(n.t) || (n.t === "pow" && simple(n.base));
const rightmost = (n) => (n.t === "bin" || n.t === "imp" ? rightmost(n.b) : n);
const leftmost = (n) => (n.t === "bin" || n.t === "imp" ? leftmost(n.a) : n.t === "frac" ? n : n);
const startsWithNumber = (n) => {
  const l = n.t === "frac" ? n.n : n.t === "pow" ? n.base : leftmost(n);
  return l.t === "num";
};
const endsWithNumber = (n) => rightmost(n).t === "num";

class Parser {
  constructor(tokens, lang) {
    this.t = tokens;
    this.i = 0;
    this.lang = lang;
    this.q = QUESTIONS[lang] || QUESTIONS.en;
    this.choices = []; // two possible readings: the seat must ask before writing
    this.inFraction = false; // inside "fraction ... end fraction", "over" ends the top instead of making a new fraction
  }
  // Brackets, roots and explicit fractions start fresh: inside them "over" works as usual again.
  inner(parse) {
    const saved = this.inFraction;
    this.inFraction = false;
    try {
      return parse();
    } finally {
      this.inFraction = saved;
    }
  }
  peek() {
    return this.t[this.i];
  }
  is(k) {
    return this.peek()?.k === k;
  }
  take() {
    return this.t[this.i++];
  }
  equation() {
    const parts = [this.sum()];
    while (this.is("equals")) {
      this.take();
      parts.push(this.sum());
    }
    return parts.length === 1 ? parts[0] : { t: "eq", parts };
  }
  sum() {
    let a = this.product();
    while (this.is("plus") || this.is("minus") || this.is("pm")) {
      const op = this.take().k;
      const b = this.product();
      this.checkFraction(a, op, b);
      a = { t: "bin", op, a, b };
    }
    return a;
  }
  // "a over b plus c" can mean (a/b) + c or a/(b + c). Spoken, nothing says which, so the
  // seat asks. The tree keeps the first reading until the student answers.
  checkFraction(a, op, b) {
    const say = (n) => speak(n, this.lang);
    const word = (READ_BACK[this.lang] || READ_BACK.en)[op];
    const last = rightmost(a);
    const first = leftmost(b);
    if (last.t === "frac" && last.explicit) {
      /* "fraction ... end fraction" already said where it ends */
    } else if (last.t === "frac" && last.d.t === "num" && (termIsFraction(b) || fractionTerms(a) >= 2)) {
      /* "x to the power 7 by 7 minus x to the power 4 by 2": a list of terms, each its own fraction */
    } else if (last.t === "frac") this.choices.push(this.q.fractionThenSum(say(last.n), say(last.d), word, say(b)));
    // "u t plus 1 by 2 g t square": a number fraction with letters after it is a coefficient, ½gt².
    else if (first.t === "frac" && !first.explicit && !(isNumberFraction(first) && b.t === "imp")) this.choices.push(this.q.sumThenFraction(say(a), word, say(first.n), say(first.d)));
    // "x to the power n plus one": x^n + 1 or x^(n+1)? Squared and cubed are never in doubt.
    // A number power followed by a new term with a letter ("x to the power 6 minus 2 x cubed")
    // ends there: x^(6 − 2x³) is not school maths. "x to the power n plus 1" still asks.
    const hasLetter = (n) => !!n && (n.t === "var" || [n.a, n.b, n.base, n.x, n.n, n.d].some((c) => c && typeof c === "object" && hasLetter(c)));
    const newTerm = last.t === "pow" && last.exp.t === "num" && hasLetter(b);
    if (last.t === "pow" && last.spokenPower && !newTerm) {
      this.choices.push(this.q.powerThenSum(say(last.base), say(last.exp), word, say(b)));
    }
  }
  product() {
    let a = this.fraction();
    for (;;) {
      if (this.is("times") || this.is("divide")) {
        const op = this.take().k;
        a = { t: "bin", op, a, b: this.fraction() };
      } else if (this.peek() && ATOM_START.has(this.peek().k)) {
        const b = this.fraction();
        if (endsWithNumber(a) && startsWithNumber(b)) {
          throw new Ask(this.q.twoNumbers(speak(rightmost(a), this.lang), speak(b, this.lang)));
        }
        // "over two a": is a in the bottom of the fraction, or multiplying the whole fraction?
        const last = rightmost(a);
        // A fraction of two numbers (1/2, 22/7) is a number, so letters after it multiply it: no question.
        if (last.t === "frac" && !last.explicit && !isNumberFraction(last)) {
          this.choices.push(this.q.fractionThenProduct(speak(last.n, this.lang), speak(last.d, this.lang), speak(b, this.lang)));
        }
        a = { t: "imp", a, b };
      } else return a;
    }
  }
  fraction() {
    const n = this.signed();
    if (this.inFraction || !this.is("fraction")) return n;
    this.take();
    return { t: "frac", n, d: this.signed() };
  }
  signed() {
    if (this.is("minus")) {
      this.take();
      return { t: "neg", x: this.signed() };
    }
    return this.power();
  }
  power() {
    let base = this.atom();
    for (;;) {
      if (this.is("squared")) {
        this.take();
        base = { t: "pow", base, exp: { t: "num", v: "2" } };
      } else if (this.is("cubed")) {
        this.take();
        base = { t: "pow", base, exp: { t: "num", v: "3" } };
      } else if (this.is("power")) {
        this.take();
        base = { t: "pow", base, exp: this.signed(), spokenPower: true };
      } else break;
    }
    if (!this.is("unit")) return base;
    return { t: "qty", x: base, units: this.units() };
  }
  // "metres per second squared" -> [{ sym: "m" }, { sym: "s", exp: 2, per: true }]
  units() {
    const out = [];
    for (;;) {
      let per = false;
      if (this.is("per") && out.length) {
        this.take();
        per = true;
        if (!this.is("unit")) throw new Ask(this.q.incomplete);
      }
      if (!this.is("unit")) return out;
      const u = { sym: this.take().v, per };
      if (this.is("squared")) (this.take(), (u.exp = 2));
      else if (this.is("cubed")) (this.take(), (u.exp = 3));
      out.push(u);
    }
  }
  atom() {
    const x = this.take();
    if (!x) throw new Ask(this.q.incomplete);
    if (x.k === "num") return { t: "num", v: x.v };
    if (x.k === "var") return { t: "var", v: x.v };
    if (x.k === "fraclit") return { t: "fraclit", n: x.n, d: x.d };
    if (x.k === "fracopen") {
      // Everything up to "over" is the top, everything up to "end fraction" is the bottom.
      const top = this.inner(() => {
        this.inFraction = true;
        return this.sum();
      });
      if (!this.is("fraction")) throw new Ask(this.q.fractionOver);
      this.take();
      const bottom = this.inner(() => {
        this.inFraction = true;
        return this.sum();
      });
      if (!this.is("fracclose")) throw new Ask(this.q.fractionEnd);
      this.take();
      return { t: "frac", n: top, d: bottom, explicit: true };
    }
    if (x.k === "open") {
      const inner = this.inner(() => this.sum());
      if (!this.is("close")) throw new Ask(this.q.bracketEnd);
      this.take();
      return { t: "group", x: inner };
    }
    if (x.k === "root") {
      const inner = this.inner(() => this.sum());
      if (this.is("endroot")) this.take();
      else if (!simple(inner)) throw new Ask(this.q.rootEnd);
      return { t: "root", x: inner };
    }
    if (x.k === "root1") return { t: "root", x: this.atom() };
    // "integral from 0 to 1 of x squared d x" is ∫₀¹ x² dx. Without "d x" the end is unknown: ask.
    if (x.k === "integral") {
      let lo = null;
      let hi = null;
      if (this.is("from")) {
        this.take();
        lo = this.fraction();
        if (!this.is("to")) throw new Ask(this.q.incomplete);
        this.take();
        hi = this.fraction();
      }
      if (this.is("of")) this.take();
      const body = this.inner(() => this.sum());
      if (!this.is("dvar")) throw new Ask(this.q.integralEnd || QUESTIONS.en.integralEnd);
      return { t: "int", lo, hi, x: body, v: this.take().v };
    }
    // "limit x tends to 0 of sin x by x" is lim x→0 (sin x)/x.
    if (x.k === "limit") {
      if (this.is("as")) this.take();
      const v = this.take();
      if (!v || v.k !== "var" || !this.is("tends")) throw new Ask(this.q.incomplete);
      this.take();
      const to = this.fraction();
      if (this.is("of")) this.take();
      return { t: "lim", v: v.v, to, x: this.product() };
    }
    // "d by d x of x squared" is d/dx (x²).
    if (x.k === "deriv") {
      if (this.is("of")) this.take();
      return { t: "deriv", v: x.v, x: this.product() };
    }
    if (x.k === "fn") {
      // "sin square theta" is sin²θ: the power belongs to the function, said before its angle.
      let exp = null;
      if (this.is("squared")) (this.take(), (exp = 2));
      else if (this.is("cubed")) (this.take(), (exp = 3));
      return { t: "fn", f: x.v, exp, x: this.power() };
    }
    throw new Ask(this.q.incomplete);
  }
}

// ---- 3. Outputs ----

const SUPERSCRIPT = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const VULGAR = { "1/2": "½", "1/4": "¼", "3/4": "¾", "1/3": "⅓", "2/3": "⅔" };
const SYMBOL = { plus: "+", minus: "−", pm: "±", times: "×", divide: "÷" };
const LATEX_OP = { plus: "+", minus: "-", pm: "\\pm", times: "\\times", divide: "\\div" };
const sup = (exp) => (exp ? SUPERSCRIPT[exp] : "");
// 20 m/s², 5 N·m
function unitText(units) {
  return units.map((u, i) => (i === 0 ? "" : u.per ? "/" : "·") + u.sym + sup(u.exp)).join("");
}

export function toText(n) {
  const wrap = (x) => (simple(x) ? toText(x) : "(" + toText(x) + ")");
  switch (n.t) {
    case "num":
    case "var":
      return n.v;
    case "fraclit":
      return VULGAR[n.n + "/" + n.d] || n.n + "/" + n.d;
    case "eq":
      return n.parts.map(toText).join(" = ");
    case "bin":
      return toText(n.a) + " " + SYMBOL[n.op] + " " + toText(n.b);
    case "imp":
      // A fraction multiplied by what follows is bracketed, so "(1/2)a" never looks like "1/2a".
      return (n.a.t === "frac" ? "(" + toText(n.a) + ")" : toText(n.a)) + (startsWithNumber(n.b) ? "·" : leftmost(n.b).t === "fn" ? " " : "") + toText(n.b);
    case "frac":
      return wrap(n.n) + "/" + wrap(n.d);
    case "neg":
      return "−" + wrap(n.x);
    case "pow": {
      const e = n.exp.t === "num" && /^\d+$/.test(n.exp.v) ? [...n.exp.v].map((d) => SUPERSCRIPT[d]).join("") : "^" + wrap(n.exp);
      return wrap(n.base) + e;
    }
    case "root":
      return "√" + wrap(n.x);
    case "int": {
      const digits = (t) => t && t.t === "num" && /^\d+$/.test(t.v);
      const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉" };
      const limits = !n.lo ? "" : digits(n.lo) && digits(n.hi) ? [...n.lo.v].map((d) => SUB[d]).join("") + [...n.hi.v].map((d) => SUPERSCRIPT[d]).join("") : "[" + toText(n.lo) + " to " + toText(n.hi) + "]";
      return "∫" + limits + " " + toText(n.x) + " d" + n.v;
    }
    case "lim":
      return "lim(" + n.v + "→" + toText(n.to) + ") " + wrap(n.x);
    case "deriv":
      return "d/d" + n.v + " (" + toText(n.x) + ")";
    case "fn":
      return n.f + sup(n.exp) + (n.x.t === "group" || (n.exp && n.x.t === "var") ? "" : " ") + wrap(n.x);
    case "group":
      return "(" + toText(n.x) + ")";
    case "qty":
      return toText(n.x) + " " + unitText(n.units);
  }
  return "";
}

export function toLatex(n) {
  switch (n.t) {
    case "num":
    case "var":
      return n.v;
    case "fraclit":
      return "\\frac{" + n.n + "}{" + n.d + "}";
    case "eq":
      return n.parts.map(toLatex).join(" = ");
    case "bin":
      return toLatex(n.a) + " " + LATEX_OP[n.op] + " " + toLatex(n.b);
    case "imp":
      return toLatex(n.a) + (startsWithNumber(n.b) ? " \\cdot " : "") + toLatex(n.b);
    case "frac":
      return "\\frac{" + toLatex(n.n) + "}{" + toLatex(n.d) + "}";
    case "neg":
      return "-" + (simple(n.x) ? toLatex(n.x) : "\\left(" + toLatex(n.x) + "\\right)");
    case "pow": {
      const base = simple(n.base) && n.base.t !== "pow" ? toLatex(n.base) : "{" + toLatex(n.base) + "}";
      return base + "^{" + toLatex(n.exp) + "}";
    }
    case "root":
      return "\\sqrt{" + toLatex(n.x) + "}";
    case "int":
      return "\\int" + (n.lo ? "_{" + toLatex(n.lo) + "}^{" + toLatex(n.hi) + "}" : "") + " " + toLatex(n.x) + " \\, d" + n.v;
    case "lim":
      return "\\lim_{" + n.v + " \\to " + toLatex(n.to) + "} " + toLatex(n.x);
    case "deriv":
      return "\\frac{d}{d" + n.v + "}\\left(" + toLatex(n.x) + "\\right)";
    case "fn":
      return (n.f === "cosec" ? "\\operatorname{cosec}" : "\\" + n.f) + (n.exp ? "^{" + n.exp + "}" : "") + " " + (simple(n.x) ? toLatex(n.x) : "\\left(" + toLatex(n.x) + "\\right)");
    case "group":
      return "\\left(" + toLatex(n.x) + "\\right)";
    case "qty":
      return toLatex(n.x) + "\\,\\mathrm{" + unitText(n.units).replace(/[²³]/g, (c) => "^{" + (c === "²" ? 2 : 3) + "}") + "}";
  }
  return "";
}

export function speak(n, lang = "en") {
  const R = READ_BACK[lang] || READ_BACK.en;
  const s = (x) => speak(x, lang);
  switch (n.t) {
    case "num":
      return n.v;
    case "var":
      if (/^d[a-z]\/d[a-z]$/.test(n.v)) return "d " + n.v[1] + " by d " + n.v[4];
      return n.v === "π" ? R.pi : GREEK_READ[n.v] ? GREEK_READ[n.v] : /^[A-Z]$/.test(n.v) ? R.capital + " " + n.v : n.v;
    case "fraclit": {
      const key = n.n + "/" + n.d;
      return key === "1/2" ? R.half : key === "1/4" ? R.quarter : key === "3/4" ? R.threeQuarters : R.fraction(n.n, n.d);
    }
    case "eq":
      return n.parts.map(s).join(", " + R.equals + " ");
    case "bin":
      return s(n.a) + " " + R[n.op] + " " + s(n.b);
    case "imp":
      return s(n.a) + " " + s(n.b);
    case "frac":
      return simple(n.n) && simple(n.d) ? R.fraction(s(n.n), s(n.d)) : R.longFraction(s(n.n), s(n.d));
    case "neg":
      return R.negative(s(n.x));
    case "pow":
      if (n.exp.t === "num" && n.exp.v === "2") return R.squared(s(n.base));
      if (n.exp.t === "num" && n.exp.v === "3") return R.cubed(s(n.base));
      return R.power(s(n.base), s(n.exp));
    case "root":
      return n.x.t === "num" || n.x.t === "var" ? "root " + s(n.x) : R.root(s(n.x));
    case "int":
      return "integral" + (n.lo ? " from " + s(n.lo) + " to " + s(n.hi) : "") + " of " + s(n.x) + ", d " + n.v;
    case "lim":
      return "limit as " + n.v + " tends to " + s(n.to) + " of " + s(n.x);
    case "deriv":
      return "d by d " + n.v + " of " + s(n.x);
    case "fn": {
      const f = TRIG_READ[n.f] || n.f;
      return (n.exp === 2 ? R.squared(f) : n.exp === 3 ? R.cubed(f) : f) + " " + s(n.x);
    }
    case "group":
      return R.group(s(n.x));
    case "qty":
      return (
        s(n.x) +
        " " +
        n.units
          .map((u) => {
            const names = UNIT_NAMES[u.sym] || {};
            const name = (u.per && lang === "en" ? names.one : names[lang]) || names.en || u.sym;
            const said = u.exp === 2 ? R.squared(name) : u.exp === 3 ? R.cubed(name) : name;
            return (u.per ? R.per + " " : "") + said;
          })
          .join(" ")
      );
  }
  return "";
}

// ---- The engine's one entry point ----
// Returns { ok, tree, latex, text, readBack, ask, choices }.
//   ok false: nothing can be written yet; `ask` is what the seat says to the student.
//   choices: the line was understood, but could mean two things; ask before writing it down.
export function readMaths(spoken, { lang = "en" } = {}) {
  const q = QUESTIONS[lang] || QUESTIONS.en;
  const { tokens, unknown } = tokenize(spoken);
  if (unknown.length) return { ok: false, ask: q.unknown(unknown.join(", ")), unknown };
  if (!tokens.length) return { ok: false, ask: q.incomplete };
  const parser = new Parser(tokens, lang);
  let tree;
  try {
    tree = parser.equation();
    if (parser.i < tokens.length) {
      throw new Ask(q.extra(tokens.slice(parser.i).map((t) => t.v || t.k).join(" ")));
    }
  } catch (err) {
    if (err instanceof Ask) return { ok: false, ask: err.message };
    throw err;
  }
  return {
    ok: true,
    tree,
    latex: toLatex(tree),
    text: toText(tree),
    readBack: speak(tree, lang),
    choices: parser.choices,
  };
}
