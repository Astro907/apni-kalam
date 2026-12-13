// Reading printed maths aloud. A question paper prints "∫ 4x⁶ − 2x³ + 7x − 4 dx" or "sin²θ"; a
// voice reads the symbols it knows and skips the rest, so the student heard "4 6 2 3 7 4".
// This turns the printed maths into the words a teacher would say. It only changes how the
// question is spoken; the text on screen stays as printed. PROPOSED wording, en only for now.

const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
const power = (p) => (p === "2" ? " squared" : p === "3" ? " cubed" : " to the power " + p.replace("-", "minus ")) + " ";
const TRIG = { sin: "sine", cos: "cos", tan: "tan", sec: "sec", cosec: "cosec", cot: "cot" };

export function speakMathsText(text) {
  let t = String(text || "");
  // Superscripts first, before normalising turns x⁶ into x6 and the power is lost.
  t = t.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)/g, (m) => power([...m].map((c) => SUP[c]).join("")));
  // Maths italic letters (𝑥, 𝑑) become plain letters; invisible "times" and joiners are dropped.
  t = t.normalize("NFKC").replace(/[⁡-⁤​-‍]/g, "");
  // Trigonometry: "sin squared θ", "sin 30°".
  t = t.replace(/\b(cosec|sin|cos|tan|sec|cot)\b/g, (m) => TRIG[m] + " ");
  t = t.replace(/\b(d)([a-z])\s*\/\s*d([a-z])\b/g, " d $2 by d $3 ").replace(/\bd\s*\/\s*d([a-z])\b/g, " d by d $1 of ");
  t = t.replace(/\blim\b/g, "limit ").replace(/→/g, " tends to ");
  // An integral ends at "dx": "∫ ... dx" is "integral of ... d x".
  if (t.includes("∫")) t = t.replace(/∫/g, " integral of ").replace(/(\d|\)|\s|(?<![a-z])[a-z])d([a-z])\b/g, "$1 d $2");
  // "x6" right after a number or sign, with its superscript lost on copying, is x to the power 6.
  t = t.replace(/(^|[\d\s(+\-−=])([a-z])(\d+)(?![\d.])/g, (m, pre, v, p) => pre + v + power(p));
  // Fractions of numbers or single letters: "1/2", "a/b". Units such as "km/h" are left alone.
  t = t.replace(/\b(\d+|[a-z])\s*\/\s*(\d+|[a-z])\b/g, "$1 over $2");
  // Minus signs: the true minus, and a hyphen beside a number or bracket.
  t = t.replace(/[−–]/g, " minus ").replace(/(^|[\s=(])-(?=\s*[\d(a-z])/g, "$1 minus ").replace(/(?<=(?:[\d)]|(?<![a-z])[a-z])\s?)-(?=\s?(?:[\d(]|[a-z](?![a-z])))/g, " minus ");
  const SYM = { "+": " plus ", "×": " times ", "÷": " divided by ", "=": " equals ", "±": " plus or minus ", "√": " root ", "π": " pi ", "θ": " theta ", "α": " alpha ", "β": " beta ", "∞": " infinity ", "°": " degrees ", "∠": " angle ", "△": " triangle ", "≠": " is not equal to ", "≤": " is less than or equal to ", "≥": " is greater than or equal to ", "<": " is less than ", ">": " is greater than " };
  t = t.replace(/[+×÷=±√πθαβ∞°∠△≠≤≥<>]/g, (c) => SYM[c]);
  // "4x" is "4 x"; a number glued to a letter is read as two words.
  t = t.replace(/(\d)([a-z])\b/g, "$1 $2");
  return t.replace(/\s+([,.?!;:])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

// Showing pasted maths. Copied from a web page or PDF, "x⁶" usually arrives as a plain "𝑥6": the
// power loses its raised position. Only in text that is clearly pasted maths (maths italic letters
// such as 𝑥, or an integral sign), a digit straight after a single letter is shown raised again,
// the same reading the voice uses. Ordinary text ("Question 22", "Q2") is never changed.
const SUPERSCRIPT = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export function showMathsText(text) {
  const t = String(text || "");
  if (!/[\u{1D400}-\u{1D7FF}∫]/u.test(t)) return t;
  return t
    .replace(/[⁡-⁤​-‍]/g, "")
    .replace(/(^|[^\p{L}])(\p{L})(\d+)(?![\d.])/gu, (m, pre, v, p) => pre + v + [...p].map((d) => SUPERSCRIPT[d]).join(""));
}
