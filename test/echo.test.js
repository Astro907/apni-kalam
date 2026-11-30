import { test } from "node:test";
import assert from "node:assert/strict";
import { findEchoes } from "../lib/echo.js";

const at = (seconds) => new Date(Date.UTC(2026, 10, 30, 10, 0, 0) + seconds * 1000).toISOString();
const sentence = "rain water harvesting means collecting rain from roofs and storing it in tanks";

test("a phrase repeated at another seat soon after is flagged, with the right direction", () => {
  const flags = findEchoes([
    { seat: 2, dictations: [{ t: at(0), text: sentence }] },
    { seat: 4, dictations: [{ t: at(40), text: "Rain water harvesting means collecting rain from roofs and storing it in tanks." }] },
  ]);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].sourceSeat, 2);
  assert.equal(flags[0].echoSeat, 4);
  assert.ok(flags[0].echoedWords >= 10);
  assert.equal(flags[0].examples[0].gapSeconds, 40);
});

test("the same words said much later are not flagged", () => {
  const flags = findEchoes([
    { seat: 1, dictations: [{ t: at(0), text: sentence }] },
    { seat: 2, dictations: [{ t: at(600), text: sentence }] },
  ]);
  assert.deepEqual(flags, []);
});

test("phrases from the question paper are ignored", () => {
  const paper = ["What is rainwater harvesting? Write two of its benefits."];
  const flags = findEchoes(
    [
      { seat: 1, dictations: [{ t: at(0), text: "what is rainwater harvesting write two of its benefits" }] },
      { seat: 2, dictations: [{ t: at(30), text: "What is rainwater harvesting? Write two of its benefits." }] },
    ],
    paper
  );
  assert.deepEqual(flags, []);
});

test("a short common phrase does not raise a flag", () => {
  const flags = findEchoes([
    { seat: 1, dictations: [{ t: at(0), text: "it is very important to save water" }] },
    { seat: 2, dictations: [{ t: at(20), text: "it is very important to plant trees" }] },
  ]);
  assert.deepEqual(flags, []);
});

test("works the same for Hindi answers", () => {
  const hindi = "वर्षा जल संचयन में छत का पानी टंकी में जमा किया जाता है और बाद में उसका उपयोग होता है";
  const flags = findEchoes([
    { seat: 5, dictations: [{ t: at(0), text: hindi }] },
    { seat: 6, dictations: [{ t: at(25), text: hindi + "।" }] },
  ]);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].sourceSeat, 5);
});
