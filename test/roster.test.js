import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaper, parseRoster, rollFromSpeech, matchRoster } from "../lib/paper.js";
import { Store } from "../lib/store.js";

test("a teacher's own paper: numbering dropped, marks read from brackets", () => {
  const paper = parsePaper({
    text: "1. What is photosynthesis? [3]\n\nQ2) Name two rivers of India. [2 marks]\n(c) Explain gravity.",
    lang: "en",
    title: "Science Unit Test",
    durationMinutes: 45,
  });
  assert.equal(paper.questions.length, 3);
  assert.deepEqual(
    paper.questions.map((q) => [q.text.en, q.marks]),
    [
      ["What is photosynthesis?", 3],
      ["Name two rivers of India.", 2],
      ["Explain gravity.", null],
    ]
  );
  assert.equal(paper.title.en, "Science Unit Test");
  assert.deepEqual(paper.languages, ["en"]);
  assert.throws(() => parsePaper({ text: "   ", lang: "en" }), /at least one question/);
  assert.equal(parsePaper({ text: "प्रश्न 1. प्रकाश संश्लेषण क्या है? [3 अंक]", lang: "hi" }).questions[0].text.hi, "प्रकाश संश्लेषण क्या है?");
});

test("a class list: header skipped, languages by name, mistakes explained", () => {
  const roster = parseRoster("Roll, Name, Language\nR101, Priya Sharma, Hindi\nR102\tAman\tEnglish\nR103, Kavya, தமிழ்\nR104");
  assert.deepEqual(roster, [
    { roll: "R101", name: "Priya Sharma", lang: "hi" },
    { roll: "R102", name: "Aman", lang: "en" },
    { roll: "R103", name: "Kavya", lang: "ta" },
    { roll: "R104", name: "", lang: "en" },
  ]);
  assert.throws(() => parseRoster("R1, A, Klingon"), /line 1: unknown language/);
  assert.throws(() => parseRoster("R1, A\nr1, B"), /listed twice/);
  assert.throws(() => parseRoster("R 1, A"), /roll number can use/);
});

test("roll numbers as speech engines write them", () => {
  assert.equal(rollFromSpeech("103"), "103");
  assert.equal(rollFromSpeech("1 0 3"), "103");
  assert.equal(rollFromSpeech("one zero three"), "103");
  assert.equal(rollFromSpeech("R 103"), "R103");
  assert.equal(rollFromSpeech("My roll number is R103."), "R103");
  assert.equal(rollFromSpeech("I am 103"), "103");
  assert.equal(rollFromSpeech("double five seven"), "557");
  assert.equal(rollFromSpeech("एक शून्य तीन"), "103");
  assert.equal(rollFromSpeech("१०३"), "103");
  assert.equal(rollFromSpeech("good morning"), "");
});

test("finding a student: exact match first, then the digits alone if only one student has them", () => {
  const roster = [
    { roll: "R-103", name: "Sana", lang: "hi" },
    { roll: "R104", name: "Ravi", lang: "en" },
    { roll: "S104", name: "Meera", lang: "ta" },
  ];
  assert.equal(matchRoster(roster, "R103").name, "Sana");
  assert.equal(matchRoster(roster, "103").name, "Sana");
  assert.equal(matchRoster(roster, "104"), null, "two students end in 104");
  assert.equal(matchRoster(roster, "S104").name, "Meera");
});

test("voice login with a class list, then the answer language and paper language follow", () => {
  const store = new Store();
  const { code } = store.createRoom({
    paperText: "What is rain? [2]\nWhat is a river? [2]\nWhat is a cloud? [2]",
    paperLang: "en",
    rosterText: "R101, Priya, Hindi\nR103, Kavya, Tamil",
    durationMinutes: 30,
  });
  const room = store.room(code);
  assert.equal(store.roomInfo(room).hasRoster, true);
  assert.equal(store.roomInfo(room).extraMinutes, 10);

  const found = store.lookupStudent(room, { spoken: "one zero three" });
  assert.deepEqual(found, { roll: "R103", name: "Kavya", lang: "ta", known: true });
  assert.throws(() => store.lookupStudent(room, { spoken: "999" }), /not on the list/);
  assert.throws(() => store.join({ room: code, seat: 9, key: store.seatKey(code, 9), roll: "R999" }), /not on the list/);

  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "r103" }).token);
  assert.equal(s.roll, "R103");
  assert.equal(s.lang, "ta");
  assert.equal(s.uiLang, "ta", "a Tamil student hears the instructions in Tamil");
  assert.equal(s.paperLang, "en", "the paper only exists in English");
  store.apply(s, { type: "start" });
  assert.equal(store.candidateView(s).questions[0].text.startsWith("What is"), true);
  assert.equal(Date.parse(s.endsAt) - Date.parse(s.startedAt), 40 * 60000);

  const hindi = store.sessionForToken(store.join({ room: code, seat: 2, key: store.seatKey(code, 2), roll: "R101" }).token);
  assert.equal(hindi.uiLang, "hi");
  assert.equal(store.roomView(room).waiting.length, 0);
});

test("a call reaches the invigilator and stays until it is marked attended", () => {
  const store = new Store();
  const { code, pin } = store.createRoom();
  const s = store.sessionForToken(store.join({ room: code, seat: 4, key: store.seatKey(code, 4), roll: "R4", lang: "en" }).token);
  store.apply(s, { type: "check", mic: true, voice: false, engine: "browser" });
  store.apply(s, { type: "call" });
  store.apply(s, { type: "call" }); // a second call within 10 seconds is not logged again
  let seat = store.roomView(store.checkPin(code, pin)).seats[0];
  assert.equal(seat.calling, true);
  assert.equal(seat.calls, 1);
  assert.deepEqual(seat.check, { mic: true, voice: false, engine: "browser" });
  store.ackCall(store.checkPin(code, pin), 4);
  seat = store.roomView(store.checkPin(code, pin)).seats[0];
  assert.equal(seat.calling, false);
  assert.equal(seat.logOk, true);
  assert.equal(s.events.some((e) => e.type === "ack"), true);
});

test("practice rooms disappear after 12 hours", () => {
  let t = Date.UTC(2026, 10, 30, 8, 0, 0);
  const store = new Store({ now: () => t });
  const { code } = store.createRoom({ practice: true });
  store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "P1" });
  t += 13 * 60 * 60 * 1000;
  store.createRoom();
  assert.throws(() => store.room(code), /No exam room/);
  assert.equal(Object.keys(store.sessions).length, 0);
});

test("the demo paper shows in each student's own language, and is read aloud in one the seat can speak", () => {
  const store = new Store();
  const { code } = store.createRoom();
  const join = (seat, roll, lang, speaks) =>
    store.sessionForToken(store.join({ room: code, seat, key: store.seatKey(code, seat), roll, lang, speaks }).token);
  const everyVoice = ["en", "hi", "mr", "bn", "ta", "te", "kn", "ml", "gu"];

  // Marathi: instructions, buttons and paper all in Marathi (a Hindi voice can read it).
  const marathi = join(1, "101", "mr", ["en", "hi", "mr", "ta"]);
  assert.equal(marathi.uiLang, "mr");
  assert.equal(marathi.paperLang, "mr");
  store.apply(marathi, { type: "start" });
  const view = store.candidateView(marathi);
  assert.match(view.title, /इयत्ता 10/);
  assert.ok(view.questions.every((q) => /[ऀ-ॿ]/.test(q.text)), "every question is in Devanagari");

  assert.ok(view.questions.every((q) => q.spoken === undefined), "read aloud as shown");

  // Telugu on a laptop with no Telugu voice: the paper shows in Telugu and is read aloud in English.
  const telugu = join(2, "102", "te", ["en", "hi", "mr", "ta"]);
  assert.deepEqual([telugu.uiLang, telugu.paperLang, telugu.readLang], ["en", "te", "en"]);
  store.apply(telugu, { type: "start" });
  const teluguView = store.candidateView(telugu);
  assert.ok(teluguView.questions.every((q) => /[ఀ-౿]/.test(q.text) && /^[\x00-\x7F]+$/.test(q.spoken)));
  // The same student on a laptop that has a Telugu voice hears the Telugu paper.
  const withVoice = join(3, "103", "te", everyVoice);
  assert.deepEqual([withVoice.paperLang, withVoice.readLang], ["te", "te"]);
  // A seat that does not say what it can read gets the student's own language.
  assert.equal(join(4, "104", "ta").readLang, "ta");
  const tamil = join(5, "105", "ta", ["en", "nonsense"]);
  assert.deepEqual([tamil.screenLang, tamil.paperLang, tamil.readLang], ["ta", "ta", "en"]);
});

test("every demo paper has each question in each of its languages, and a language paper only in its own", async () => {
  const { DEMO_PAPERS } = await import("../lib/demo-papers.js");
  for (const [id, paper] of Object.entries(DEMO_PAPERS)) {
    assert.ok(paper.questions.length >= 3, id);
    for (const lang of paper.languages) {
      assert.ok(paper.title[lang], id + " has a title in " + lang);
      for (const q of paper.questions) assert.ok(q.text[lang], id + " " + q.id + " in " + lang);
    }
    if (paper.answerLang) assert.deepEqual(paper.languages, [paper.answerLang], id);
  }
  for (const id of ["science", "history", "geography"]) {
    assert.deepEqual(DEMO_PAPERS[id].languages, ["en", "hi", "mr", "kn", "ta"], id);
    assert.equal(DEMO_PAPERS[id].answerLang, undefined, id + " is answered in the student's own language");
  }
});

test("Science is answered in the student's own language, a language paper in its own", () => {
  const store = new Store();
  const five = ["en", "hi", "mr", "kn", "ta"];
  const seatIn = (demo, lang, speaks = five) => {
    const { code } = store.createRoom({ demo });
    return store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "101", lang, speaks }).token);
  };

  // Science in Kannada: instructions, paper and answers all in Kannada.
  const science = seatIn("science", "kn");
  assert.deepEqual([science.lang, science.uiLang, science.paperLang], ["kn", "kn", "kn"]);
  store.apply(science, { type: "start" });
  assert.ok(store.candidateView(science).questions.every((q) => /[ಀ-೿]/.test(q.text)), "every question is in Kannada");
  assert.equal(store.candidateView(science).langFromPaper, false);
  // History in Tamil, Geography in Marathi.
  assert.deepEqual([seatIn("history", "ta").paperLang, seatIn("geography", "mr").paperLang], ["ta", "mr"]);
  // Science in Kannada on a laptop with no Kannada voice: the screen stays in Kannada, the voice
  // reads the English version, and the student still answers in Kannada.
  const noVoice = seatIn("science", "kn", ["en", "hi", "mr", "ta"]);
  assert.deepEqual(
    [noVoice.lang, noVoice.uiLang, noVoice.screenLang, noVoice.paperLang, noVoice.readLang],
    ["kn", "en", "kn", "kn", "en"]
  );
  store.apply(noVoice, { type: "start" });
  const shown = store.candidateView(noVoice);
  assert.match(shown.title, /[ಀ-೿]/);
  assert.match(shown.spokenTitle, /Science/);
  assert.ok(shown.questions.every((q) => /[ಀ-೿]/.test(q.text) && /^[\x00-\x7F]+$/.test(q.spoken)), "shown in Kannada, read in English");

  // A Kannada student taking the English paper is heard, and answers, in English.
  const english = seatIn("english", "kn");
  assert.deepEqual([english.lang, english.uiLang, english.paperLang], ["en", "en", "en"]);
  assert.equal(store.candidateView(english).langFromPaper, true);
  // The Kannada, Tamil, Hindi and Marathi papers are answered in their own languages.
  for (const [demo, lang] of [["kannada", "kn"], ["tamil", "ta"], ["hindi", "hi"], ["marathi", "mr"]]) {
    const s = seatIn(demo, "en");
    assert.deepEqual([s.lang, s.uiLang, s.paperLang], [lang, lang, lang], demo);
  }
  // The seat knows before login, so it does not ask a student taking a language paper for a language.
  const { code } = store.createRoom({ demo: "tamil" });
  assert.equal(store.roomInfo(store.room(code)).answerLang, "ta");
  assert.equal(store.roomInfo(store.room(store.createRoom({ demo: "science" }).code)).answerLang, null);
  // An unknown name falls back to the mixed demo paper.
  assert.equal(store.room(store.createRoom({ demo: "__proto__" }).code).paper.questions.length, 5);
});

test("a teacher's own language paper is answered in the language of its questions", () => {
  const paper = parsePaper({ text: "Write a letter to your friend. [5]", lang: "en", languagePaper: true });
  assert.equal(paper.answerLang, "en");
  assert.equal(parsePaper({ text: "What is gravity? [2]", lang: "en" }).answerLang, undefined);
  const store = new Store();
  const { code } = store.createRoom({ paperText: "ಒಂದು ಪತ್ರ ಬರೆಯಿರಿ. [5]", paperLang: "kn", languagePaper: true });
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "7", lang: "hi" }).token);
  assert.equal(s.lang, "kn");
});

test("the maths paper is numerical, and a Hindi student hears its values in Hindi", () => {
  const store = new Store();
  const { code } = store.createRoom({ demo: "maths" });
  const join = (lang, roll) => store.sessionForToken(
    store.join({ room: code, seat: Number(roll) - 100, key: store.seatKey(code, Number(roll) - 100), roll, lang, speaks: ["en", "hi"] }).token
  );
  const hindi = join("hi", "101");
  store.apply(hindi, { type: "start" });
  const circle = store.candidateView(hindi).questions.find((q) => q.id === "q2");
  assert.equal(circle.answerType, "numerical");
  assert.deepEqual(circle.given.map((g) => g.text), ["r = 7 cm", "π = 22/7"]);
  assert.equal(circle.given[0].spoken, "त्रिज्या, सात सेंटीमीटर");
  const english = join("en", "102");
  store.apply(english, { type: "start" });
  assert.equal(store.candidateView(english).questions.find((q) => q.id === "q2").given[0].spoken, "radius, seven centimetres");
});
