import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, toParagraphs } from "../lib/store.js";
import { parse } from "../public/js/commands.js";
import { readSpelling, spellOut } from "../public/js/spelling.js";

const running = { started: true };

function seat() {
  const store = new Store();
  const { code } = store.createRoom({ demo: "maths" });
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "101", lang: "en" }).token);
  store.apply(s, { type: "start" });
  const q = "q1";
  store.apply(s, { type: "nav", q });
  for (const text of ["2x + 3 = 11", "2x = 8", "x = 5"]) store.apply(s, { type: "dictate", q, text });
  const lines = () => store.candidateView(s).answers[q].filter((i) => i.kind === "text").map((i) => i.text);
  return { store, s, q, lines };
}

test("a line anywhere in the answer can be replaced, added or removed", () => {
  const { store, s, q, lines } = seat();
  store.apply(s, { type: "edit", q, line: 3, text: "x = 4" });
  assert.deepEqual(lines(), ["2x + 3 = 11", "2x = 8", "x = 4"]);
  store.apply(s, { type: "insert", q, line: 1, text: "2x = 11 - 3" });
  assert.deepEqual(lines(), ["2x + 3 = 11", "2x = 11 - 3", "2x = 8", "x = 4"]);
  store.apply(s, { type: "insert", q, line: 0, text: "Given 2x + 3 = 11" });
  assert.equal(lines()[0], "Given 2x + 3 = 11");
  store.apply(s, { type: "remove", q, line: 1 });
  assert.deepEqual(lines(), ["2x + 3 = 11", "2x = 11 - 3", "2x = 8", "x = 4"]);
});

test("a line that is not there is refused, and every change stays in the log", () => {
  const { store, s, q, lines } = seat();
  for (const bad of [{ type: "edit", line: 4, text: "x" }, { type: "remove", line: 0 }, { type: "insert", line: 9, text: "x" }, { type: "edit", line: 1, text: " " }]) {
    assert.throws(() => store.apply(s, { ...bad, q }), bad.type + " " + bad.line);
  }
  assert.equal(lines().length, 3);
  store.apply(s, { type: "edit", q, line: 2, text: "2x = 8." });
  store.apply(s, { type: "remove", q, line: 1 });
  const script = store.scriptView(s);
  assert.equal(script.integrity.corrections, 1);
  assert.equal(script.integrity.deletions, 1);
  assert.equal(script.integrity.ok, true, "the hash chain still verifies");
  const edit = s.events.find((e) => e.type === "edit");
  assert.equal(edit.was, "2x = 8", "the log keeps what the line said before");
});

test("numerical working keeps one line per step after edits, and paragraph breaks survive", () => {
  const items = [
    { kind: "text", text: "a" }, { kind: "para" }, { kind: "text", text: "b" }, { kind: "text", text: "c" },
  ];
  assert.deepEqual(toParagraphs(items), ["a", "b c"]);
  assert.deepEqual(toParagraphs(items, true), ["a", "b", "c"]);
});

test("line commands are understood in English and Hindi, and sentences about lines are written down", () => {
  const cases = {
    "read line 2": ["read", 2], "Line two.": ["read", 2], "What does line 3 say?": ["read", 3],
    "replace line 2": ["replace", 2], "Change the second line": ["replace", 2], "replace step 2": ["replace", 2],
    "insert after line 2": ["insert", 2], "add a line before line 1": ["insert", 0],
    "delete line 2": ["remove", 2], "remove the third line": ["remove", 3],
    "दूसरी लाइन पढ़ो": ["read", 2], "लाइन दो बदलो": ["replace", 2], "लाइन दो के बाद जोड़ो": ["insert", 2],
    "लाइन तीन हटा दो": ["remove", 3],
  };
  for (const [said, [action, line]] of Object.entries(cases)) {
    const got = parse(said, running);
    assert.deepEqual([got.type, got.action, got.line], ["line", action, line], said);
  }
  // Counting from the end still deletes the last lines.
  assert.deepEqual(parse("delete the last two lines", running), { kind: "command", type: "delete", n: 2 });
  assert.equal(parse("आखिरी दो लाइन हटाओ", running).type, "delete");
  for (const said of ["Step 2.", "The line 2 of the poem is about hope", "Draw a line 5 cm long"]) {
    assert.equal(parse(said, running).kind, "dictation", said);
  }
  assert.equal(parse("Spell it.", running).type, "spell");
});

test("a spelled word is read however the speech engine writes the letters", () => {
  for (const said of ["C A U C H Y", "C-A-U-C-H-Y.", "c, a, u, c, h, y", "see ay you see aitch why", "CAUCHY"]) {
    assert.equal(readSpelling(said), "cauchy", said);
  }
  assert.equal(readSpelling("capital C a u c h y"), "Cauchy");
  assert.equal(readSpelling("double you a t t"), "watt");
  assert.equal(readSpelling("capital n e w space t o n"), "New ton");
  assert.equal(readSpelling("this is not spelling"), null);
  assert.equal(spellOut("Cauchy"), "C, A, U, C, H, Y");
});
