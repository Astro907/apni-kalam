import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, parseGoto, formatDictation, normalize } from "../public/js/commands.js";

const running = { started: true };

test("commands are understood in English, Hindi and Hinglish", () => {
  const cases = [
    ["next question", "next"],
    ["अगला प्रश्न", "next"],
    ["agla sawal", "next"],
    ["पिछला सवाल", "previous"],
    ["repeat question", "question"],
    ["प्रश्न दोहराओ", "question"],
    ["read back", "answer"],
    ["उत्तर सुनाओ", "answer"],
    ["पढ़कर सुनाओ", "answer"],
    ["delete last sentence", "delete"],
    ["आखिरी वाक्य हटाओ", "delete"],
    ["new paragraph", "paragraph"],
    ["नया पैराग्राफ", "paragraph"],
    ["time left", "time"],
    ["कितना समय बचा है", "time"],
    ["submit", "submit"],
    ["जमा करो", "submit"],
    ["help", "help"],
    ["मदद", "help"],
    ["धीरे", "slower"],
  ];
  for (const [said, type] of cases) assert.equal(parse(said, running).type, type, said);
});

test("a command has to be the whole utterance", () => {
  assert.equal(parse("the next step is to collect rain water", running).kind, "dictation");
  assert.equal(parse("समय का सदुपयोग करना चाहिए", running).kind, "dictation");
});

test("speech engine punctuation and capitals do not get in the way", () => {
  assert.equal(parse("Next question.", running).type, "next");
  assert.equal(parse("अगला प्रश्न।", running).type, "next");
});

test("going to a question by number", () => {
  assert.equal(parseGoto("question 3"), 3);
  assert.equal(parseGoto("go to question three"), 3);
  assert.equal(parseGoto("प्रश्न नंबर तीन"), 3);
  assert.equal(parseGoto("तीसरा प्रश्न"), 3);
  assert.equal(parseGoto("3 नंबर सवाल पर जाओ"), 3);
  assert.equal(parseGoto("प्रश्न ५"), 5);
  assert.equal(parseGoto("question to"), 2);
  assert.equal(parseGoto("question mark"), null);
  assert.deepEqual(parse("sawal number 4", running), { kind: "command", type: "goto", n: 4 });
});

test("yes, no and start are commands only in the right moment", () => {
  assert.equal(parse("yes", running).kind, "dictation");
  assert.equal(parse("yes", { ...running, pendingSubmit: true }).type, "confirm");
  assert.equal(parse("हाँ", { ...running, pendingSubmit: true }).type, "confirm");
  assert.equal(parse("हां", { ...running, pendingSubmit: true }).type, "confirm");
  assert.equal(parse("नहीं", { ...running, pendingSubmit: true }).type, "cancel");
  assert.equal(parse("start", running).kind, "dictation");
  assert.equal(parse("start", { started: false }).type, "start");
});

test("spoken punctuation becomes marks and the words stay exactly as said", () => {
  assert.equal(
    formatDictation("rain water is stored full stop it recharges ground water full stop", "en"),
    "Rain water is stored. It recharges ground water."
  );
  assert.equal(formatDictation("वर्षा का जल जमा करते हैं पूर्ण विराम", "hi"), "वर्षा का जल जमा करते हैं।");
  assert.equal(formatDictation("first comma second question mark", "en", { startsSentence: false }), "first, second?");
  assert.equal(formatDictation("full stop", "en"), ".");
});

test("English capitals follow the previous sentence", () => {
  assert.equal(formatDictation("and it saves water", "en", { startsSentence: false }), "and it saves water");
  assert.equal(formatDictation("it saves water", "en", { startsSentence: true }), "It saves water");
});

test("normalize treats nukta, chandrabindu and Devanagari digits consistently", () => {
  assert.equal(normalize("पढ़ो"), normalize("पढो"));
  assert.equal(normalize("हाँ"), normalize("हां"));
  assert.equal(normalize("प्रश्न ३"), "प्रश्न 3");
});
