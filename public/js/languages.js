// Languages a student can answer in. Chrome and Edge recognise speech in each of these.
// The seat speaks English, Hindi, Marathi, Kannada or Tamil (see seat-text.js); the question paper is in
// every language it was written in. Shared by the browser and the server.
import { normalize } from "./commands.js";

export const LANGUAGES = [
  { code: "en", name: "English", native: "English", hiName: "अंग्रेज़ी", mrName: "इंग्रजी", knName: "ಇಂಗ್ಲಿಷ್", taName: "ஆங்கிலம்", locale: "en-IN", aliases: ["angrezi", "अंग्रेजी", "इंग्लिश"] },
  { code: "hi", name: "Hindi", native: "हिन्दी", hiName: "हिन्दी", mrName: "हिंदी", knName: "ಹಿಂದಿ", taName: "இந்தி", locale: "hi-IN", aliases: ["हिंदी"] },
  { code: "bn", name: "Bengali", native: "বাংলা", hiName: "बांग्ला", mrName: "बंगाली", knName: "ಬಂಗಾಳಿ", taName: "வங்காளம்", locale: "bn-IN", aliases: ["bangla", "bangali", "बंगाली"] },
  { code: "mr", name: "Marathi", native: "मराठी", hiName: "मराठी", mrName: "मराठी", knName: "ಮರಾಠಿ", taName: "மராத்தி", locale: "mr-IN", aliases: [] },
  { code: "ta", name: "Tamil", native: "தமிழ்", hiName: "तमिल", mrName: "तमिळ", knName: "ತಮಿಳು", taName: "தமிழ்", locale: "ta-IN", aliases: [] },
  { code: "te", name: "Telugu", native: "తెలుగు", hiName: "तेलुगु", mrName: "तेलुगू", knName: "ತೆಲುಗು", taName: "தெலுங்கு", locale: "te-IN", aliases: ["तेलगू"] },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", hiName: "कन्नड़", mrName: "कन्नड", knName: "ಕನ್ನಡ", taName: "கன்னடம்", locale: "kn-IN", aliases: ["kannad", "canada", "kanada"] },
  { code: "ml", name: "Malayalam", native: "മലയാളം", hiName: "मलयालम", mrName: "मल्याळम", knName: "ಮಲಯಾಳಂ", taName: "மலையாளம்", locale: "ml-IN", aliases: [] },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", hiName: "गुजराती", mrName: "गुजराती", knName: "ಗುಜರಾತಿ", taName: "குஜராத்தி", locale: "gu-IN", aliases: [] },
];

const BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

// Whole answers: "Tamil", "tamil", "तमिल", "தமிழ்" or the code "ta".
const EXACT = new Map();
// Single words inside a short phrase: "in Tamil", "Tamil mein". Codes are left out here,
// because "hi" or "ta" inside a sentence is far more likely to be an ordinary word.
const WORDS = new Map();
for (const l of LANGUAGES) {
  EXACT.set(normalize(l.code), l.code);
  for (const word of [l.name, l.native, l.hiName, l.mrName, l.knName, l.taName, ...l.aliases]) {
    EXACT.set(normalize(word), l.code);
    WORDS.set(normalize(word), l.code);
  }
}

export function language(code) {
  return BY_CODE[code] || null;
}

export function findLanguage(text) {
  const norm = normalize(text);
  if (!norm) return null;
  if (EXACT.has(norm)) return EXACT.get(norm);
  for (const word of norm.split(" ")) if (WORDS.has(word)) return WORDS.get(word);
  return null;
}

// Name of a language in the language the seat is speaking.
export function languageName(code, uiLang = "en") {
  const l = BY_CODE[code];
  if (!l) return code;
  return { hi: l.hiName, mr: l.mrName, kn: l.knName, ta: l.taName }[uiLang] || l.name;
}

// The languages the seat itself can speak in: its instructions, prompts and buttons.
export const SEAT_LANGUAGES = ["en", "hi", "mr", "kn", "ta"];

// A student who answers in English, Hindi, Marathi, Kannada or Tamil hears the whole exam in that language,
// if the seat can read it aloud. Everyone else hears the room's instruction language.
// canSpeak(code) says whether the seat has a voice for a language (unknown means yes).
export function instructionLanguage(answerLang, roomLang = "en", canSpeak = () => true) {
  if (SEAT_LANGUAGES.includes(answerLang) && canSpeak(answerLang)) return answerLang;
  return roomLang === "hi" ? "hi" : "en";
}
