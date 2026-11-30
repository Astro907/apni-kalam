import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, parseGoto, formatDictation, normalize } from "../public/js/commands.js";
import { findLanguage, instructionLanguage, languageName } from "../public/js/languages.js";

const running = { started: true };

test("the main commands work in all nine answer languages", () => {
  const cases = [
    ["அடுத்த கேள்வி", "next"],
    ["நெக்ஸ்ட்", "next"],
    ["తదుపరి ప్రశ్న", "next"],
    ["ಮುಂದಿನ ಪ್ರಶ್ನೆ", "next"],
    ["അടുത്ത ചോദ്യം", "next"],
    ["পরের প্রশ্ন", "next"],
    ["पुढचा प्रश्न", "next"],
    ["આગળનો પ્રશ્ન", "next"],
    ["உதவி", "help"],
    ["জমা দাও", "submit"],
    ["ಸಲ್ಲಿಸು", "submit"],
    ["ഉത്തരം വായിക്കൂ", "answer"],
    ["అవును", "dictation"],
  ];
  for (const [said, type] of cases) {
    const result = parse(said, running);
    assert.equal(type === "dictation" ? result.kind : result.type, type, said);
  }
});

test("zero-width joiners inside Malayalam and Telugu words do not break a match", () => {
  assert.equal(parse("టీచర్‌ని పిలువు", running).type, "call");
  assert.equal(normalize("ടീച്ചറെ‍ വിളിക്കൂ"), normalize("ടീച്ചറെ വിളിക്കൂ"));
});

test("students can call the invigilator and turn the screen off by voice", () => {
  for (const said of ["call sir", "Call madam.", "sir", "मैडम को बुलाओ"]) {
    assert.equal(parse(said, running).type, "call", said);
  }
  assert.equal(parse("screen off", running).type, "screenOff");
  assert.equal(parse("स्क्रीन चालू करो", running).type, "screenOn");
});

test("yes and no in other languages count only while the app is asking", () => {
  const asking = { ...running, asking: true };
  assert.equal(parse("हो", asking).type, "confirm");
  assert.equal(parse("ஆம்", asking).type, "confirm");
  assert.equal(parse("না", asking).type, "cancel");
  assert.equal(parse("না", running).kind, "dictation");
});

test("English commands written in another script by that language's speech engine", () => {
  assert.equal(parse("கால் சார்", running).type, "call");
  assert.equal(parse("ಕಾಲ್ ಮೇಡಂ", running).type, "call");
  assert.equal(parse("ஸ்டார்ட்", {}).type, "start");
  assert.equal(parse("எஸ்", { ...running, asking: true }).type, "confirm");
  assert.equal(parse("எஸ்", running).kind, "dictation");
});

test("question numbers in other scripts and languages", () => {
  assert.equal(parseGoto("கேள்வி மூன்று"), 3);
  assert.equal(parseGoto("கேள்வி ௩"), 3);
  assert.equal(parseGoto("প্রশ্ন ৪"), 4);
  assert.equal(parseGoto("ಪ್ರಶ್ನೆ ಎರಡು"), 2);
  assert.equal(parseGoto("પ્રશ્ન 5"), 5);
});

test("Hindi and Bengali sentences end with a danda, the others with a full stop", () => {
  assert.equal(formatDictation("বৃষ্টির জল জমা হয় দাঁড়ি", "bn"), "বৃষ্টির জল জমা হয়।");
  assert.equal(formatDictation("மழை நீர் சேமிப்பு முற்றுப்புள்ளி", "ta"), "மழை நீர் சேமிப்பு.");
});

test("a language is found from its name in English, Hindi or its own script", () => {
  assert.equal(findLanguage("Tamil"), "ta");
  assert.equal(findLanguage("तमिल"), "ta");
  assert.equal(findLanguage("தமிழ்"), "ta");
  assert.equal(findLanguage("in Kannada please"), "kn");
  assert.equal(findLanguage("बांग्ला"), "bn");
  assert.equal(findLanguage("hi"), "hi");
  assert.equal(findLanguage("hi there"), null);
  assert.equal(findLanguage("photosynthesis"), null);
});

test("English, Hindi, Marathi, Kannada and Tamil students hear the whole exam in their own language", () => {
  assert.equal(instructionLanguage("hi"), "hi");
  assert.equal(instructionLanguage("mr"), "mr");
  assert.equal(instructionLanguage("kn"), "kn");
  assert.equal(instructionLanguage("ta", "en"), "ta");
  assert.equal(instructionLanguage("en", "hi"), "en");
  // Other languages hear the room's instruction language.
  assert.equal(instructionLanguage("te", "en"), "en");
  assert.equal(instructionLanguage("gu", "hi"), "hi");
  // A seat with no Kannada voice falls back to the room's language.
  assert.equal(instructionLanguage("kn", "en", (code) => code !== "kn"), "en");
  assert.equal(languageName("en", "kn"), "ಇಂಗ್ಲಿಷ್");
  assert.equal(languageName("kn", "ta"), "கன்னடம்");
  assert.equal(findLanguage("ಕನ್ನಡ"), "kn");
  assert.equal(findLanguage("தமிழ்"), "ta");
  // A seat that cannot read Marathi aloud falls back to the room's language.
  assert.equal(instructionLanguage("mr", "hi", (code) => code !== "mr"), "hi");
  assert.equal(languageName("ta", "hi"), "तमिल");
  assert.equal(languageName("ta", "mr"), "तमिळ");
  assert.equal(languageName("en", "mr"), "इंग्रजी");
  assert.equal(languageName("ta", "en"), "Tamil");
  assert.equal(findLanguage("इंग्रजी"), "en");
  assert.equal(findLanguage("तमिळ"), "ta");
});
