// A line of numerical working, as students say it, goes through the maths engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWorkingLine, readWorkingLines, speakWorking } from "../public/js/working-line.js";

const read = (s, lang = "en") => readWorkingLine(s, lang);

test("maths lines are written as maths and read back as maths", () => {
  assert.deepEqual(read("x squared minus 5 x plus 6 equals 0"), {
    kind: "maths", text: "x² − 5x + 6 = 0", readBack: "x squared minus 5 x plus 6, equals 0",
  });
  assert.equal(read("2x + 3 = 11").text, "2x + 3 = 11", "what a speech engine writes is read too");
  assert.equal(read("two plus two equals five").text, "2 + 2 = 5", "never corrected");
});

test("labels, pi, units, or, therefore", () => {
  assert.equal(read("Area equals pi r squared").text, "Area = πr²");
  assert.equal(read("Area equals pi r squared").readBack, "Area, equals pi r squared");
  assert.equal(read("area equals 154 square centimetres").text, "Area = 154 cm²");
  assert.equal(read("diagonal equals root of 12 squared plus 5 squared end root").text, "Diagonal = √(12² + 5²)");
  assert.equal(read("x equals 2 or x equals 3").text, "x = 2 or x = 3");
  assert.equal(read("Therefore x equals 4.").text, "∴ x = 4");
  assert.equal(read("क्षेत्रफल बराबर पाई r का वर्ग", "hi").text, "क्षेत्रफल = πr²");
  assert.equal(read("x बराबर 2 या x बराबर 3", "hi").text, "x = 2 या x = 3");
});

test("two readings: it asks and writes nothing", () => {
  const r = read("1 over 2 plus 3");
  assert.equal(r.kind, "ask");
  assert.match(r.ask, /Did you mean/);
  assert.equal(read("open bracket x minus 2").kind, "ask");
});

test("sentences stay sentences", () => {
  assert.equal(read("The roots are 2 and 3").kind, "words");
  assert.equal(read("so the answer is 5").kind, "words");
});

test("a stored line is read back the way it was said", () => {
  assert.equal(speakWorking("x² − 5x + 6 = 0"), "x squared minus 5 x plus 6, equals 0");
  assert.equal(speakWorking("∴ x = 4"), "therefore, x, equals 4");
  assert.equal(speakWorking("The roots are 2 and 3."), "The roots are 2 and 3.");
});

test("plus or minus is one sign, not two answers", () => {
  assert.equal(read("x equals 3 plus or minus 2").text, "x = 3 ± 2");
  assert.equal(
    read("x equals the fraction minus b plus or minus root of b squared minus 4 a c end root over 2 a end fraction").text,
    "x = (−b ± √(b² − 4ac))/(2a)"
  );
  assert.equal(read("x बराबर 3 धन या ऋण 2", "hi").text, "x = 3 ± 2");
  assert.equal(read("x equals 2 or x equals 3").text, "x = 2 or x = 3");
});

test("capitals only when said, because speech has no case", () => {
  assert.deepEqual(read("capital V equals capital I capital R"), { kind: "maths", text: "V = IR", readBack: "capital V, equals capital I capital R" });
  assert.equal(read("X equals 4").text, "x = 4", "a speech engine's capital is not the student's");
});

test("Indian English: by, square, glued letters, coefficients", () => {
  assert.equal(read("H is equal to 1 by 2 ut square").text, "h = (1/2)ut²");
  assert.equal(read("h equals u t plus 1 by 2 g t square").text, "h = ut + (1/2)gt²");
  assert.equal(read("s equals ut plus half at square").text, "s = ut + ½at²");
  assert.equal(read("v square equals u square plus 2 as").text, "v² = u² + 2as");
  assert.equal(read("area equals 22 by 7 into 7 into 7").text, "Area = 22/7 × 7 × 7");
  // Real doubts still ask
  assert.equal(read("x plus 1 over 2").kind, "ask");
  assert.equal(read("b by 2 a").kind, "ask");
  assert.equal(read("x is 4").kind, "words");
});

test("several steps in one breath become one line each", () => {
  const lines = readWorkingLines(
    "Height of the tower. Substituting the values, 30 m by 15 m is equal to h by 70 m. Therefore h is equal to 140 m."
  );
  assert.deepEqual(lines.map((l) => l.kind), ["words", "maths", "maths"]);
  assert.equal(lines[1].text, "Substituting the values, (30 m)/(15 m) = h/(70 m)");
  assert.equal(lines[2].text, "∴ h = 140 m");
  assert.equal(readWorkingLines("x equals 3.5")[0].text, "x = 3.5", "a decimal point does not end a sentence");
});

test("Class 10 trigonometry and bare roots", () => {
  assert.equal(read("sin square theta plus cos square theta equals 1").text, "sin²θ + cos²θ = 1");
  assert.equal(read("tan 60 equals root 3").text, "tan 60 = √3");
  assert.equal(read("root 3 by 2").text, "√3/2");
  assert.equal(read("h equals 15 root 3").text, "h = 15√3");
  assert.equal(read("2 sin theta cos theta").text, "2 sin θ cos θ");
  assert.equal(read("sin 30 equals 1 by 2").readBack, "sine 30, equals 1 over 2");
});

test("upon is a fraction, as Indian students say it", () => {
  assert.equal(read("30 upon 15 is equal to h upon 70").text, "30/15 = h/70");
});

test("calculus: integrals, derivatives and limits, written as said", () => {
  assert.equal(read("integral from 0 to 1 of x squared dx").text, "∫₀¹ x² dx");
  assert.equal(read("d by d x of x squared equals 2 x").text, "d/dx (x²) = 2x");
  assert.equal(read("d y by d x equals 3 x squared").text, "dy/dx = 3x²");
  assert.equal(read("limit x tends to 0 of sin x by x equals 1").text, "lim(x→0) (sin x/x) = 1");
  assert.equal(read("integral of x squared").kind, "ask", "no d x: the end of the integral is unknown, so it asks");
  assert.equal(read("arc of a circle is equal to 2 pi").text, "Arc of a circle = 2π");
});

test("full calculus answers, as a Class 12 student says them", () => {
  assert.equal(
    read("integral of 4 x to the power 6 minus 2 x cube plus 7 x minus 4 d x equals 4 x to the power 7 by 7 minus x to the power 4 by 2 plus 7 x squared by 2 minus 4 x plus c").text,
    "∫ 4x⁶ − 2x³ + 7x − 4 dx = 4x⁷/7 − x⁴/2 + 7x²/2 − 4x + c"
  );
  assert.equal(read("integral from 0 to 1 of x squared dx equals 1 by 3").text, "∫₀¹ x² dx = 1/3");
  assert.equal(read("d by d x of sin square x equals 2 sin x cos x").text, "d/dx (sin²x) = 2 sin x cos x");
  assert.equal(read("x to the power n plus 1").kind, "ask", "a letter power is still a real doubt");
  assert.equal(read("1 over 2 plus 3").kind, "ask", "a single fraction then a number still asks");
});

test("joined terms like 2xy are split into letters, units are not", () => {
  const [line] = readWorkingLines("40x plus 2y plus 2xy square.", "en");
  assert.equal(line.kind, "maths");
  assert.equal(line.text, "40x + 2y + 2xy²");
  assert.equal(readWorkingLines("the mass is 5kg", "en")[0].kind, "words");
});

test("\"raised to\" is a power and a bare \"bracket\" opens then closes", () => {
  const [line] = readWorkingLines("Integral of bracket 4x raised to 6 minus 2x cube plus 7x minus 4 bracket dx.", "en");
  assert.equal(line.kind, "maths");
  assert.equal(line.text, "∫ (4x⁶ − 2x³ + 7x − 4) dx");
  assert.equal(readWorkingLines("bracket x plus 1 bracket square", "en")[0].text, "(x + 1)²");
  // An integral with no "d x" asks where it ends, instead of turning into words.
  assert.equal(readWorkingLines("Integral 4x raised to 6 minus 2x cube.", "en")[0].kind, "ask");
});

test("\"limit extends to\" is the speech engine mishearing \"limit x tends to\"", () => {
  assert.equal(readWorkingLines("Limit extends to 0 bracket sin 3x close bracket upon x.", "en")[0].text, "lim(x→0) ((sin 3x)/x)");
});
