// Question papers and class lists.
// A room uses either the built-in demo paper (in all 9 languages) or questions the teacher
// typed in, in any of the answer languages. The class list is optional: without one,
// students can give any roll number.
import { HttpError } from "./errors.js";
import { LANGUAGES, language, findLanguage } from "../public/js/languages.js";

export const ROLL_PATTERN = /^[A-Za-z0-9/-]{1,30}$/;

export const SAMPLE_PAPER = {
  id: "demo-class10-unit-test",
  title: {
    en: "Class 10 Unit Test (demo paper)",
    hi: "कक्षा 10 इकाई परीक्षा (डेमो प्रश्न पत्र)",
    mr: "इयत्ता 10 घटक चाचणी (नमुना प्रश्नपत्रिका)",
    bn: "দশম শ্রেণি ইউনিট টেস্ট (নমুনা প্রশ্নপত্র)",
    ta: "10ஆம் வகுப்பு அலகுத் தேர்வு (மாதிரி வினாத்தாள்)",
    te: "10వ తరగతి యూనిట్ పరీక్ష (నమూనా ప్రశ్నపత్రం)",
    kn: "10ನೇ ತರಗತಿ ಘಟಕ ಪರೀಕ್ಷೆ (ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆ)",
    ml: "പത്താം ക്ലാസ് യൂണിറ്റ് ടെസ്റ്റ് (മാതൃകാ ചോദ്യപേപ്പർ)",
    gu: "ધોરણ 10 એકમ કસોટી (નમૂના પ્રશ્નપત્ર)",
  },
  durationMinutes: 60,
  // Every answer language, so each student hears the paper in their own.
  languages: ["en", "hi", "mr", "bn", "ta", "te", "kn", "ml", "gu"],
  questions: [
    {
      id: "q1",
      marks: 3,
      text: {
        en: "What is rainwater harvesting? Write two of its benefits.",
        hi: "वर्षा जल संचयन क्या है? इसके दो लाभ लिखिए।",
        mr: "पावसाच्या पाण्याचे संकलन म्हणजे काय? त्याचे दोन फायदे लिहा.",
        bn: "বৃষ্টির জল সংরক্ষণ কী? এর দুটি উপকারিতা লেখো।",
        ta: "மழைநீர் சேகரிப்பு என்றால் என்ன? அதன் இரண்டு நன்மைகளை எழுதுக.",
        te: "వర్షపు నీటి సంరక్షణ అంటే ఏమిటి? దాని రెండు ప్రయోజనాలు రాయండి.",
        kn: "ಮಳೆನೀರು ಕೊಯ್ಲು ಎಂದರೇನು? ಅದರ ಎರಡು ಪ್ರಯೋಜನಗಳನ್ನು ಬರೆಯಿರಿ.",
        ml: "മഴവെള്ള സംഭരണം എന്നാൽ എന്ത്? അതിന്റെ രണ്ട് ഗുണങ്ങൾ എഴുതുക.",
        gu: "વરસાદી પાણીનો સંગ્રહ એટલે શું? તેના બે ફાયદા લખો.",
      },
    },
    {
      id: "q2",
      marks: 3,
      text: {
        en: "Explain the difference between weather and climate.",
        hi: "मौसम और जलवायु में अंतर समझाइए।",
        mr: "हवा आणि हवामान यांतील फरक स्पष्ट करा.",
        bn: "আবহাওয়া ও জলবায়ুর মধ্যে পার্থক্য ব্যাখ্যা করো।",
        ta: "வானிலைக்கும் காலநிலைக்கும் உள்ள வேறுபாட்டை விளக்குக.",
        te: "వాతావరణం మరియు శీతోష్ణస్థితి మధ్య తేడాను వివరించండి.",
        kn: "ಹವಾಮಾನ ಮತ್ತು ವಾಯುಗುಣದ ನಡುವಿನ ವ್ಯತ್ಯಾಸವನ್ನು ವಿವರಿಸಿ.",
        ml: "ദിനാവസ്ഥയും കാലാവസ്ഥയും തമ്മിലുള്ള വ്യത്യാസം വിശദീകരിക്കുക.",
        gu: "હવામાન અને આબોહવા વચ્ચેનો તફાવત સમજાવો.",
      },
    },
    {
      id: "q3",
      marks: 3,
      text: {
        en: "Describe one way your town can reduce plastic waste.",
        hi: "आपका शहर प्लास्टिक कचरा कम करने के लिए क्या कर सकता है? एक उपाय का वर्णन कीजिए।",
        mr: "तुमचे शहर प्लास्टिक कचरा कमी करण्यासाठी काय करू शकते? एका उपायाचे वर्णन करा.",
        bn: "তোমার শহর প্লাস্টিক বর্জ্য কমাতে কী করতে পারে? একটি উপায় বর্ণনা করো।",
        ta: "உங்கள் நகரம் பிளாஸ்டிக் கழிவுகளைக் குறைக்க ஒரு வழியை விவரிக்கவும்.",
        te: "మీ పట్టణం ప్లాస్టిక్ వ్యర్థాలను తగ్గించగల ఒక మార్గాన్ని వివరించండి.",
        kn: "ನಿಮ್ಮ ಊರು ಪ್ಲಾಸ್ಟಿಕ್ ತ್ಯಾಜ್ಯವನ್ನು ಕಡಿಮೆ ಮಾಡಬಹುದಾದ ಒಂದು ಮಾರ್ಗವನ್ನು ವಿವರಿಸಿ.",
        ml: "നിങ്ങളുടെ പട്ടണത്തിന് പ്ലാസ്റ്റിക് മാലിന്യം കുറയ്ക്കാനുള്ള ഒരു മാർഗം വിവരിക്കുക.",
        gu: "તમારું શહેર પ્લાસ્ટિકનો કચરો ઘટાડવા માટે શું કરી શકે? એક ઉપાયનું વર્ણન કરો.",
      },
    },
    {
      id: "q4",
      marks: 5,
      text: {
        en: "Write an application to your school principal asking for a weekly library period.",
        hi: "अपने विद्यालय के प्रधानाचार्य को साप्ताहिक पुस्तकालय कालांश के लिए एक प्रार्थना पत्र लिखिए।",
        mr: "आठवड्यातून एक ग्रंथालय तासिका मिळावी यासाठी तुमच्या शाळेच्या मुख्याध्यापकांना अर्ज लिहा.",
        bn: "সপ্তাহে একটি গ্রন্থাগার পিরিয়ড চেয়ে তোমার বিদ্যালয়ের প্রধান শিক্ষকের কাছে একটি আবেদনপত্র লেখো।",
        ta: "வாரந்தோறும் ஒரு நூலக வகுப்பு வேண்டி உங்கள் பள்ளித் தலைமையாசிரியருக்கு ஒரு விண்ணப்பம் எழுதுக.",
        te: "వారానికి ఒక గ్రంథాలయ పీరియడ్ కోరుతూ మీ పాఠశాల ప్రధానోపాధ్యాయునికి ఒక దరఖాస్తు రాయండి.",
        kn: "ವಾರಕ್ಕೊಂದು ಗ್ರಂಥಾಲಯ ಅವಧಿ ಕೋರಿ ನಿಮ್ಮ ಶಾಲೆಯ ಮುಖ್ಯೋಪಾಧ್ಯಾಯರಿಗೆ ಒಂದು ಅರ್ಜಿ ಬರೆಯಿರಿ.",
        ml: "ആഴ്ചയിൽ ഒരു ലൈബ്രറി പീരിയഡ് ആവശ്യപ്പെട്ട് നിങ്ങളുടെ സ്കൂൾ പ്രധാനാധ്യാപകന് ഒരു അപേക്ഷ എഴുതുക.",
        gu: "દર અઠવાડિયે એક પુસ્તકાલય તાસ માટે તમારી શાળાના આચાર્યને અરજી લખો.",
      },
    },
    {
      id: "q5",
      marks: 3,
      text: {
        en: "What is photosynthesis? Explain in simple words.",
        hi: "प्रकाश संश्लेषण क्या है? सरल शब्दों में समझाइए।",
        mr: "प्रकाशसंश्लेषण म्हणजे काय? सोप्या शब्दांत स्पष्ट करा.",
        bn: "সালোকসংশ্লেষ কী? সহজ ভাষায় ব্যাখ্যা করো।",
        ta: "ஒளிச்சேர்க்கை என்றால் என்ன? எளிய சொற்களில் விளக்குக.",
        te: "కిరణజన్య సంయోగక్రియ అంటే ఏమిటి? సులభమైన మాటల్లో వివరించండి.",
        kn: "ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ ಎಂದರೇನು? ಸರಳ ಪದಗಳಲ್ಲಿ ವಿವರಿಸಿ.",
        ml: "പ്രകാശസംശ്ലേഷണം എന്നാൽ എന്ത്? ലളിതമായ വാക്കുകളിൽ വിശദീകരിക്കുക.",
        gu: "પ્રકાશસંશ્લેષણ એટલે શું? સરળ શબ્દોમાં સમજાવો.",
      },
    },
  ],
};

// Government of India guidelines for written exams for persons with benchmark disabilities:
// at least 20 minutes per hour for candidates who write through a scribe, pro rata for
// shorter papers, never under 5 minutes, and in multiples of 5.
export const COMPENSATORY_MINUTES_PER_HOUR = 20;

export function compensatoryMinutes(durationMinutes) {
  const raw = (durationMinutes / 60) * COMPENSATORY_MINUTES_PER_HOUR;
  return Math.max(5, Math.ceil(raw / 5) * 5);
}

// The language a student hears the paper in: their answer language if the paper has it and
// the seat can read it aloud, then the language of the instructions, then the paper's first.
export function paperLanguageFor(paper, answerLang, uiLang, canSpeak = () => true) {
  if (paper.languages.includes(answerLang) && canSpeak(answerLang)) return answerLang;
  if (paper.languages.includes(uiLang)) return uiLang;
  return paper.languages[0];
}

export function paperTitle(paper, lang) {
  return paper.title[lang] || paper.title[paper.languages[0]] || Object.values(paper.title)[0];
}

export function questionText(question, lang) {
  return question.text[lang] || Object.values(question.text)[0];
}

// The words a question is read aloud with, if the paper gives a spoken form ("m/s²" is
// written on screen but read as "metres per second squared").
export function questionSpoken(question, lang) {
  return (question.spoken && question.spoken[lang]) || questionText(question, lang);
}

const MAX_QUESTIONS = 50;
const MAX_QUESTION_LENGTH = 600;
const MAX_GIVEN = 12;
const MAX_GIVEN_LENGTH = 200;
const MAX_STUDENTS = 500;

// Answer types a question can have. "numerical" marks a question answered as working and a result
// (the maths engine will take these); "text" is a written answer. English and Hindi names.
const ANSWER_TYPES = {
  text: "text", written: "text", theory: "text", "लिखित": "text",
  numerical: "numerical", numeric: "numerical", maths: "numerical", math: "numerical", "संख्यात्मक": "numerical",
};

// Detail lines attach to the question above them. English and Hindi keywords.
const DETAIL = /^(type|answer type|say|spoken|given|data|constant|प्रकार|बोलें|बोलो|दिया|दिया है|नियतांक)\s*[:：]\s*(.*)$/i;
const DETAIL_KIND = {
  type: "type", "answer type": "type", "प्रकार": "type",
  say: "say", spoken: "say", "बोलें": "say", "बोलो": "say",
  given: "given", data: "given", "दिया": "given", "दिया है": "given",
  constant: "constant", "नियतांक": "constant",
};

// A question paper as text. One question per line, marks in square brackets at the end:
// "What is photosynthesis? [3]". Numbering at the start ("1.", "Q1)", "(a)", "प्रश्न 2.") is dropped,
// because the app numbers questions itself and every seat hears them in a different order.
//
// Lines under a question that start with a keyword add to it (an uploaded paper is encoded this way):
//   type: numerical                  how it is answered: text (default) or numerical
//   say: A ball falls from twenty metres. Find the time it takes.   what is read aloud, if not the text
//   given: h = 20 m | height, twenty metres            data from the question, read again on demand
//   constant: g = 9.8 m/s² | g, nine point eight metres per second squared
// In given and constant lines, the part after "|" is how it is said; without it, the text is read.
//
// languagePaper: an English, Hindi or Kannada paper (and so on) is answered in the language of its
// questions, whatever the student's own language is.
export function parsePaper({ text, lang = "en", title = "", durationMinutes = 60, languagePaper = false }) {
  if (!language(lang)) throw new HttpError(400, "Unknown paper language.");
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const questions = [];
  lines.forEach((line, i) => {
    const where = "Line " + (i + 1) + ": ";
    const detail = line.match(DETAIL);
    if (detail) {
      const q = questions[questions.length - 1];
      if (!q) throw new HttpError(400, where + "a \"" + detail[1] + ":\" line must come after the question it belongs to.");
      addDetail(q, DETAIL_KIND[detail[1].toLowerCase()], detail[2].trim(), lang, where);
      return;
    }
    if (questions.length >= MAX_QUESTIONS) throw new HttpError(400, "A paper can have at most " + MAX_QUESTIONS + " questions.");
    let body = line
      .replace(/^(?:q(?:uestion)?\s*)?\(?\s*(?:\d{1,3}|[a-z])\s*[.):\]-]\s*/i, "")
      .replace(/^(?:प्रश्न\s*)?[\d०-९]{1,3}\s*[.):।-]\s*/, "");
    let marks = null;
    const m = body.match(/\[\s*(\d{1,3})\s*(?:marks?|अंक)?\s*\]\s*$/i) || body.match(/\(\s*(\d{1,3})\s*(?:marks?|अंक)\s*\)\s*$/i);
    if (m) {
      marks = Number(m[1]);
      body = body.slice(0, m.index).trim();
    }
    const n = questions.length + 1;
    if (!body) throw new HttpError(400, "Question " + n + " is empty.");
    if (body.length > MAX_QUESTION_LENGTH) {
      throw new HttpError(400, "Question " + n + " is too long (at most " + MAX_QUESTION_LENGTH + " characters).");
    }
    questions.push({ id: "q" + n, marks, text: { [lang]: body }, answerType: "text" });
  });
  if (!questions.length) throw new HttpError(400, "Type at least one question, one per line.");
  const cleanTitle = String(title || "").trim().slice(0, 100) || "Exam";
  const paper = { id: "custom", title: { [lang]: cleanTitle }, durationMinutes, languages: [lang], questions };
  if (languagePaper) paper.answerLang = lang;
  return paper;
}

function addDetail(q, kind, value, lang, where) {
  if (!value) throw new HttpError(400, where + "nothing after the colon.");
  if (kind === "type") {
    const type = ANSWER_TYPES[value.toLowerCase()];
    if (!type) throw new HttpError(400, where + "unknown answer type \"" + value + "\". Use text or numerical.");
    q.answerType = type;
    return;
  }
  if (kind === "say") {
    if (value.length > MAX_QUESTION_LENGTH) throw new HttpError(400, where + "the spoken form is too long.");
    q.spoken = { [lang]: value };
    return;
  }
  // given or constant: "h = 20 m | height, twenty metres"
  const [shown, said] = value.split("|").map((part) => part.trim());
  if (!shown || value.length > MAX_GIVEN_LENGTH) throw new HttpError(400, where + "write the data as: h = 20 m | height, twenty metres");
  q.given ||= [];
  if (q.given.length >= MAX_GIVEN) throw new HttpError(400, where + "a question can give at most " + MAX_GIVEN + " values.");
  q.given.push({ kind, text: shown, spoken: said || shown });
}

const LANGUAGE_LIST = LANGUAGES.map((l) => l.name).join(", ");

// One student per line: roll number, name, answer language. Name and language are optional.
// "R101, Priya Sharma, Hindi" or "R102	Aman	English" (tabs work too, for pasting from a sheet).
export function parseRoster(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const roster = [];
  const seen = new Set();
  lines.forEach((line, i) => {
    const [rollRaw = "", nameRaw = "", langRaw = ""] = line.split(/\s*[,\t;]\s*/);
    const roll = rollRaw.trim();
    if (i === 0 && /^roll/i.test(roll)) return; // a header row pasted from a sheet
    const where = "Class list line " + (i + 1) + ": ";
    if (!ROLL_PATTERN.test(roll)) throw new HttpError(400, where + "the roll number can use letters, numbers, / and - (up to 30 characters).");
    if (seen.has(roll.toUpperCase())) throw new HttpError(400, where + "roll number " + roll + " is listed twice.");
    seen.add(roll.toUpperCase());
    let lang = "en";
    if (langRaw.trim()) {
      lang = findLanguage(langRaw);
      if (!lang) throw new HttpError(400, where + "unknown language \"" + langRaw.trim() + "\". Use one of: " + LANGUAGE_LIST + ".");
    }
    roster.push({ roll, name: nameRaw.trim().slice(0, 60), lang });
  });
  if (roster.length > MAX_STUDENTS) throw new HttpError(400, "A class list can have at most " + MAX_STUDENTS + " students.");
  return roster;
}

// What a speech engine returns for a spoken roll number: "103", "1 0 3", "one zero three",
// "R 103", "double five", "एक शून्य तीन". Turns it into "103", "R103", "55".
const DIGIT_WORDS = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, shunya: 0, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, chhe: 6, saat: 7, aath: 8,
  nau: 9, "शून्य": 0, "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7,
  "आठ": 8, "नौ": 9,
};

function spokenTokens(text) {
  return String(text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

export function rollFromSpeech(text) {
  const words = spokenTokens(text);
  const isRollPiece = (w) => w !== undefined && (/^\d+$/.test(w) || DIGIT_WORDS[w] !== undefined || /^[a-z]$/.test(w) || /^[a-z]{0,3}\d+[a-z0-9]*$/.test(w));
  let out = "";
  let repeat = 1;
  words.forEach((w, i) => {
    if (w === "double" || w === "डबल") {
      repeat = 2;
      return;
    }
    if (w === "triple" || w === "ट्रिपल") {
      repeat = 3;
      return;
    }
    let piece = null;
    if (/^\d+$/.test(w)) piece = w;
    else if (DIGIT_WORDS[w] !== undefined) piece = String(DIGIT_WORDS[w]);
    // A single letter counts only next to other parts of a roll number, so "I am 103" gives "103".
    else if (/^[a-z]$/.test(w) && (isRollPiece(words[i + 1]) || (i === words.length - 1 && out))) piece = w.toUpperCase();
    else if (/^[a-z]{0,3}\d+[a-z0-9]*$/.test(w)) piece = w.toUpperCase();
    if (piece === null) {
      repeat = 1;
      return;
    }
    out += piece.length === 1 ? piece.repeat(repeat) : piece;
    repeat = 1;
  });
  return out;
}

const rollKey = (roll) => String(roll).toUpperCase().replace(/[^A-Z0-9]/g, "");
const rollDigits = (roll) => String(roll).replace(/\D/g, "");

// Finds a student on the class list from a roll number as heard. An exact match wins;
// otherwise the digits alone, if exactly one student has them ("103" finds "R-103").
export function matchRoster(roster, heard) {
  const key = rollKey(heard);
  if (!key) return null;
  const exact = roster.find((r) => rollKey(r.roll) === key);
  if (exact) return exact;
  const digits = rollDigits(heard);
  if (!digits) return null;
  const byDigits = roster.filter((r) => rollDigits(r.roll) === digits);
  return byDigits.length === 1 ? byDigits[0] : null;
}
