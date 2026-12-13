import { test } from "node:test";
import assert from "node:assert/strict";
import { speakMathsText } from "../public/js/speak-maths.js";

test("printed maths in a question is read as words, not skipped", () => {
  assert.equal(
    speakMathsText("∫4⁢𝑥6−2⁢𝑥3+7⁢𝑥−4𝑑⁢𝑥"),
    "integral of 4 x to the power 6 minus 2 x cubed plus 7 x minus 4 d x"
  );
  assert.equal(speakMathsText("Prove that sin²θ + cos²θ = 1."), "Prove that sine squared theta plus cos squared theta equals 1.");
  assert.equal(speakMathsText("Find dy/dx if y = x³ + 2x."), "Find d y by d x if y equals x cubed plus 2 x.");
  assert.equal(speakMathsText("Evaluate lim x→0 sin x/x."), "Evaluate limit x tends to 0 sine x over x.");
  assert.equal(speakMathsText("a well-known fact"), "a well-known fact", "a hyphen inside a word is not minus");
});

test("pasted maths shows its lost powers raised, and ordinary text is untouched", async () => {
  const { showMathsText } = await import("../public/js/speak-maths.js");
  assert.equal(showMathsText("∫4⁢𝑥6−2⁢𝑥3+7⁢𝑥−4𝑑⁢𝑥"), "∫4𝑥⁶−2𝑥³+7𝑥−4𝑑𝑥");
  assert.equal(showMathsText("Question 22. Find Q2 in 2x + 3"), "Question 22. Find Q2 in 2x + 3");
});
