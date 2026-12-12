import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, fold, formatDictation, mentionsStart, cleanSpeech, COMMAND_TYPES, COMMAND_PHRASES, NATIVE_COMMANDS } from "../public/js/commands.js";
import { TEXT, LABELS } from "../public/js/seat-text.js";

const running = { started: true };
const asking = { started: true, asking: true };
// Start counts only before the exam, yes and no only while the seat is asking.
const contextFor = (type) =>
  type === "start" ? { started: false } : type === "confirm" || type === "cancel" ? asking : running;

test("every command can be said in every answer language", () => {
  for (const [lang, commands] of Object.entries(NATIVE_COMMANDS)) {
    for (const type of COMMAND_TYPES) {
      const phrases = commands[type] || [];
      assert.ok(phrases.length > 0, lang + " has no words for " + type);
      for (const said of phrases) assert.equal(parse(said, contextFor(type)).type, type, lang + ": " + said);
    }
  }
});

test("no phrase means two different commands", () => {
  const owner = new Map();
  for (const [type, phrases] of Object.entries(COMMAND_PHRASES)) {
    for (const phrase of phrases) {
      assert.ok(!owner.has(phrase), `"${phrase}" is both ${owner.get(phrase)} and ${type}`);
      owner.set(phrase, type);
    }
  }
});

test("the words on the seat's own buttons work as spoken commands, in English, Hindi, Marathi, Kannada and Tamil", () => {
  const types = ["question", "answer", "last", "delete", "paragraph", "previous", "next", "time", "call", "screenOff", "screenOn", "help", "submit"];
  for (const [lang, labels] of Object.entries(LABELS)) {
    for (const type of types) assert.equal(parse(labels[type], running).type, type, lang + " button: " + labels[type]);
    assert.equal(parse(labels.startExam, { started: false }).type, "start", lang + " button: " + labels.startExam);
  }
});

test("every command the help lists is one the seat understands", () => {
  for (const [lang, text] of Object.entries(TEXT)) {
    const items = text.help
      .replace(/^[^:.]+[:.]\s*/, "") // "Commands." or "कमांड:"
      .split(/[.।]\s*/)
      .flatMap((item) => item.split(/,\s*(?:or|या|किंवा|ಅಥವಾ|அல்லது)\s+/))
      .map((item) => item.trim())
      .filter((item) => item && !/full stop|पूर्ण\s?विराम|पूर्णविराम|ಪೂರ್ಣವಿರಾಮ|முற்றுப்புள்ளி|a number|और उसका|त्याचा/i.test(item));
    for (const item of items) {
      const result = parse(item, running);
      assert.equal(result.kind, "command", lang + ': "' + item + '" is not understood');
    }
  }
});

test("the seat has every message in English, Hindi, Marathi, Kannada and Tamil", () => {
  for (const table of [TEXT, LABELS]) {
    const english = Object.keys(table.en).sort();
    for (const lang of ["hi", "mr", "kn", "ta"]) assert.deepEqual(Object.keys(table[lang]).sort(), english, lang);
  }
});

test("before the exam, anything that says start starts it, unless it also says no", () => {
  for (const said of ["सुरू करें", "चलिए शुरू करते हैं", "हो, सुरू करा", "ok let's begin", "शुरु करो"]) {
    assert.ok(parse(said, { started: false }).type === "start" || mentionsStart(said), said);
  }
  for (const said of ["अभी शुरू मत करो", "don't start yet", "थांबा, नंतर सुरू करू", "मौसम अच्छा है"]) {
    assert.equal(mentionsStart(said), false, said);
  }
});

test("each speech engine's spelling of a command still counts", () => {
  const cases = [
    // with and without the nasal mark
    ["उत्तर सुनें", "answer"],
    ["उत्तर सुने", "answer"],
    ["प्रश्न सुने", "question"],
    ["जमा करे", "submit"],
    ["आखिरी लाइन हटाएं", "delete"],
    ["निरीक्षक को बुलाएं", "call"],
    // long and short vowels, nukta, candra
    ["डिलीट", "delete"],
    ["डिलिट", "delete"],
    ["आख़िरी लाइन सुनो", "last"],
    ["मॅडम", "call"],
    ["कॉल सर", "call"],
    ["कोल सर", "call"],
    ["सुरु करा", "start"],
    // polite forms and the same words said another way
    ["उत्तर सुनो", "answer"],
    ["जवाब सुनाइए", "answer"],
    ["रीड माय आंसर", "answer"],
    ["जमा कीजिए", "submit"],
    ["सर को बुलाइए", "call"],
    ["रुकिए", "stop"],
  ];
  for (const [said, type] of cases) assert.equal(parse(said, contextFor(type)).type, type, said);
  assert.equal(fold("सुनें"), fold("सुने"));
  assert.equal(fold("ચાલૂ"), fold("ચાલુ"));
});

test("a Marathi student can run the whole exam by voice", () => {
  const cases = [
    ["सुरू करा", "start"],
    ["पुढचा प्रश्न", "next"],
    ["मागील प्रश्न", "previous"],
    ["प्रश्न परत वाचा", "question"],
    ["माझे उत्तर वाचा", "answer"],
    ["उत्तर ऐका", "answer"],
    ["शेवटची ओळ वाचा", "last"],
    ["शेवटची ओळ खोडा", "delete"],
    ["नवीन परिच्छेद", "paragraph"],
    ["किती वेळ उरला आहे", "time"],
    ["हळू बोला", "slower"],
    ["भरभर बोला", "faster"],
    ["मदत", "help"],
    ["थांबा", "stop"],
    ["सरांना बोलवा", "call"],
    ["मॅडमना बोलवा", "call"],
    ["स्क्रीन बंद करा", "screenOff"],
    ["स्क्रीन चालू करा", "screenOn"],
    ["जमा करा", "submit"],
    ["होय", "confirm"],
    ["नाही", "cancel"],
  ];
  for (const [said, type] of cases) assert.equal(parse(said, contextFor(type)).type, type, said);
  assert.deepEqual(parse("प्रश्न क्रमांक तीन", running), { kind: "command", type: "goto", n: 3 });
});

test("answers are written exactly as said: the spelling rules are only for commands", () => {
  for (const said of [
    "उत्तर सुनेंगे तो पता चलेगा",
    "मी उत्तर ऐकले आणि लिहिले",
    "नदी में ऊँची लहरें आईं",
    "the answer is read back to the student",
    "थांबा आणि पाहा",
  ]) {
    const result = parse(said, running);
    assert.equal(result.kind, "dictation", said);
    assert.equal(result.text, said, "the answer keeps its own spelling");
  }
});

test("full stop, comma and question mark can be said in each language's own words", () => {
  const cases = [
    ["mr", "पाणी वाचवा स्वल्पविराम झाडे लावा पूर्णविराम", "पाणी वाचवा, झाडे लावा."],
    ["mr", "पाऊस का पडतो प्रश्नचिन्ह", "पाऊस का पडतो?"],
    ["hi", "पानी बचाओ अल्पविराम पेड़ लगाओ पूर्ण विराम", "पानी बचाओ, पेड़ लगाओ।"],
    ["bn", "বৃষ্টি কেন হয় প্রশ্নবোধক চিহ্ন", "বৃষ্টি কেন হয়?"],
    ["ta", "மழை ஏன் பெய்கிறது கேள்விக்குறி", "மழை ஏன் பெய்கிறது?"],
    ["te", "నీరు పొదుపు చేయాలి పూర్ణ విరామం", "నీరు పొదుపు చేయాలి."],
    ["kn", "ನೀರು ಉಳಿಸಿ ಅಲ್ಪವಿರಾಮ ಮರ ನೆಡಿ ಪೂರ್ಣವಿರಾಮ", "ನೀರು ಉಳಿಸಿ, ಮರ ನೆಡಿ."],
    ["ml", "മഴ എന്തുകൊണ്ട് ചോദ്യചിഹ്നം", "മഴ എന്തുകൊണ്ട്?"],
    ["gu", "પાણી બચાવો અલ્પવિરામ વૃક્ષ વાવો પૂર્ણવિરામ", "પાણી બચાવો, વૃક્ષ વાવો."],
  ];
  for (const [lang, said, written] of cases) assert.equal(formatDictation(said, lang), written, lang + ": " + said);
});

test("a student can delete the last line, or the last few, by voice in English, Hindi, Marathi, Kannada and Tamil", () => {
  const cases = [
    ["delete the last two lines", 2],
    ["remove the last 3 lines", 3],
    ["erase the last two", 2],
    ["remove the last line", 1],
    ["delete those two lines please", 2],
    ["delete 2", 2],
    ["आखिरी दो लाइन हटाओ", 2],
    ["आखिरी दो लाइनें हटा दो", 2],
    ["पिछली तीन लाइन मिटा दो", 3],
    ["आखिरी लाइन हटा दो", 1],
    ["लास्ट टू लाइन डिलीट करो", 2],
    ["शेवटच्या दोन ओळी खोडा", 2],
    ["शेवटच्या 3 ओळी काढून टाका", 3],
    ["शेवटची ओळ पुसा", 1],
    ["ಕೊನೆಯ ಎರಡು ಸಾಲುಗಳನ್ನು ಅಳಿಸಿ", 2],
    ["ಕೊನೆಯ ಸಾಲು ಅಳಿಸಿ", 1],
    ["ಕೊನೆಯ ಮೂರು ಸಾಲು ತೆಗೆದುಹಾಕಿ", 3],
    ["கடைசி இரண்டு வரிகளை அழி", 2],
    ["கடைசி வரியை நீக்கு", 1],
    ["கடைசி ரெண்டு வரிய அழிங்க", 2],
  ];
  for (const [said, n] of cases) {
    const result = parse(said, running);
    assert.equal(result.type, "delete", said);
    assert.equal(result.n || 1, n, said);
  }
});

test("an answer that only mentions removing or lines is still written down", () => {
  for (const said of [
    "we should remove plastic from the river",
    "draw a line between the two points",
    "the last line of the poem is beautiful",
    "पेड़ों को काटना बंद करो",
    "शेवटच्या ओळीत कवीने पाऊस वर्णन केला आहे",
    "delete the word water",
  ]) {
    assert.equal(parse(said, running).kind, "dictation", said);
  }
});

test("spoken English is written the way a careful scribe would, without ums and stammered repeats", () => {
  const cases = [
    ["so please please ensure that everything is fine", "so please ensure that everything is fine"],
    ["um the the water cycle uh has four stages", "the water cycle has four stages"],
    ["I think I think the answer is photosynthesis", "I think the answer is photosynthesis"],
    ["th- the river is very very long", "the river is very very long"],
    ["he had had enough", "he had had enough"],
    ["in twenty twenty the rains came late", "in twenty twenty the rains came late"],
  ];
  for (const [said, written] of cases) assert.equal(cleanSpeech(said, "en"), written, said);
  // Indian languages repeat words on purpose, so every word stays.
  for (const [said, lang] of [["धीरे धीरे पानी भरता है", "hi"], ["कभी कभी बारिश होती है", "hi"], ["ಬೇರೆ ಬೇರೆ ಬೆಳೆಗಳು", "kn"], ["हळू हळू", "mr"]]) {
    assert.equal(cleanSpeech(said, lang), said, said);
  }
});

test("a command said twice is still the command; a sentence is never shortened", async () => {
  const { onceOf } = await import("../public/js/commands.js");
  assert.equal(parse("yes yes", { asking: true }).type, "confirm");
  assert.equal(parse("Yes, yes.", { asking: true }).type, "confirm");
  assert.equal(parse("हाँ हाँ हाँ", { asking: true }).type, "confirm");
  assert.equal(parse("next next", running).type, "next");
  assert.equal(parse("yes yes", running).kind, "dictation", "outside a question, yes yes is an answer");
  assert.equal(onceOf("i think i think so"), "i think i think so");
});

test("stretched filler sounds are dropped; real words never are", () => {
  assert.equal(cleanSpeech("Ummm, photosynthesis is, uhhh, how plants hmmm make food", "en"), "photosynthesis is, how plants make food");
  assert.equal(cleanSpeech("suppose x is two", "en"), "suppose x is two");
  assert.equal(cleanSpeech("उम प्रकाश संश्लेषण", "hi"), "प्रकाश संश्लेषण");
});

test("asking for the given data in the ways students say it", () => {
  for (const said of ["Give data.", "give the data", "Give me the data", "given data", "What is given?", "read data"]) {
    assert.equal(parse(said, running).type, "given", said);
  }
});
