// Apni Kalam maths vocabulary: how spoken maths is written. Ansh owns every entry in this file.
// The engine (maths.js) has no words of its own: to change how something is heard, change it here.
//
// Two kinds of entry:
//   FROM THE BRIEF  - decided by Ansh.
//   PROPOSED        - added by Claude so the parser could run end to end. Each one needs Ansh's yes,
//                     a change, or deletion.
// Phrases can be several words. The longest phrase that matches always wins, so "divided by" is
// never read as "divided" + "by".

// What each spoken operator becomes. The values are the engine's fixed names for the operations.
export const OPERATORS = {
  // FROM THE BRIEF
  over: "fraction", // "a over b" is the fraction a/b
  by: "fraction", // "a by b" is the fraction a/b (Indian English)
  upon: "fraction", // "30 upon 15" is the fraction 30/15 (Indian English)
  squared: "squared",
  square: "squared", // PROPOSED: Indian English says "t square" for t²
  cube: "cubed", // PROPOSED
  into: "times", // "thirty into half" is 30 × ½
  "root of": "root", // "root of ... end root" is √(...)
  "end root": "endroot",
  "बटा": "fraction", // decided 12 Dec: "दो बटा तीन" is the fraction 2/3, as Hindi-medium students say it
  "का वर्ग": "squared", // "x का वर्ग" is x²

  // PROPOSED: English basics
  plus: "plus",
  minus: "minus",
  "plus or minus": "pm",
  times: "times",
  "multiplied by": "times",
  "divided by": "divide",
  equals: "equals",
  "is equal to": "equals",
  "equal to": "equals",
  cubed: "cubed",
  "to the power of": "power",
  "to the power": "power",
  "raised to the power": "power",
  "raised to": "power", // "4 x raised to 6"
  "square root of": "root",
  "close root": "endroot",
  // "fraction ... over ... end fraction" says exactly where a fraction starts and ends, so a long
  // one (the quadratic formula) needs no question.
  fraction: "fracopen",
  "end fraction": "fracclose",
  "open bracket": "open",
  "bracket open": "open",
  "close bracket": "close",
  "bracket close": "close",

  // PROPOSED: Hindi basics
  "जमा": "plus",
  "धन": "plus",
  "घटा": "minus",
  "धन या ऋण": "pm",
  "ऋण": "minus",
  "गुणा": "times",
  "भाग": "divide", // ÷ in Hindi, now that बटा is the fraction bar
  "भिन्न": "fracopen",
  "भिन्न समाप्त": "fracclose",
  "भिन्न बंद": "fracclose",
  "बराबर": "equals",
  "बराबर है": "equals",
  "के बराबर है": "equals",
  "का घन": "cubed",
  "की घात": "power",
  "वर्गमूल": "root",
  "वर्गमूल समाप्त": "endroot",
  "वर्गमूल बंद": "endroot",
  "कोष्ठक खोलो": "open",
  "कोष्ठक बंद": "close",

  // PROPOSED: symbols a speech engine may already write
  "+": "plus",
  "-": "minus",
  "−": "minus",
  "±": "pm",
  "×": "times",
  "*": "times",
  "÷": "divide",
  "/": "fraction",
  "=": "equals",
  "^": "power",
  "(": "open",
  ")": "close",
  "√": "root",
};

// Number words, read by place value: "thirty five" is 35, "two hundred and five" is 205.
// PROPOSED (English 0 to 90; Hindi 0 to 20 and the tens. Hindi 21 to 99 are single irregular words
// such as पैंतीस; add the ones students need).
export const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  "शून्य": 0, "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8,
  "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12, "तेरह": 13, "चौदह": 14, "पंद्रह": 15, "पन्द्रह": 15, "सोलह": 16,
  "सत्रह": 17, "अठारह": 18, "उन्नीस": 19, "बीस": 20, "तीस": 30, "चालीस": 40, "पचास": 50, "साठ": 60,
  "सत्तर": 70, "अस्सी": 80, "नब्बे": 90,
};

// PROPOSED: place-value words, including the Indian lakh and crore.
export const SCALE_WORDS = {
  hundred: 100, thousand: 1000, lakh: 100000, crore: 10000000,
  "सौ": 100, "हज़ार": 1000, "हजार": 1000, "लाख": 100000, "करोड़": 10000000,
};

// FROM THE BRIEF: Hindi words that are a number with a half in them. Written as decimals.
export const SPECIAL_NUMBERS = { "डेढ़": "1.5", "ढाई": "2.5" };
// FROM THE BRIEF: साढ़े before a number adds a half: "साढ़े तीन" is 3.5.
export const PLUS_HALF = ["साढ़े"];

// Spoken fractions written as a fraction. "half" is FROM THE BRIEF ("thirty into half"); the rest PROPOSED.
export const FRACTION_WORDS = {
  half: ["1", "2"], "a half": ["1", "2"], "one half": ["1", "2"],
  quarter: ["1", "4"], "a quarter": ["1", "4"], "one quarter": ["1", "4"], "three quarters": ["3", "4"],
  "आधा": ["1", "2"], "एक चौथाई": ["1", "4"], "तीन चौथाई": ["3", "4"],
};

// PROPOSED: the decimal point. "three point one four" is 3.14.
export const POINT_WORDS = ["point", "दशमलव"];
// PROPOSED: "and" inside a number only ("two hundred and five").
export const NUMBER_AND = ["and"];
// PROPOSED: words that carry no maths and are skipped. Anything not in this file is never guessed:
// the engine asks the student to say it again.
export const FILLERS = ["the", "है", "हैं"];

// How the engine reads maths back, so the student hears exactly what will be written. PROPOSED.
// Read-back must be unambiguous, so fractions and roots say where they end.
export const READ_BACK = {
  en: {
    plus: "plus", minus: "minus", pm: "plus or minus", times: "times", divide: "divided by", equals: "equals",
    fraction: (n, d) => n + " over " + d,
    longFraction: (n, d) => "the fraction, " + n + ", over, " + d + ", end fraction",
    squared: (b) => b + " squared", cubed: (b) => b + " cubed", power: (b, e) => b + " to the power " + e,
    root: (x) => "root of " + x + ", end root",
    group: (x) => "open bracket, " + x + ", close bracket",
    negative: (x) => "minus " + x,
    half: "half", quarter: "one quarter", threeQuarters: "three quarters",
    per: "per", pi: "pi", capital: "capital",
  },
  hi: {
    plus: "जमा", minus: "घटा", pm: "धन या ऋण", times: "गुणा", divide: "भाग", equals: "बराबर",
    fraction: (n, d) => n + " बटा " + d,
    longFraction: (n, d) => "भिन्न, " + n + ", बटा, " + d + ", भिन्न समाप्त",
    per: "प्रति", pi: "पाई", capital: "कैपिटल",
    squared: (b) => b + " का वर्ग", cubed: (b) => b + " का घन", power: (b, e) => b + " की घात " + e,
    root: (x) => "वर्गमूल, " + x + ", वर्गमूल समाप्त",
    group: (x) => "कोष्ठक खोलो, " + x + ", कोष्ठक बंद",
    negative: (x) => "ऋण " + x,
    half: "आधा", quarter: "एक चौथाई", threeQuarters: "तीन चौथाई",
  },
};

// Questions about the DICTATION only, never the maths. PROPOSED wording.
export const QUESTIONS = {
  en: {
    fractionThenSum: (n, d, op, rest) =>
      "Did you mean the fraction " + n + " over " + d + ", and then " + op + " " + rest + "? Or " + n + " over the whole of " + d + " " + op + " " + rest + "?",
    sumThenFraction: (left, op, n, d) =>
      "Did you mean " + left + " " + op + " the fraction " + n + " over " + d + "? Or the whole of " + left + " " + op + " " + n + ", all over " + d + "?",
    fractionThenProduct: (n, d, x) =>
      "Did you mean " + n + " over " + d + ", and then times " + x + "? Or " + n + " over " + d + " " + x + ", with " + x + " also in the bottom?",
    powerThenSum: (b, e, op, rest) =>
      "Did you mean " + b + " to the power " + e + ", and then " + op + " " + rest + "? Or " + b + " to the power of the whole of " + e + " " + op + " " + rest + "?",
    twoNumbers: (a, b) => "I heard " + a + " and then " + b + ". Please say it again as one number, or say times between them.",
    rootEnd: "Where does the root end? Please say it again with end root.",
    fractionOver: "I heard fraction, but not over. Please say: fraction, the top, over, the bottom, end fraction.",
    fractionEnd: "Where does the fraction end? Please say it again with end fraction.",
    bracketEnd: "A bracket was opened but not closed. Please say it again with close bracket.",
    unknown: (words) => "I did not understand " + words + " as maths. Please say it again.",
    incomplete: "The maths stopped in the middle. Please say the whole line again.",
    integralEnd: "Where does the integral end? Say d x after it, for example: integral of x squared d x.",
    extra: (words) => "I could not place " + words + ". Please say the whole line again.",
  },
  hi: {
    fractionThenSum: (n, d, op, rest) =>
      "क्या आपका मतलब है भिन्न " + n + " बटा " + d + ", फिर " + op + " " + rest + "? या " + n + " बटा पूरा " + d + " " + op + " " + rest + "?",
    sumThenFraction: (left, op, n, d) =>
      "क्या आपका मतलब है " + left + " " + op + " भिन्न " + n + " बटा " + d + "? या पूरा " + left + " " + op + " " + n + ", सब बटा " + d + "?",
    fractionThenProduct: (n, d, x) =>
      "क्या आपका मतलब है " + n + " बटा " + d + ", फिर गुणा " + x + "? या " + n + " बटा " + d + " " + x + ", जिसमें " + x + " भी नीचे है?",
    powerThenSum: (b, e, op, rest) =>
      "क्या आपका मतलब है " + b + " की घात " + e + ", फिर " + op + " " + rest + "? या " + b + " की घात पूरा " + e + " " + op + " " + rest + "?",
    twoNumbers: (a, b) => "मैंने " + a + " और फिर " + b + " सुना। कृपया इसे एक संख्या की तरह दोबारा बोलिए, या बीच में गुणा बोलिए।",
    rootEnd: "वर्गमूल कहाँ खत्म होता है? कृपया वर्गमूल समाप्त बोलकर दोबारा कहिए।",
    fractionOver: "मैंने भिन्न सुना, पर बटा नहीं। कृपया बोलिए: भिन्न, ऊपर का भाग, बटा, नीचे का भाग, भिन्न समाप्त।",
    fractionEnd: "भिन्न कहाँ खत्म होता है? कृपया भिन्न समाप्त बोलकर दोबारा कहिए।",
    bracketEnd: "कोष्ठक खुला पर बंद नहीं हुआ। कृपया कोष्ठक बंद बोलकर दोबारा कहिए।",
    unknown: (words) => "मैं " + words + " को गणित की तरह नहीं समझ पाया। कृपया दोबारा बोलिए।",
    incomplete: "गणित बीच में रुक गया। कृपया पूरी पंक्ति दोबारा बोलिए।",
    integralEnd: "समाकलन कहाँ खत्म होता है? उसके बाद d x बोलिए।",
    extra: (words) => "मैं " + words + " को कहीं नहीं रख पाया। कृपया पूरी पंक्ति दोबारा बोलिए।",
  },
};

// Units, written as their symbols after a number: "twenty metres per second squared" is 20 m/s².
// PROPOSED. A single spoken letter is never a unit ("g" stays the letter g); only the unit's word is.
export const UNITS = {
  metre: "m", metres: "m", meter: "m", meters: "m",
  kilometre: "km", kilometres: "km", kilometer: "km", kilometers: "km",
  centimetre: "cm", centimetres: "cm", centimeter: "cm", centimeters: "cm",
  millimetre: "mm", millimetres: "mm", millimeter: "mm", millimeters: "mm",
  "square metre": "m²", "square metres": "m²", "square meter": "m²", "square meters": "m²",
  "cubic metre": "m³", "cubic metres": "m³", "cubic meter": "m³", "cubic meters": "m³",
  "square centimetre": "cm²", "square centimetres": "cm²", "square centimeter": "cm²", "square centimeters": "cm²",
  "cubic centimetre": "cm³", "cubic centimetres": "cm³", "cubic centimeter": "cm³", "cubic centimeters": "cm³",
  // The symbols a speech engine may write instead of the word. Two letters or more, so never a variable.
  cm: "cm", km: "km", mm: "mm", kg: "kg",
  mile: "mi", miles: "mi",
  second: "s", seconds: "s", minute: "min", minutes: "min", hour: "h", hours: "h",
  gram: "g", grams: "g", kilogram: "kg", kilograms: "kg",
  newton: "N", newtons: "N", joule: "J", joules: "J", watt: "W", watts: "W",
  volt: "V", volts: "V", ampere: "A", amperes: "A", amp: "A", amps: "A", ohm: "Ω", ohms: "Ω",
  hertz: "Hz", pascal: "Pa", pascals: "Pa", kelvin: "K", litre: "L", litres: "L", liter: "L", liters: "L",
  "degree celsius": "°C", "degrees celsius": "°C",
  "मीटर": "m", "किलोमीटर": "km", "सेंटीमीटर": "cm", "मिलीमीटर": "mm", "वर्ग मीटर": "m²", "घन मीटर": "m³", "वर्ग सेंटीमीटर": "cm²", "घन सेंटीमीटर": "cm³",
  "सेकंड": "s", "मिनट": "min", "घंटा": "h", "घंटे": "h", "ग्राम": "g", "किलोग्राम": "kg",
  "न्यूटन": "N", "जूल": "J", "वाट": "W", "वोल्ट": "V", "एम्पियर": "A", "ओम": "Ω", "लीटर": "L",
  "डिग्री सेल्सियस": "°C",
};
// "metres per second": the word that puts the next unit under the line. PROPOSED.
export const PER_WORDS = ["per", "प्रति"];
// How each unit symbol is read back. PROPOSED.
export const UNIT_NAMES = {
  m: { en: "metres", hi: "मीटर" }, km: { en: "kilometres", hi: "किलोमीटर" }, cm: { en: "centimetres", hi: "सेंटीमीटर" },
  mm: { en: "millimetres", hi: "मिलीमीटर" }, "cm²": { en: "square centimetres", hi: "वर्ग सेंटीमीटर" }, "cm³": { en: "cubic centimetres", hi: "घन सेंटीमीटर" }, "m²": { en: "square metres", hi: "वर्ग मीटर" }, "m³": { en: "cubic metres", hi: "घन मीटर" },
  mi: { en: "miles", hi: "मील" }, s: { en: "seconds", hi: "सेकंड" }, min: { en: "minutes", hi: "मिनट" }, h: { en: "hours", hi: "घंटे" },
  g: { en: "grams", hi: "ग्राम" }, kg: { en: "kilograms", hi: "किलोग्राम" }, N: { en: "newtons", hi: "न्यूटन" },
  J: { en: "joules", hi: "जूल" }, W: { en: "watts", hi: "वाट" }, V: { en: "volts", hi: "वोल्ट" }, A: { en: "amperes", hi: "एम्पियर" },
  "Ω": { en: "ohms", hi: "ओम" }, Hz: { en: "hertz", hi: "हर्ट्ज़" }, Pa: { en: "pascals", hi: "पास्कल" }, K: { en: "kelvin", hi: "केल्विन" },
  L: { en: "litres", hi: "लीटर" }, "°C": { en: "degrees Celsius", hi: "डिग्री सेल्सियस" },
};
// After "per" a unit is said in the singular: "metres per second", not "metres per seconds".
for (const name of Object.values(UNIT_NAMES)) {
  name.one = /^(hertz|kelvin)$/.test(name.en) ? name.en : name.en.replace(/^degrees/, "degree").replace(/s$/, "");
}

// Named constants, written as their symbol and treated like a letter. PROPOSED.
export const CONSTANTS = { pi: "π", "π": "π", "पाई": "π", theta: "θ", "θ": "θ", "थीटा": "θ", alpha: "α", beta: "β" };

// PROPOSED. Trigonometry (CBSE Class 10): "sin theta", "sin square theta" (sin²θ), "tan 30".
export const TRIG = { sin: "sin", sine: "sin", cos: "cos", cosine: "cos", tan: "tan", sec: "sec", cosec: "cosec", cot: "cot" };
// How each is read back: "sin" spoken as written sounds like "sin", so it is read "sine".
export const TRIG_READ = { sin: "sine", cos: "cos", tan: "tan", sec: "sec", cosec: "cosec", cot: "cot" };
// "root 3 by 2": a bare "root" covers only the next number or letter, so this is √3/2.
// "root of ... end root" still covers everything up to "end root".
export const BARE_ROOT = ["root", "रूट"];
// Greek letters read back by name.
export const GREEK_READ = { "θ": "theta", "α": "alpha", "β": "beta", "∞": "infinity" };

// A line of working (working-line.js). PROPOSED.
// Said at the start of a line, these become the "therefore" sign ∴.
export const THEREFORE = ["therefore", "hence", "thus", "so", "अतः", "इसलिए", "तो"];
// These join two answers on one line: "x equals 2 or x equals 3".
export const OR_WORDS = ["or", "या"];
export const OR_READ = { en: "or", hi: "या" };
export const THEREFORE_READ = { en: "therefore", hi: "अतः" };

// Speech has no capital letters, so a capital is said, as in spelling: "capital V" is V. PROPOSED.
export const CAPITAL_WORDS = ["capital", "कैपिटल"];

// PROPOSED. A speech engine often glues two spoken letters into one word ("u t" becomes "ut").
// An unknown two-letter word is read as two letters, unless it is one of these real words.
export const TWO_LETTER_WORDS = [
  // "at" and "as" are left out: in a maths line they are a t and a s (v² = u² + 2as).
  "is", "it", "in", "on", "to", "of", "an", "be", "do", "if", "so", "up", "we", "he",
  "me", "my", "no", "or", "us", "am", "go", "ok", "oh", "hi",
];

// PROPOSED. A speech engine writes "30 metres" as "30 m". Straight after a number, these single
// letters are the unit, not a variable. Anywhere else they stay letters.
export const UNIT_AFTER_NUMBER = { m: "m" };

// PROPOSED. Calculus (Class 11 and 12). These words only mean something once a line has said
// "integral", "limit" or "d by d x"; anywhere else "of", "to" and "from" stay ordinary words.
export const INTEGRAL_WORDS = ["integral", "integration", "∫", "समाकलन"];
export const LIMIT_WORDS = ["limit", "lim", "सीमा"];
export const TENDS_WORDS = ["tends", "approaches", "→"];
export const INFINITY_WORDS = ["infinity", "∞", "अनंत"];
