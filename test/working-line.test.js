// A line of numerical working, as students say it, goes through the maths engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWorkingLine, speakWorking } from "../public/js/working-line.js";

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
