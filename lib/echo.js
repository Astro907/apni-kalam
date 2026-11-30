// Copy-by-ear check.
// Every spoken sentence is stored with the time it was said. When students share a room,
// overhearing leaves a trace: a phrase first said at one seat turns up at another seat a
// short while later. Phrases that come from the question paper are ignored, because
// students often repeat the question. Two students giving the same textbook line at
// different times is not flagged; the timing is what matters. Flags are for review, not proof.

export const ECHO_DEFAULTS = {
  n: 4, // phrase length in words
  windowMs: 120000, // the second seat said it within 2 minutes of the first
  minWords: 10, // total echoed words before a pair of seats is flagged
};

export function normalizeWords(text) {
  return String(text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "") // nukta
    .replace(/ँ/g, "ं") // chandrabindu to anusvara
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function phrasesOf(words, n) {
  const out = [];
  for (let i = 0; i + n <= words.length; i++) out.push(words.slice(i, i + n).join(" "));
  return out;
}

// seats: [{ seat, dictations: [{ t: ISO time, text }] }]
export function findEchoes(seats, paperTexts = [], options = {}) {
  const { n, windowMs, minWords } = { ...ECHO_DEFAULTS, ...options };

  const fromPaper = new Set();
  for (const text of paperTexts) for (const p of phrasesOf(normalizeWords(text), n)) fromPaper.add(p);

  // When each phrase was first said at each seat.
  const firstSaid = seats.map((seat) => {
    const map = new Map();
    for (const d of seat.dictations) {
      const t = Date.parse(d.t);
      for (const p of phrasesOf(normalizeWords(d.text), n)) {
        if (!fromPaper.has(p) && !map.has(p)) map.set(p, t);
      }
    }
    return map;
  });

  const flags = [];
  for (let a = 0; a < seats.length; a++) {
    for (let b = 0; b < seats.length; b++) {
      if (a === b) continue;
      const echoed = new Map(); // phrase -> gap in ms
      for (const [phrase, ta] of firstSaid[a]) {
        const tb = firstSaid[b].get(phrase);
        if (tb !== undefined && tb > ta && tb - ta <= windowMs) echoed.set(phrase, tb - ta);
      }
      if (!echoed.size) continue;
      const runs = echoRuns(seats[b], firstSaid[b], echoed, n);
      const words = runs.reduce((sum, r) => sum + r.words, 0);
      if (words >= minWords) {
        flags.push({
          sourceSeat: seats[a].seat,
          echoSeat: seats[b].seat,
          echoedWords: words,
          phrases: runs.length,
          examples: runs.sort((x, y) => y.words - x.words).slice(0, 5),
        });
      }
    }
  }
  return flags.sort((x, y) => y.echoedWords - x.echoedWords);
}

// Turns the echoed phrases into the longest matching stretches of the second seat's own words.
function echoRuns(seat, firstSaidHere, echoed, n) {
  const runs = [];
  for (const d of seat.dictations) {
    const t = Date.parse(d.t);
    const words = normalizeWords(d.text);
    const marked = new Array(words.length).fill(false);
    const gaps = new Array(words.length).fill(Infinity);
    for (let i = 0; i + n <= words.length; i++) {
      const phrase = words.slice(i, i + n).join(" ");
      // Count each phrase once, at the moment this seat first said it.
      if (echoed.has(phrase) && firstSaidHere.get(phrase) === t) {
        for (let k = i; k < i + n; k++) {
          marked[k] = true;
          gaps[k] = Math.min(gaps[k], echoed.get(phrase));
        }
      }
    }
    let start = -1;
    for (let i = 0; i <= words.length; i++) {
      if (i < words.length && marked[i]) {
        if (start < 0) start = i;
      } else if (start >= 0) {
        runs.push({
          text: words.slice(start, i).join(" "),
          words: i - start,
          saidAt: d.t,
          gapSeconds: Math.round(Math.min(...gaps.slice(start, i)) / 1000),
        });
        start = -1;
      }
    }
  }
  return runs;
}
