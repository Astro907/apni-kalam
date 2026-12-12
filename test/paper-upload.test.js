// An uploaded paper is encoded into structured questions: text, spoken form, answer type, given data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaper } from "../lib/paper.js";
import { Store } from "../lib/store.js";

const PHYSICS = [
  "1. A ball is dropped from 20 m. Find the time it takes to reach the ground. [3]",
  "type: numerical",
  "say: A ball is dropped from twenty metres. Find the time it takes to reach the ground.",
  "given: h = 20 m | height, twenty metres",
  "constant: g = 9.8 m/s² | g, nine point eight metres per second squared",
  "2. State Newton's first law of motion. [2]",
].join("\n");

test("detail lines attach to the question above them", () => {
  const paper = parsePaper({ text: PHYSICS, lang: "en", title: "Physics" });
  assert.equal(paper.questions.length, 2);
  const [q1, q2] = paper.questions;
  assert.equal(q1.text.en, "A ball is dropped from 20 m. Find the time it takes to reach the ground.");
  assert.equal(q1.marks, 3);
  assert.equal(q1.answerType, "numerical");
  assert.equal(q1.spoken.en, "A ball is dropped from twenty metres. Find the time it takes to reach the ground.");
  assert.deepEqual(q1.given, [
    { kind: "given", text: "h = 20 m", spoken: "height, twenty metres" },
    { kind: "constant", text: "g = 9.8 m/s²", spoken: "g, nine point eight metres per second squared" },
  ]);
  assert.equal(q2.answerType, "text");
  assert.equal(q2.given, undefined);
});

test("Hindi keywords work, and a value without a spoken form is read as written", () => {
  const paper = parsePaper({ text: "प्रश्न 1. 30 का आधा कितना है? [1]\nप्रकार: संख्यात्मक\nदिया: x = 30", lang: "hi" });
  assert.equal(paper.questions[0].answerType, "numerical");
  assert.deepEqual(paper.questions[0].given, [{ kind: "given", text: "x = 30", spoken: "x = 30" }]);
});

test("mistakes in an uploaded paper name the line", () => {
  assert.throws(() => parsePaper({ text: "given: h = 20 m\n1. Question [2]" }), /Line 1: .*after the question/);
  assert.throws(() => parsePaper({ text: "Q [1]\ntype: essay" }), /Line 2: unknown answer type/);
  assert.throws(() => parsePaper({ text: "Q [1]\ngiven:" }), /Line 2: nothing after the colon/);
});

test("the seat hears the spoken form and gets the given data; the script lists it", () => {
  const store = new Store();
  const { code } = store.createRoom({ paperText: PHYSICS, paperLang: "en" });
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "R1", lang: "en" }).token);
  store.apply(s, { type: "start" });
  const q = store.candidateView(s).questions.find((x) => x.id === "q1");
  assert.equal(q.spoken, "A ball is dropped from twenty metres. Find the time it takes to reach the ground.");
  assert.equal(q.answerType, "numerical");
  assert.equal(q.given.length, 2);
  const plain = store.candidateView(s).questions.find((x) => x.id === "q2");
  assert.equal(plain.spoken, undefined, "no spoken form: the text is read");
  assert.deepEqual(store.scriptView(s).questions[0].given, ["h = 20 m", "g = 9.8 m/s²"]);
});

test("a numerical answer keeps each spoken step on its own line in the script", () => {
  const store = new Store();
  const { code } = store.createRoom({ paperText: PHYSICS, paperLang: "en" });
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "R1", lang: "en" }).token);
  store.apply(s, { type: "start" });
  store.apply(s, { type: "dictate", q: "q1", text: "h = 1/2 g t²" });
  store.apply(s, { type: "dictate", q: "q1", text: "20 = 4.9 t²" });
  store.apply(s, { type: "dictate", q: "q2", text: "An object stays at rest" });
  store.apply(s, { type: "dictate", q: "q2", text: "unless a force acts on it." });
  const [numerical, written] = store.scriptView(s).questions;
  assert.deepEqual(numerical.paragraphs, ["h = 1/2 g t²", "20 = 4.9 t²"]);
  assert.deepEqual(written.paragraphs, ["An object stays at rest unless a force acts on it."]);
});
