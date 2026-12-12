// The maths engine foundation: one spoken line -> typeset maths + read-back. It never computes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readMaths } from "../public/js/maths.js";

const read = (spoken, lang = "en") => readMaths(spoken, { lang });

test("the student's own result is written, never computed", () => {
  const r = read("thirty into half equals fifteen");
  assert.equal(r.ok, true);
  assert.equal(r.text, "30 × ½ = 15");
  assert.equal(r.latex, "30 \\times \\frac{1}{2} = 15");
  assert.equal(r.readBack, "30 times half, equals 15");
  assert.equal(read("two plus two equals five").text, "2 + 2 = 5", "a wrong answer stays wrong");
  assert.equal(read("thirty into half equals sixteen").text, "30 × ½ = 16");
});

test("powers, roots and brackets", () => {
  assert.equal(read("x squared plus y squared equals z squared").text, "x² + y² = z²");
  const root = read("root of b squared minus four a c end root");
  assert.equal(root.text, "√(b² − 4ac)");
  assert.equal(root.latex, "\\sqrt{b^{2} - 4ac}");
  assert.equal(root.readBack, "root of b squared minus 4 a c, end root");
  assert.equal(read("open bracket a plus b close bracket squared").latex, "\\left(a + b\\right)^{2}");
  assert.equal(read("a by b").text, "a/b");
});

test("numbers are read by place value, decimals digit by digit", () => {
  assert.equal(read("two hundred and five point seven five").text, "205.75");
  assert.equal(read("two lakh fifty thousand").text, "250000");
  assert.equal(read("30 into 1/2 = 15").text, "30 × 1/2 = 15", "what a speech engine already wrote as digits");
});

test("Hindi: बटा, भाग, का वर्ग, डेढ़, ढाई, साढ़े", () => {
  assert.equal(read("तीन बटा चार", "hi").text, "3/4", "बटा is the fraction bar");
  assert.equal(read("दो बटा तीन", "hi").readBack, "2 बटा 3");
  assert.equal(read("तीन भाग चार", "hi").text, "3 ÷ 4", "भाग is division");
  assert.equal(read("x का वर्ग", "hi").text, "x²");
  assert.equal(read("डेढ़ गुणा दो बराबर तीन", "hi").text, "1.5 × 2 = 3");
  assert.equal(read("ढाई जमा आधा", "hi").text, "2.5 + ½");
  assert.equal(read("साढ़े तीन", "hi").text, "3.5");
  assert.equal(read("x का वर्ग", "hi").readBack, "x का वर्ग");
  // The same letter written two ways in Unicode (ढ़ as one character or ढ + dot) is the same word.
  assert.equal(read("डे\u095D", "hi").text, "1.5", "one character");
  assert.equal(read("डे\u0922\u093C", "hi").text, "1.5", "letter plus dot");
});

test("a dictation that can be read two ways is asked about, not guessed", () => {
  const r = read("a over b plus c");
  assert.equal(r.ok, true);
  assert.equal(r.text, "a/b + c", "the first reading is kept until the student answers");
  assert.equal(r.choices.length, 1);
  assert.match(r.choices[0], /fraction a over b, and then plus c\? Or a over the whole of b plus c\?/);
  assert.match(read("a plus b over c").choices[0], /a plus the fraction b over c/);
  assert.match(read("x to the power n plus one").choices[0], /power of the whole of n plus 1/);
  assert.equal(read("x squared plus one").choices.length, 0, "squared is never in doubt");
  assert.match(read("a over b c").choices[0], /with c also in the bottom/);
  assert.match(read("a over b plus c", "hi").choices[0], /भिन्न a बटा b/);
});

test("what cannot be written is asked again, never dropped or guessed", () => {
  assert.match(read("thirty banana").ask, /did not understand banana/);
  assert.match(read("two three").ask, /heard 2 and then 3/);
  assert.match(read("root of a plus b").ask, /Where does the root end/);
  assert.match(read("open bracket a plus b").ask, /not closed/);
  assert.match(read("two plus").ask, /stopped in the middle/);
  assert.equal(read("").ok, false);
  assert.equal(read("root of x").text, "√x", "a root of one thing needs no end");
});

test("fraction ... end fraction: the quadratic formula with no questions", () => {
  const r = read("x equals fraction minus b plus root of b squared minus four a c end root over two a end fraction");
  assert.equal(r.ok, true);
  assert.equal(r.text, "x = (−b + √(b² − 4ac))/(2a)");
  assert.equal(r.latex, "x = \\frac{-b + \\sqrt{b^{2} - 4ac}}{2a}");
  assert.deepEqual(r.choices, []);
  assert.match(read("fraction a plus b over c").ask, /Where does the fraction end/);
  assert.match(read("fraction a plus b end fraction").ask, /not over/);
  assert.equal(read("भिन्न a जमा b बटा c भिन्न समाप्त", "hi").text, "(a + b)/c");
});

test("units are written as symbols after the number", () => {
  const g = read("g equals nine point eight metres per second squared");
  assert.equal(g.text, "g = 9.8 m/s²");
  assert.equal(g.latex, "g = 9.8\\,\\mathrm{m/s^{2}}");
  assert.equal(g.readBack, "g, equals 9.8 metres per second squared");
  assert.equal(read("thirty miles per hour").text, "30 mi/h");
  assert.equal(read("twenty metres per second into five seconds equals hundred metres").text, "20 m/s × 5 s = 100 m");
  assert.equal(read("दस मीटर प्रति सेकंड", "hi").text, "10 m/s");
  assert.equal(read("five newton metre").text, "5 N·m");
  assert.equal(read("x equals g").text, "x = g", "a spoken letter is never a unit");
});
