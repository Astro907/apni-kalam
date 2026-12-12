// Spelling a word out, for the words a speech engine keeps getting wrong (a name, a chemical,
// "Cauchy"). The student says "spell", then the letters: "C A U C H Y". Speech engines write
// letters in several ways, and every one of them is read here:
//   "C A U C H Y", "C-A-U-C-H-Y.", "c, a, u, c, h, y", "see ay you see aitch why", "CAUCHY"
// "capital" before a letter makes it a capital ("capital C a u c h y" is "Cauchy"); "space" splits
// two words. Only English letters: a word in an Indian script is said, not spelled.

// How each letter sounds when said on its own, as speech engines write it.
const LETTER_NAMES = {
  a: ["ay", "aa"], b: ["bee", "be"], c: ["see", "sea", "cee"], d: ["dee"], e: ["ee"], f: ["ef", "eff"],
  g: ["gee", "jee", "ji"], h: ["aitch", "haitch", "etch", "edge"], i: ["eye", "aye"], j: ["jay"], k: ["kay"],
  l: ["el", "ell"], m: ["em"], n: ["en"], o: ["oh"], p: ["pee", "pea"], q: ["cue", "queue", "kyu"],
  r: ["are", "ar"], s: ["es", "ess"], t: ["tee", "tea"], u: ["you", "yu"], v: ["vee"], w: [], x: ["ex", "eks"],
  y: ["why", "wai"], z: ["zed", "zee"],
};
const LETTER_OF = new Map(Object.entries(LETTER_NAMES).flatMap(([letter, names]) => names.map((n) => [n, letter])));
const CAPITAL = new Set(["capital", "cap", "big", "uppercase"]);
const SPACE = new Set(["space", "gap"]);

// The word the letters spell, or null when something in it is not a letter.
export function readSpelling(raw) {
  const tokens = String(raw || "")
    .toLowerCase()
    .replace(/[.,;:!?'"’()\-–_/]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return null;
  // "CAUCHY" in one piece: the engine joined the letters itself.
  if (tokens.length === 1 && /^[a-z]{2,}$/.test(tokens[0]) && !LETTER_OF.has(tokens[0])) return tokens[0];
  let out = "";
  let capital = false;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (CAPITAL.has(token)) {
      capital = true;
      continue;
    }
    if (SPACE.has(token)) {
      if (out && !out.endsWith(" ")) out += " ";
      continue;
    }
    let letter = null;
    if (/^[a-z0-9]$/.test(token)) letter = token;
    else if (LETTER_OF.has(token)) letter = LETTER_OF.get(token);
    else if ((token === "double" || token === "w") && /^(you|u|yu)$/.test(tokens[i + 1] || "")) {
      letter = "w";
      i++;
    } else return null;
    out += capital ? letter.toUpperCase() : letter;
    capital = false;
  }
  return out.trim() || null;
}

// "Cauchy" read back as "C, A, U, C, H, Y", so the student can check every letter.
export function spellOut(word) {
  return [...word].map((c) => (c === " " ? "space" : c.toUpperCase())).join(", ");
}
