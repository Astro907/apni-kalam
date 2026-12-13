// Understands what a student says: a short command ("next question", "अगला प्रश्न",
// "அடுத்த கேள்வி") or part of an answer to write down. A command has to be the whole
// utterance, so a sentence that merely contains the word "next" is written down as part of
// the answer. Answers are not rewritten. The only changes are spoken punctuation ("full stop",
// "पूर्ण विराम"), and in English a capital letter at the start of a sentence and leaving out
// "um" and words stammered twice, as a careful scribe would (see cleanSpeech).

// Digits in Indian scripts all sit at offset 0x66 of their Unicode block.
const INDIC_DIGIT = /[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g;

export function normalize(text) {
  return String(text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[​-‍﻿]/g, "") // zero-width joiners, common inside Malayalam and Telugu words
    .replace(/़/g, "") // nukta, so पढ़ो and पढो match
    .replace(/ँ/g, "ं") // chandrabindu to anusvara, so हाँ and हां match
    .replace(INDIC_DIGIT, (d) => String((d.charCodeAt(0) & 0x7f) - 0x66))
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Speech engines spell the same word in more than one way: with or without the nasal mark
// (सुनें, सुने), with a long or a short vowel (डिलीट, डिलिट), मॅडम or मैडम, and श, ष or स
// (शुरू in Hindi, सुरू in Marathi). Commands are matched on this folded form, so all of these
// count. Answers are never changed by it.
const FOLD = [
  [/[\u0902\u0982\u0A82\u0981\u0A81]/g, ""], // anusvara and chandrabindu (Devanagari, Bengali, Gujarati)
  [/\u0940/g, "\u093F"], // Devanagari long i to short i
  [/\u0942/g, "\u0941"], // Devanagari long u to short u
  [/\u0945/g, "\u0948"], // candra e (मॅडम) to ai (मैडम)
  [/\u0949/g, "\u094B"], // candra o (कॉल) to o
  [/\u09C0/g, "\u09BF"], // Bengali long i to short i
  [/\u09C2/g, "\u09C1"], // Bengali long u to short u
  [/\u0AC0/g, "\u0ABF"], // Gujarati long i to short i
  [/\u0AC2/g, "\u0AC1"], // Gujarati long u to short u
  [/[\u0936\u0937]/g, "\u0938"], // Devanagari sha and ssa to sa
  [/[\u09B6\u09B7]/g, "\u09B8"], // Bengali
  [/[\u0AB6\u0AB7]/g, "\u0AB8"], // Gujarati
];

export function fold(text) {
  let out = normalize(text);
  for (const [pattern, to] of FOLD) out = out.replace(pattern, to);
  return out.replace(/\s+/g, " ").trim();
}

// English, Hindi and Hinglish.
const PHRASES = {
  next: [
    "next", "next question", "go to next question", "agla", "agla prashn", "agla prashna", "agla sawal",
    "agla savaal", "agle sawal par jao", "अगला", "अगला प्रश्न", "अगला सवाल", "अगले प्रश्न पर जाओ",
    "अगले सवाल पर जाओ", "अगले सवाल पर चलो", "नेक्स्ट", "नेक्स्ट क्वेश्चन",
  ],
  previous: [
    "previous", "previous question", "go back", "back", "pichhla", "pichla", "pichhla sawal", "pichla sawal",
    "pichhla prashn", "peeche", "पिछला", "पिछला प्रश्न", "पिछला सवाल", "पीछे", "पीछे जाओ",
    "पिछले प्रश्न पर जाओ", "पिछले सवाल पर जाओ",
  ],
  question: [
    "repeat", "repeat question", "repeat the question", "read question", "read the question", "question again",
    "say again", "dobara", "phir se", "prashn dohrao", "sawal phir se", "sawal dobara", "दोबारा", "फिर से",
    "प्रश्न दोहराओ", "प्रश्न दोहराइए", "प्रश्न फिर से", "प्रश्न पढ़ो", "सवाल पढ़ो", "सवाल फिर से",
    "सवाल दोबारा", "रिपीट",
  ],
  answer: [
    "read back", "read it back", "read my answer", "read answer", "read the answer", "jawab sunao", "uttar sunao",
    "padh ke sunao", "padhkar sunao", "mera answer padho", "answer padho", "mera jawab padho", "जवाब सुनाओ", "उत्तर सुनाओ", "उत्तर पढ़ो", "जवाब पढ़ो",
    "मेरा उत्तर पढ़ो", "मेरा जवाब सुनाओ", "पढ़कर सुनाओ", "पढ़ के सुनाओ", "रीड बैक",
  ],
  // The data or constants a question gives ("h = 20 m", "g = 9.8 m/s²"), read again on demand.
  given: [
    "given data", "give data", "give the data", "give me the data", "read data", "what is given", "what's given",
    "read the data", "read given data", "read the given data", "given values", "read constants",
    "read the constants", "diya hua", "diya gaya data", "दिया हुआ", "दिया गया", "दिए गए आँकड़े", "दिए गए आंकड़े", "आँकड़े पढ़ो",
    "आंकड़े पढ़ो", "डेटा पढ़ो",
  ],
  // The next thing said is spelled letter by letter ("C A U C H Y") and added to the latest line.
  spell: [
    "spell", "spell it", "spell a word", "spell the word", "spelling", "let me spell", "i will spell", "spell karo",
    "स्पेल", "स्पेल करो", "स्पेलिंग", "स्पेलिंग बोलो",
  ],
  last: [
    "read last", "read last sentence", "read last line", "what did i say", "aakhri line padho",
    "आखिरी वाक्य पढ़ो", "आखिरी लाइन पढ़ो", "आखिरी वाक्य सुनाओ", "आखिरी लाइन सुनाओ",
  ],
  delete: [
    "delete", "delete last", "delete last sentence", "delete that", "undo", "scratch that", "remove last sentence",
    "hatao", "mitao", "delete karo", "aakhri line hatao", "हटाओ", "मिटाओ", "डिलीट", "डिलीट करो",
    "आखिरी वाक्य हटाओ", "आखिरी लाइन हटाओ", "पिछला वाक्य हटाओ", "अंडू",
  ],
  paragraph: [
    "new paragraph", "next paragraph", "new line", "naya paragraph", "naya para", "nayi line", "नया पैराग्राफ",
    "नया अनुच्छेद", "नई लाइन", "नया पैरा",
  ],
  time: [
    "time left", "how much time", "how much time is left", "time remaining", "kitna samay bacha hai",
    "kitna time bacha hai", "time kitna hai", "time kitna bacha", "time kitna bacha hai", "कितना समय बचा है", "समय कितना बचा है", "कितना टाइम बचा है",
    "टाइम कितना है",
  ],
  slower: ["slower", "speak slower", "slow down", "dheere", "dheere bolo", "धीरे", "धीरे बोलो", "धीमे"],
  faster: ["faster", "speak faster", "tez", "tez bolo", "jaldi bolo", "तेज", "तेज़", "तेज़ बोलो", "जल्दी बोलो"],
  help: ["help", "commands", "what can i say", "madad", "मदद", "सहायता", "हेल्प"],
  stop: ["stop", "stop reading", "quiet", "ruko", "रुको", "चुप"],
  submit: [
    "submit", "submit exam", "submit my exam", "i am done", "finish exam", "jama karo", "submit karo", "जमा करो",
    "उत्तर जमा करो", "परीक्षा जमा करो", "सबमिट", "सबमिट करो",
  ],
  // Raises a flag on the invigilator's screen.
  call: [
    "call invigilator", "call the invigilator", "invigilator", "call teacher", "call the teacher", "call sir",
    "call madam", "call mam", "call maam", "sir", "madam", "mam", "maam", "ma am", "sir ko bulao", "madam ko bulao",
    "teacher ko bulao", "सर", "मैडम", "मैम", "सर को बुलाओ", "मैडम को बुलाओ", "मैम को बुलाओ", "टीचर को बुलाओ",
    "शिक्षक को बुलाओ", "निरीक्षक को बुलाओ",
  ],
  screenOff: ["screen off", "turn off the screen", "turn off screen", "hide screen", "screen band karo", "स्क्रीन बंद", "स्क्रीन बंद करो"],
  screenOn: ["screen on", "turn on the screen", "turn on screen", "show screen", "screen chalu karo", "स्क्रीन चालू", "स्क्रीन चालू करो"],
  // Only understood before the exam starts.
  start: ["start", "begin", "start exam", "begin exam", "shuru", "shuru karo", "शुरू", "शुरू करो", "परीक्षा शुरू करो", "स्टार्ट"],
  // Only understood while the app is asking a yes or no question.
  confirm: ["confirm", "confirm submit", "yes", "yes submit", "yeah", "haan", "han", "pakka", "हाँ", "हां", "हाँ जमा करो", "पक्का", "कन्फर्म"],
  cancel: ["cancel", "no", "do not submit", "don't submit", "nahi", "nahin", "नहीं", "रद्द करो", "कैंसल"],
};

// The main commands in the other answer languages, including the English loanwords
// students actually use ("நெக்ஸ்ட்" for "next").
const NATIVE = {
  ta: {
    given: ["கொடுக்கப்பட்ட தரவு", "தரவைப் படி"], // machine translation, not native-checked
    spell: ["ஸ்பெல்"], // the English word, as students say it; not native-checked
    next: ["அடுத்த கேள்வி", "அடுத்தது", "நெக்ஸ்ட்"],
    previous: ["முந்தைய கேள்வி", "முந்தையது", "பின்னால்"],
    question: ["கேள்வியை மீண்டும் படி", "மீண்டும் சொல்", "மீண்டும்"],
    answer: ["என் பதிலைப் படி", "பதிலைப் படி", "பதில் படி"],
    delete: ["அழி", "நீக்கு", "கடைசி வரியை அழி", "டிலீட்"],
    paragraph: ["புதிய பத்தி", "புது பத்தி"],
    time: ["எவ்வளவு நேரம் இருக்கிறது", "நேரம் எவ்வளவு", "எவ்வளவு நேரம் உள்ளது", "எவ்வளவு நேரம் மீதம்"],
    help: ["உதவி", "ஹெல்ப்"],
    submit: ["சமர்ப்பி", "சமர்ப்பிக்கவும்", "சப்மிட்"],
    call: ["ஆசிரியரை அழை", "சார்", "மேடம்", "சாரை அழை", "மேடத்தை அழை"],
    start: ["தொடங்கு", "தொடங்குங்கள்", "தேர்வைத் தொடங்கு", "ஆரம்பி", "ஸ்டார்ட்"],
    confirm: ["ஆம்", "ஆமாம்", "சரி"],
    cancel: ["இல்லை", "வேண்டாம்"],
  },
  te: {
    given: ["ఇచ్చిన దత్తాంశం", "దత్తాంశం చదువు"], // machine translation, not native-checked
    spell: ["స్పెల్"], // the English word, as students say it; not native-checked
    next: ["తదుపరి ప్రశ్న", "తర్వాతి ప్రశ్న", "తర్వాత", "నెక్స్ట్"],
    previous: ["మునుపటి ప్రశ్న", "వెనక్కి"],
    question: ["ప్రశ్న మళ్ళీ చదువు", "మళ్ళీ చెప్పు", "మళ్ళీ"],
    answer: ["నా జవాబు చదువు", "జవాబు చదువు", "సమాధానం చదువు"],
    delete: ["తొలగించు", "చెరిపివేయి", "డిలీట్"],
    paragraph: ["కొత్త పేరా", "కొత్త పేరాగ్రాఫ్"],
    time: ["ఎంత సమయం ఉంది", "సమయం ఎంత"],
    help: ["సహాయం", "హెల్ప్"],
    submit: ["సమర్పించు", "సబ్మిట్"],
    call: ["టీచర్ని పిలువు", "సార్", "మేడమ్"],
    start: ["ప్రారంభించు", "మొదలుపెట్టు", "స్టార్ట్"],
    confirm: ["అవును", "సరే"],
    cancel: ["కాదు", "వద్దు"],
  },
  kn: {
    given: ["ಕೊಟ್ಟಿರುವ ದತ್ತಾಂಶ", "ದತ್ತಾಂಶ ಓದಿ"], // machine translation, not native-checked
    spell: ["ಸ್ಪೆಲ್"], // the English word, as students say it; not native-checked
    next: ["ಮುಂದಿನ ಪ್ರಶ್ನೆ", "ಮುಂದೆ", "ನೆಕ್ಸ್ಟ್"],
    previous: ["ಹಿಂದಿನ ಪ್ರಶ್ನೆ", "ಹಿಂದೆ"],
    question: ["ಪ್ರಶ್ನೆ ಮತ್ತೆ ಓದು", "ಮತ್ತೆ ಹೇಳು", "ಮತ್ತೆ"],
    answer: ["ನನ್ನ ಉತ್ತರ ಓದು", "ಉತ್ತರ ಓದು"],
    delete: ["ಅಳಿಸು", "ತೆಗೆದುಹಾಕು", "ಡಿಲೀಟ್"],
    paragraph: ["ಹೊಸ ಪ್ಯಾರಾ", "ಹೊಸ ಪ್ಯಾರಾಗ್ರಾಫ್"],
    time: ["ಎಷ್ಟು ಸಮಯ ಉಳಿದಿದೆ", "ಸಮಯ ಎಷ್ಟು"],
    help: ["ಸಹಾಯ", "ಹೆಲ್ಪ್"],
    submit: ["ಸಲ್ಲಿಸು", "ಸಬ್ಮಿಟ್"],
    call: ["ಶಿಕ್ಷಕರನ್ನು ಕರೆಯಿರಿ", "ಸರ್", "ಮೇಡಂ", "ಸರ್ ಕರೆಯಿರಿ", "ಮೇಡಂ ಕರೆಯಿರಿ"],
    start: ["ಪ್ರಾರಂಭಿಸು", "ಶುರು ಮಾಡು", "ಶುರು ಮಾಡಿ", "ಪರೀಕ್ಷೆ ಶುರು ಮಾಡಿ", "ಪ್ರಾರಂಭಿಸಿ", "ಸ್ಟಾರ್ಟ್"],
    confirm: ["ಹೌದು", "ಸರಿ"],
    cancel: ["ಇಲ್ಲ", "ಬೇಡ"],
  },
  ml: {
    given: ["തന്നിരിക്കുന്ന വിവരങ്ങൾ", "വിവരങ്ങൾ വായിക്കുക"], // machine translation, not native-checked
    spell: ["സ്പെൽ"], // the English word, as students say it; not native-checked
    next: ["അടുത്ത ചോദ്യം", "അടുത്തത്", "നെക്സ്റ്റ്"],
    previous: ["മുമ്പത്തെ ചോദ്യം", "പിന്നോട്ട്"],
    question: ["ചോദ്യം വീണ്ടും വായിക്കൂ", "വീണ്ടും പറയൂ", "വീണ്ടും"],
    answer: ["എന്റെ ഉത്തരം വായിക്കൂ", "ഉത്തരം വായിക്കൂ"],
    delete: ["മായ്ക്കൂ", "നീക്കം ചെയ്യൂ", "ഡിലീറ്റ്"],
    paragraph: ["പുതിയ ഖണ്ഡിക", "പുതിയ പാരഗ്രാഫ്"],
    time: ["എത്ര സമയം ബാക്കിയുണ്ട്", "സമയം എത്ര"],
    help: ["സഹായം", "ഹെൽപ്പ്"],
    submit: ["സമർപ്പിക്കൂ", "സബ്മിറ്റ്"],
    call: ["ടീച്ചറെ വിളിക്കൂ", "സാർ", "മാഡം"],
    start: ["ആരംഭിക്കൂ", "തുടങ്ങൂ", "സ്റ്റാർട്ട്"],
    confirm: ["അതെ", "ശരി"],
    cancel: ["ഇല്ല", "വേണ്ട"],
  },
  bn: {
    given: ["প্রদত্ত তথ্য", "তথ্য পড়ো"], // machine translation, not native-checked
    spell: ["স্পেল"], // the English word, as students say it; not native-checked
    next: ["পরের প্রশ্ন", "পরেরটা", "নেক্সট"],
    previous: ["আগের প্রশ্ন", "পিছনে"],
    question: ["প্রশ্নটা আবার পড়ো", "আবার বলো", "আবার"],
    answer: ["আমার উত্তর পড়ো", "উত্তর পড়ো"],
    delete: ["মুছে ফেলো", "মুছো", "ডিলিট"],
    paragraph: ["নতুন অনুচ্ছেদ", "নতুন প্যারা"],
    time: ["কত সময় বাকি", "সময় কত"],
    help: ["সাহায্য", "হেল্প"],
    submit: ["জমা দাও", "সাবমিট"],
    call: ["স্যারকে ডাকো", "ম্যাডামকে ডাকো", "স্যার", "ম্যাডাম"],
    start: ["শুরু করো", "স্টার্ট"],
    confirm: ["হ্যাঁ", "ঠিক আছে"],
    cancel: ["না", "থাক"],
  },
  mr: {
    given: ["दिलेली माहिती", "माहिती वाचा"], // machine translation, not native-checked
    spell: ["स्पेल"], // the English word, as students say it; not native-checked
    next: ["पुढचा प्रश्न", "पुढील प्रश्न", "पुढचा", "पुढे", "पुढे जा"],
    previous: ["मागचा प्रश्न", "मागील प्रश्न", "मागचा", "मागे", "मागे जा"],
    question: ["प्रश्न पुन्हा वाचा", "प्रश्न परत वाचा", "प्रश्न ऐका", "प्रश्न ऐकवा", "पुन्हा सांगा", "परत सांगा", "पुन्हा"],
    answer: ["माझं उत्तर वाचा", "माझे उत्तर वाचा", "उत्तर वाचा", "उत्तर ऐका", "उत्तर ऐकवा", "माझे उत्तर ऐकवा", "वाचून दाखवा"],
    last: ["शेवटची ओळ वाचा", "शेवटची ओळ ऐकवा", "शेवटची ओळ ऐका", "शेवटचे वाक्य वाचा"],
    delete: ["खोडा", "पुसा", "काढून टाका", "शेवटची ओळ खोडा", "शेवटची ओळ काढा", "हटवा", "डिलीट करा"],
    paragraph: ["नवीन परिच्छेद", "नवा परिच्छेद", "नवीन पॅरा"],
    time: ["किती वेळ उरला आहे", "किती वेळ उरला", "किती वेळ बाकी आहे", "वेळ किती", "किती वेळ"],
    slower: ["हळू बोला", "हळू"],
    faster: ["भरभर बोला", "जलद बोला", "लवकर बोला"],
    help: ["मदत", "मदत करा"],
    stop: ["थांबा", "थांब"],
    submit: ["जमा करा", "सबमिट करा", "उत्तरे जमा करा", "पेपर जमा करा"],
    call: ["सरांना बोलवा", "मॅडमना बोलवा", "शिक्षकांना बोलवा", "पर्यवेक्षकांना बोलवा", "मॅडम", "सर"],
    screenOff: ["स्क्रीन बंद करा"],
    screenOn: ["स्क्रीन चालू करा", "स्क्रीन सुरू करा"],
    start: ["सुरू करा", "सुरू करूया", "परीक्षा सुरू करा", "चालू करा"],
    confirm: ["हो", "होय", "बरोबर", "ठीक आहे"],
    cancel: ["नाही", "नको", "चूक"],
  },
  gu: {
    given: ["આપેલી માહિતી", "માહિતી વાંચો"], // machine translation, not native-checked
    spell: ["સ્પેલ"], // the English word, as students say it; not native-checked
    next: ["આગળનો પ્રશ્ન", "આગળ", "નેક્સ્ટ"],
    previous: ["પાછળનો પ્રશ્ન", "પાછળ"],
    question: ["પ્રશ્ન ફરી વાંચો", "ફરીથી બોલો", "ફરીથી"],
    answer: ["મારો જવાબ વાંચો", "જવાબ વાંચો"],
    delete: ["ભૂંસો", "કાઢી નાખો", "ડિલીટ"],
    paragraph: ["નવો ફકરો", "નવો પેરા"],
    time: ["કેટલો સમય બાકી છે", "સમય કેટલો"],
    help: ["મદદ", "હેલ્પ"],
    submit: ["જમા કરો", "સબમિટ"],
    call: ["સરને બોલાવો", "મેડમને બોલાવો", "સર", "મેડમ"],
    start: ["શરૂ કરો", "સ્ટાર્ટ"],
    confirm: ["હા", "બરાબર"],
    cancel: ["ના"],
  },
};

// The commands the other languages were missing: reading the last line, voice speed,
// stopping, and the screen.
const NATIVE_MORE = {
  ta: {
    last: ["கடைசி வரியைப் படி", "கடைசி வரி"], slower: ["மெதுவாக பேசு", "மெதுவாக"], faster: ["வேகமாக பேசு", "வேகமாக"],
    stop: ["நிறுத்து", "நிறுத்துங்கள்"], screenOff: ["திரையை அணை", "ஸ்கிரீன் ஆஃப்"], screenOn: ["திரையை இயக்கு", "ஸ்கிரீன் ஆன்"],
    // Polite forms
    next: ["அடுத்த கேள்விக்குச் செல்"], answer: ["என் பதிலைப் படியுங்கள்", "பதிலைப் படியுங்கள்"], submit: ["சமர்ப்பியுங்கள்"],
    call: ["சாரை அழையுங்கள்", "மேடத்தை அழையுங்கள்"],
  },
  te: {
    last: ["చివరి లైన్ చదువు"], slower: ["నెమ్మదిగా మాట్లాడు", "నెమ్మదిగా"], faster: ["వేగంగా మాట్లాడు", "వేగంగా"],
    stop: ["ఆపు"], screenOff: ["స్క్రీన్ ఆఫ్"], screenOn: ["స్క్రీన్ ఆన్"],
  },
  kn: {
    last: ["ಕೊನೆಯ ಸಾಲು ಓದು", "ಕೊನೆಯ ಸಾಲು ಓದಿ"], slower: ["ನಿಧಾನವಾಗಿ ಮಾತನಾಡು", "ನಿಧಾನವಾಗಿ"], faster: ["ವೇಗವಾಗಿ ಮಾತನಾಡು", "ವೇಗವಾಗಿ"],
    stop: ["ನಿಲ್ಲಿಸು", "ನಿಲ್ಲಿಸಿ"], screenOff: ["ಸ್ಕ್ರೀನ್ ಆಫ್"], screenOn: ["ಸ್ಕ್ರೀನ್ ಆನ್"],
    // Polite forms
    next: ["ಮುಂದಿನ ಪ್ರಶ್ನೆಗೆ ಹೋಗಿ"], question: ["ಪ್ರಶ್ನೆ ಮತ್ತೆ ಓದಿ"], answer: ["ಉತ್ತರ ಓದಿ", "ನನ್ನ ಉತ್ತರ ಓದಿ"],
    submit: ["ಸಲ್ಲಿಸಿ"], help: ["ಸಹಾಯ ಮಾಡಿ"], call: ["ಸರ್ ಅವರನ್ನು ಕರೆಯಿರಿ", "ಮೇಡಂ ಅವರನ್ನು ಕರೆಯಿರಿ"],
  },
  ml: {
    last: ["അവസാന വരി വായിക്കൂ"], slower: ["പതുക്കെ പറയൂ", "പതുക്കെ"], faster: ["വേഗം പറയൂ", "വേഗം"],
    stop: ["നിർത്തൂ"], screenOff: ["സ്ക്രീൻ ഓഫ്"], screenOn: ["സ്ക്രീൻ ഓൺ"],
  },
  bn: {
    last: ["শেষ লাইন পড়ো"], slower: ["আস্তে বলো", "আস্তে"], faster: ["তাড়াতাড়ি বলো", "দ্রুত বলো"],
    stop: ["থামো"], screenOff: ["স্ক্রিন বন্ধ করো"], screenOn: ["স্ক্রিন চালু করো"],
  },
  gu: {
    last: ["છેલ્લી લાઇન વાંચો"], slower: ["ધીમે બોલો", "ધીમે"], faster: ["ઝડપથી બોલો", "ઝડપથી"],
    stop: ["થોભો", "અટકો"], screenOff: ["સ્ક્રીન બંધ કરો"], screenOn: ["સ્ક્રીન ચાલુ કરો"],
  },
};
for (const [lang, commands] of Object.entries(NATIVE_MORE)) {
  for (const [type, list] of Object.entries(commands)) NATIVE[lang][type] = [...(NATIVE[lang][type] || []), ...list];
}

// The words on the seat's own buttons ("उत्तर सुनें"), polite forms ("जमा कीजिए"), and English
// said through a Hindi or Marathi speech engine ("रीड माय आंसर"). A student who has seen the
// buttons, or is told the commands by a teacher, may say any of these.
const MORE = {
  next: ["अगला क्वेश्चन", "agla question", "next question please"],
  previous: ["प्रीवियस", "प्रीवियस क्वेश्चन", "पिछला क्वेश्चन", "pichla question", "previous one"],
  question: [
    "प्रश्न सुनें", "प्रश्न सुनो", "प्रश्न सुनाओ", "प्रश्न सुनाइए", "सवाल सुनो", "सवाल सुनाओ", "प्रश्न फिर से पढ़ो",
    "प्रश्न दोबारा पढ़ो", "रिपीट क्वेश्चन", "prashn suno", "sawal suno", "read the question again",
  ],
  answer: [
    "उत्तर सुनें", "उत्तर सुनो", "उत्तर सुनाइए", "जवाब सुनें", "जवाब सुनो", "जवाब सुनाइए", "मेरा उत्तर सुनाओ",
    "मेरा उत्तर सुनो", "उत्तर पढ़कर सुनाओ", "उत्तर पढ़ के सुनाओ", "रीड आंसर", "रीड माय आंसर", "रीड माय आन्सर",
    "uttar suno", "uttar sunao", "jawab suno", "read back my answer",
  ],
  last: ["आखिरी लाइन सुनें", "आखिरी लाइन सुनो", "आखिरी वाक्य सुनो", "आखिरी लाइन पढ़ो", "last line", "read the last line"],
  delete: [
    "आखिरी लाइन हटाएँ", "आखिरी लाइन हटा दो", "आखिरी वाक्य हटा दो", "हटा दो", "मिटा दो", "डिलीट कर दो",
    "delete last line", "delete the last line", "remove that",
  ],
  paragraph: ["नया पैराग्राफ शुरू करो", "new para"],
  time: ["कितना समय", "कितना समय है", "टाइम लेफ्ट", "टाइम कितना बचा है", "how much time left"],
  slower: ["धीरे बोलिए", "धीरे बोलें", "स्लो", "थोड़ा धीरे"],
  faster: ["तेज़ बोलिए", "तेज बोलें", "फास्ट", "थोड़ा तेज़"],
  help: ["मदद करो", "मदद कीजिए", "हेल्प करो", "help me"],
  stop: ["रुकिए", "रुक जाओ", "बस", "स्टॉप"],
  submit: ["जमा करें", "जमा कीजिए", "जमा कर दो", "सबमिट कर दो", "उत्तर जमा करें", "पेपर जमा करो", "submit the exam"],
  call: [
    "निरीक्षक को बुलाएँ", "निरीक्षक को बुलाइए", "टीचर को बुलाइए", "सर को बुलाइए", "मैडम को बुलाइए", "सर को बुलाएँ",
    "मैडम को बुलाएँ", "सर जी",
  ],
  screenOff: ["स्क्रीन बंद कर दो", "स्क्रीन ऑफ", "स्क्रीन ऑफ करो"],
  screenOn: ["स्क्रीन चालू कर दो", "स्क्रीन ऑन", "स्क्रीन ऑन करो"],
  start: ["शुरू कीजिए", "शुरू करें", "परीक्षा शुरू करें", "स्टार्ट करो", "start the exam"],
  confirm: ["हाँ जी", "जी हाँ", "ठीक है", "सही है", "हाँ सही है", "yes please", "correct"],
  cancel: ["नहीं जी", "जी नहीं", "रहने दो", "गलत", "galat", "wrong"],
};

const LOOKUP = Object.fromEntries(
  Object.entries(PHRASES).map(([type, list]) => [type, new Set(list.map(fold))])
);
// English words the way an Indian-language speech engine writes them: a Tamil student told to
// say "call sir" is heard as "கால் சார்".
const LOANWORDS = {
  call: [
    "कॉल सर", "कॉल मैडम", "कॉल मॅडम", "கால் சார்", "கால் மேடம்", "కాల్ సార్", "కాల్ మేడమ్", "ಕಾಲ್ ಸರ್", "ಕಾಲ್ ಮೇಡಂ",
    "കോൾ സാർ", "കോൾ മാഡം", "কল স্যার", "কল ম্যাডাম", "કોલ સર", "કૉલ સર", "કોલ મેડમ",
  ],
  confirm: ["यस", "येस", "எஸ்", "యెస్", "ಯೆಸ್", "യെസ്", "ইয়েস", "યસ", "યેસ"],
  cancel: ["नो", "நோ", "నో", "ನೋ", "നോ", "নো", "નો"],
};
for (const commands of [...Object.values(NATIVE), LOANWORDS, MORE]) {
  for (const [type, list] of Object.entries(commands)) for (const phrase of list) LOOKUP[type].add(fold(phrase));
}

// Before the exam starts, anything that says "start" starts it ("चलिए शुरू करते हैं",
// "हो, सुरू करा", "let's begin"), unless it also says no ("अभी शुरू मत करो", "don't start").
const START_STEMS = [
  "start", "begin", "shuru", "suru", "स्टार्ट", "शुरू", "सुरू", "आरंभ", "प्रारंभ", "শুরু", "આરંભ", "શરૂ", "தொடங்க",
  "ஆரம்பி", "ప్రారంభ", "మొదలు", "ಪ್ರಾರಂಭ", "ಶುರು", "ಆರಂಭ", "തുടങ്ങ", "ആരംഭ",
].map(fold);
const NO_WORDS = new Set(
  [
    "no", "not", "dont", "don", "wait", "later", "नहीं", "नही", "मत", "ना", "रुको", "रुकिए", "नको", "नाही", "थांबा", "না", "থামো",
    "வேண்டாம்", "இல்லை", "వద్దు", "కాదు", "ಬೇಡ", "ಇಲ್ಲ", "വേണ്ട", "ഇല്ല", "નહીં", "ના",
  ].map(fold)
);
export function mentionsStart(raw) {
  const words = fold(raw).split(" ").filter(Boolean);
  if (!words.length || words.some((w) => NO_WORDS.has(w))) return false;
  return words.some((w) => START_STEMS.some((stem) => w.startsWith(stem)));
}

// For the tests: every language's own command words, and every phrase in its folded form.
export const NATIVE_COMMANDS = NATIVE;
export const COMMAND_TYPES = [...Object.keys(PHRASES)];
export const COMMAND_PHRASES = LOOKUP;

const ALWAYS = [
  "next", "previous", "question", "answer", "given", "spell", "last", "delete", "paragraph", "time", "slower", "faster", "help",
  "stop", "submit", "call", "screenOff", "screenOn",
];

const NUMBER_WORDS = Object.fromEntries(
  Object.entries({
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
    eighteen: 18, nineteen: 19, twenty: 20, first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
    // Common mishearings of numbers after "question" in English speech engines.
    to: 2, too: 2, for: 4, won: 1,
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhah: 6, chhe: 6, saat: 7, aath: 8,
    nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17,
    atharah: 18, unnis: 19, bees: 20,
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "छे": 6, "सात": 7,
    "आठ": 8, "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12, "तेरह": 13, "चौदह": 14, "पंद्रह": 15,
    "पन्द्रह": 15, "सोलह": 16, "सत्रह": 17, "अठारह": 18, "उन्नीस": 19, "बीस": 20, "पहला": 1,
    "दूसरा": 2, "तीसरा": 3, "चौथा": 4, "पांचवां": 5, "पाँचवाँ": 5,
    // Marathi
    "दोन": 2, "पाच": 5, "सहा": 6, "नऊ": 9, "दहा": 10,
    // One to ten in Tamil, Telugu, Kannada, Malayalam, Bengali and Gujarati
    "ஒன்று": 1, "இரண்டு": 2, "மூன்று": 3, "நான்கு": 4, "ஐந்து": 5, "ஆறு": 6, "ஏழு": 7, "எட்டு": 8, "ஒன்பது": 9, "பத்து": 10,
    "ఒకటి": 1, "రెండు": 2, "మూడు": 3, "నాలుగు": 4, "ఐదు": 5, "ఆరు": 6, "ఏడు": 7, "ఎనిమిది": 8, "తొమ్మిది": 9, "పది": 10,
    "ಒಂದು": 1, "ಎರಡು": 2, "ಮೂರು": 3, "ನಾಲ್ಕು": 4, "ಐದು": 5, "ಆರು": 6, "ಏಳು": 7, "ಎಂಟು": 8, "ಒಂಬತ್ತು": 9, "ಹತ್ತು": 10,
    // Spoken forms: Tamil "ரெண்டு" and "ஒரு", and English numbers through a Hindi or Marathi engine.
    "ரெண்டு": 2, "ஒரு": 1, "टू": 2, "थ्री": 3,
    "ഒന്ന്": 1, "രണ്ട്": 2, "മൂന്ന്": 3, "നാല്": 4, "അഞ്ച്": 5, "ആറ്": 6, "ഏഴ്": 7, "എട്ട്": 8, "ഒൻപത്": 9, "പത്ത്": 10,
    "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9, "দশ": 10,
    "એક": 1, "બે": 2, "ત્રણ": 3, "ચાર": 4, "પાંચ": 5, "છ": 6, "સાત": 7, "આઠ": 8, "નવ": 9, "દસ": 10,
  }).map(([word, n]) => [normalize(word), n])
);

const QUESTION_WORDS = new Set(
  [
    "question", "q", "prashn", "prashna", "sawal", "savaal", "sawaal", "प्रश्न", "सवाल", "क्वेश्चन",
    "கேள்வி", "ప్రశ్న", "ಪ್ರಶ್ನೆ", "ചോദ്യം", "প্রশ্ন", "પ્રશ્ન",
  ].map(normalize)
);
const FILLERS = new Set(["number", "no", "नंबर", "संख्या", "क्रमांक"].map(normalize));
const GO_PREFIXES = ["go to", "open", "jump to"].map((p) => normalize(p).split(" "));
const GO_SUFFIXES = ["par jao", "pe jao", "kholo", "पर जाओ", "पे जाओ", "पर चलो", "खोलो"].map((p) =>
  normalize(p).split(" ")
);

function toNumber(word) {
  if (/^\d{1,2}$/.test(word)) return Number(word);
  return NUMBER_WORDS[word] || null;
}

function startsWith(words, prefix) {
  return prefix.every((w, i) => words[i] === w);
}

function endsWith(words, suffix) {
  return suffix.every((w, i) => words[words.length - suffix.length + i] === w);
}

// "question 3", "go to question three", "प्रश्न नंबर तीन", "तीसरा प्रश्न", "3 नंबर सवाल पर जाओ", "கேள்வி மூன்று"
export function parseGoto(text) {
  let words = normalize(text).split(" ").filter(Boolean);
  for (const prefix of GO_PREFIXES) {
    if (words.length > prefix.length && startsWith(words, prefix)) {
      words = words.slice(prefix.length);
      break;
    }
  }
  for (const suffix of GO_SUFFIXES) {
    if (words.length > suffix.length && endsWith(words, suffix)) {
      words = words.slice(0, words.length - suffix.length);
      break;
    }
  }
  words = words.filter((w) => !FILLERS.has(w));
  if (words.length !== 2) return null;
  const [a, b] = words;
  if (QUESTION_WORDS.has(a)) return toNumber(b);
  if (QUESTION_WORDS.has(b)) return toNumber(a);
  return null;
}

// "delete the last two lines", "remove last 3 lines", "आखिरी दो लाइन हटाओ", "शेवटच्या दोन ओळी खोडा",
// "ಕೊನೆಯ ಎರಡು ಸಾಲು ಅಳಿಸಿ", "கடைசி இரண்டு வரிகளை அழி". Every word has to belong to the command, so an
// answer that happens to say "remove" or "line" is still written down. English words match whole;
// words in Indian languages match by their start, so every ending counts (ಸಾಲು, ಸಾಲುಗಳನ್ನು; ओळ, ओळी).
const deleteWords = (exact, stems) => ({ exact: new Set(exact.map(fold)), stems: stems.map(fold) });
const DELETE_VERB = deleteWords(
  ["delete", "remove", "erase", "clear", "cut", "scratch", "undo", "backspace", "wipe"],
  ["हटा", "मिटा", "काट", "निकाल", "डिलीट", "रिमूव", "खोड", "पुस", "काढ", "हटव", "मिटव", "ಅಳಿಸ", "ತೆಗೆ", "ಡಿಲೀಟ್", "அழி", "நீக்", "டிலீட்"]
);
const DELETE_LINE = deleteWords(
  ["line", "lines", "sentence", "sentences"],
  ["लाइन", "लाईन", "पंक्ति", "वाक्य", "ओळ", "ಸಾಲ", "ವಾಕ್ಯ", "ಲೈನ್", "வரி", "வாக்கிய", "லைன்"]
);
const DELETE_LAST = deleteWords(
  ["last", "previous", "final", "latest", "ಹಿಂದಿನ", "முந்தைய"],
  ["आखिर", "अंतिम", "पिछ", "लास्ट", "शेवट", "माग", "ಕೊನೆ", "ಲಾಸ್ಟ್", "கடைசி", "லாஸ்ட்"]
);
const DELETE_GLUE = new Set(
  [
    "the", "my", "that", "those", "these", "this", "it", "please", "of", "a", "just",
    "करो", "करें", "कीजिए", "करिए", "कर", "दो", "दें", "दीजिए", "को", "प्लीज", "वाली", "वाले", "ये", "यह", "मेरी", "मेरे",
    "करा", "टाका", "टाक", "ना", "माझी", "माझ्या", "ह्या", "या", "त्या",
    "ಮಾಡಿ", "ಮಾಡು", "ದಯವಿಟ್ಟು", "ಬಿಡಿ", "ಬಿಡು", "ಹಾಕಿ", "ಹಾಕು", "ನನ್ನ",
    "செய்", "செய்யவும்", "பண்ணு", "பண்ணுங்க", "பண்ணுங்கள்", "தயவுசெய்து", "விடு", "விடுங்கள்", "என்", "என்னுடைய",
  ].map(fold)
);
const MAX_DELETE = 20;
const isWord = (word, group) => Boolean(word) && (group.exact.has(word) || group.stems.some((s) => word.startsWith(s)));

// How many lines to delete, or null when the student said something else.
export function parseDelete(raw) {
  const plain = normalize(raw).split(" ").filter(Boolean);
  const words = plain.map(fold);
  if (!words.length || words.length > 8) return null;
  let verb = false;
  let n = null;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (isWord(word, DELETE_VERB)) {
      verb = true;
      continue;
    }
    const count = toNumber(plain[i]);
    if (count) {
      // A count sits before "lines" or after "last" ("two lines", "last two"), or right after the
      // verb ("delete 2"), except the दो of "हटा दो", which only means "do it".
      const afterVerb = isWord(words[i - 1], DELETE_VERB) && plain[i] !== "दो";
      if (isWord(words[i + 1], DELETE_LINE) || isWord(words[i - 1], DELETE_LAST) || afterVerb) n = count;
      continue;
    }
    if (isWord(word, DELETE_LINE) || isWord(word, DELETE_LAST) || DELETE_GLUE.has(word)) continue;
    return null;
  }
  return verb ? Math.min(n || 1, MAX_DELETE) : null;
}

// Working on one line anywhere in the answer, by its number: "line 2" is the second thing the
// student said for this question.
//   "read line 2", "line two", "what does line 2 say", "दूसरी लाइन पढ़ो"      read it back
//   "replace line 2", "change the second line", "लाइन दो बदलो"                the next thing said replaces it
//   "insert after line 2", "add a line before line 1", "लाइन दो के बाद जोड़ो"  the next thing said goes there
//   "delete line 2", "remove the third line", "लाइन तीन हटाओ"                  take it out
// As with delete, every word has to belong to the command, so a sentence that mentions a line is
// still written down. "Lines" with a count ("delete the last two lines") stays with parseDelete.
const LINE_WORD = deleteWords(["line", "sentence", "step"], ["लाइन", "लाईन", "पंक्ति", "वाक्य"]);
const LINE_ORDINALS = Object.fromEntries(
  Object.entries({
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
    "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6, "7th": 7, "8th": 8, "9th": 9, "10th": 10,
    "पहली": 1, "दूसरी": 2, "तीसरी": 3, "चौथी": 4, "पांचवीं": 5, "पाँचवीं": 5, "छठी": 6, "सातवीं": 7, "आठवीं": 8,
    "नौवीं": 9, "दसवीं": 10, "पहला": 1, "दूसरा": 2, "तीसरा": 3, "चौथा": 4, "पांचवां": 5,
  }).map(([word, n]) => [fold(word), n])
);
const LINE_ACTION = {
  remove: DELETE_VERB,
  replace: deleteWords(
    ["replace", "change", "rewrite", "correct", "redo", "edit", "fix", "badlo", "badal", "sudharo"],
    ["बदल", "सुधार", "चेंज", "रिप्लेस"]
  ),
  insert: deleteWords(["insert", "add", "put", "jodo", "dalo"], ["जोड़", "डाल", "इंसर्ट"]),
  read: deleteWords(["read", "say", "says", "repeat", "hear", "tell", "padho", "sunao"], ["पढ़", "सुना", "बोल", "रीड"]),
};
const LINE_AFTER = deleteWords(["after", "below", "under", "baad"], ["बाद", "नीचे"]);
const LINE_BEFORE = deleteWords(["before", "above", "pehle", "pahle"], ["पहले", "ऊपर"]);
const LINE_GLUE = new Set(
  ["to", "at", "go", "what", "does", "is", "new", "me", "number", "no", "ke", "ki", "ka", "mein", "के", "की", "का", "में", "नंबर", "एक", "नई", "नया"].map(fold)
);

export function parseLine(raw) {
  const plain = normalize(raw).split(" ").filter(Boolean);
  const words = plain.map(fold);
  if (!words.length || words.length > 10) return null;
  // Which line: a number right after "line" ("line 2", "लाइन नंबर दो"), or an ordinal before it ("second line").
  let line = null;
  let lineWord = null;
  const used = new Set();
  for (let i = 0; i < words.length && line === null; i++) {
    if (!isWord(words[i], LINE_WORD) || words[i] === "lines") continue;
    let j = i + 1;
    while (j < words.length && FILLERS.has(plain[j])) j++;
    const after = j < words.length ? toNumber(plain[j]) : null;
    if (after) {
      [line, lineWord] = [after, words[i]];
      for (let k = i; k <= j; k++) used.add(k);
    } else if (i > 0 && LINE_ORDINALS[words[i - 1]]) {
      [line, lineWord] = [LINE_ORDINALS[words[i - 1]], words[i]];
      used.add(i - 1).add(i);
    }
  }
  if (!line) return null;
  let action = null;
  let where = null;
  for (let i = 0; i < words.length; i++) {
    if (used.has(i)) continue;
    const word = words[i];
    const verb = Object.keys(LINE_ACTION).find((a) => isWord(word, LINE_ACTION[a]));
    if (verb) {
      action ||= verb;
      continue;
    }
    if (isWord(word, LINE_AFTER)) where = "after";
    else if (isWord(word, LINE_BEFORE)) where = "before";
    else if (!(isWord(word, LINE_WORD) || isWord(word, DELETE_LAST) || DELETE_GLUE.has(word) || LINE_GLUE.has(word))) return null;
  }
  if (where && (!action || action === "read")) action = "insert";
  if (!action) {
    // "line 2" on its own reads it. "Step 2" on its own is how a student starts a line of working,
    // so it is written down.
    if (lineWord === "step") return null;
    action = "read";
  }
  // said: the number the student said. An insert stores the line it goes after (0: at the start).
  if (action === "insert") return { kind: "command", type: "line", action, line: where === "before" ? line - 1 : line, said: line };
  return { kind: "command", type: "line", action, line, said: line };
}

// What a careful scribe leaves out of spoken English: "um" and "uh", the stammered start of a word
// ("th- the"), and a word or a few said twice by accident ("please please", "I think I think").
// Only in English: Indian languages repeat words on purpose (धीरे धीरे, कभी कभी, ಬೇರೆ ಬೇರೆ), so
// those keep every word. Typed answers are never changed.
const FILLER_SOUNDS = new Set(["um", "umm", "uhm", "uh", "uhh", "er", "erm", "hmm", "hm", "mm", "mmm", "ah", "eh"]);
const FILLER_SOUNDS_INDIC = new Set(["हम्म", "उम्म", "अं", "उम", "उह", "अम्म", "ऊं"]);
// The same sounds stretched out, as a speech engine writes a long pause: "ummm", "uhhh", "hmmmm", "errr".
const FILLER_STRETCHED = /^(u+m+|u+h+|u+h+m+|e+r+m*|h+m+|m{2,}|a+h+|e+h+)$/;
const isFiller = (word) => FILLER_SOUNDS.has(word) || FILLER_STRETCHED.test(word);
// Words that are said twice on purpose.
const KEEP_TWICE = new Set(["very", "had", "that", "so", "bye", "no", "yes", "really", "far", "long", "again", "is", "many", "more"]);
// "twenty twenty", "2 2 5": numbers are said twice on purpose too.
const SAID_NUMBER =
  /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)$/;
const bare = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

export function cleanSpeech(raw, lang) {
  let words = String(raw || "").trim().split(/\s+/).filter(Boolean);
  if (lang !== "en") return words.filter((w) => !FILLER_SOUNDS_INDIC.has(w) && !isFiller(bare(w))).join(" ");
  words = words.filter((w) => !isFiller(bare(w)));
  words = words.filter((w, i) => {
    const start = /^([a-z]+)-$/i.exec(w);
    return !(start && words[i + 1] && bare(words[i + 1]).startsWith(start[1].toLowerCase()));
  });
  for (let size = 3; size >= 1; size--) {
    const out = [];
    for (const word of words) {
      out.push(word);
      const n = out.length;
      if (n < size * 2) continue;
      const a = out.slice(n - size * 2, n - size).map(bare);
      const b = out.slice(n - size).map(bare);
      const same = a.every((w, k) => w && w === b[k]);
      const deliberate = size === 1 && (KEEP_TWICE.has(a[0]) || SAID_NUMBER.test(a[0]));
      if (same && !deliberate) out.splice(n - size, size);
    }
    words = out;
  }
  return words.join(" ");
}

// context.started: the exam clock is running. context.asking: the app has just asked a yes or no question.
// "yes yes", "haan haan haan", "next next": a command said more than once is still that command.
// Only when the WHOLE utterance is one phrase repeated; a sentence is never shortened.
export function onceOf(key) {
  const words = key.split(" ");
  for (let size = 1; size <= words.length / 2; size++) {
    if (words.length % size) continue;
    if (words.every((w, i) => w === words[i % size])) return words.slice(0, size).join(" ");
  }
  return key;
}

export function parse(raw, context = {}) {
  const text = normalize(raw);
  if (!text) return { kind: "empty" };
  const key = fold(raw);
  const once = onceOf(key);
  const has = (type) => LOOKUP[type].has(key) || LOOKUP[type].has(once);
  const command = (type) => ({ kind: "command", type });
  if (!context.started && has("start")) return command("start");
  if (context.asking || context.pendingSubmit) {
    if (has("confirm")) return command("confirm");
    if (has("cancel")) return command("cancel");
  }
  for (const type of ALWAYS) if (has(type)) return command(type);
  const n = parseGoto(text);
  if (n) return { kind: "command", type: "goto", n };
  const target = parseLine(raw);
  if (target) return target;
  const lines = parseDelete(raw);
  if (lines) return { kind: "command", type: "delete", n: lines };
  return { kind: "dictation", text: String(raw).trim() };
}

const PUNCTUATION = [
  {
    mark: "stop",
    phrases: [
      "full stop", "fullstop", "period", "poorn viram", "purn viram", "पूर्ण विराम", "पूर्णविराम", "फुल स्टॉप",
      "फुलस्टॉप", "দাঁড়ি", "পূর্ণচ্ছেদ", "ফুল স্টপ", "முற்றுப்புள்ளி", "ஃபுல் ஸ்டாப்", "ఫుల్ స్టాప్",
      "ಪೂರ್ಣವಿರಾಮ", "ಫುಲ್ ಸ್ಟಾಪ್", "പൂർണ്ണവിരാമം", "ഫുൾ സ്റ്റോപ്പ്", "પૂર્ણવિરામ", "ફુલ સ્ટોપ", "పూర్ణ విరామం",
      "పూర్ణవిరామం",
    ],
  },
  {
    mark: ",",
    phrases: [
      "comma", "कॉमा", "अल्पविराम", "अल्प विराम", "स्वल्पविराम", "स्वल्प विराम", "কমা", "காற்புள்ளி", "கமா", "కామా",
      "ಕಾಮಾ", "ಅಲ್ಪವಿರಾಮ", "കോമ", "അങ്കുശം", "અલ્પવિરામ", "કોમા",
    ],
  },
  {
    mark: "?",
    phrases: [
      "question mark", "प्रश्नवाचक चिह्न", "प्रश्न चिह्न", "प्रश्नचिह्न", "क्वेश्चन मार्क", "प्रश्नचिन्ह", "प्रश्न चिन्ह",
      "प्रश्नार्थक चिन्ह", "প্রশ্নবোধক চিহ্ন", "জিজ্ঞাসা চিহ্ন", "கேள்விக்குறி", "ప్రశ్నార్థకం", "ప్రశ్నార్థక చిహ్నం",
      "ಪ್ರಶ್ನಾರ್ಥಕ ಚಿಹ್ನೆ", "ചോദ്യചിഹ്നം", "પ્રશ્નાર્થ ચિહ્ન", "પ્રશ્નાર્થચિહ્ન",
    ],
  },
].map((p) => ({ mark: p.mark, phrases: p.phrases.map((x) => normalize(x).split(" ")).sort((a, b) => b.length - a.length) }));

function matchPunctuation(norm, i) {
  for (const p of PUNCTUATION) {
    for (const words of p.phrases) {
      if (words.every((w, k) => norm[i + k] === w)) return { mark: p.mark, length: words.length };
    }
  }
  return null;
}

export function endsSentence(text) {
  return /[.?!।]\s*$/.test(String(text || ""));
}

// Hindi and Bengali end sentences with the danda; the other languages use a full stop.
const DANDA_LANGS = new Set(["hi", "bn"]);

export function formatDictation(raw, lang, { startsSentence = true } = {}) {
  const tokens = String(raw || "").trim().split(/\s+/).filter(Boolean);
  const norm = tokens.map(normalize);
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const hit = matchPunctuation(norm, i);
    if (hit) {
      const mark = hit.mark === "stop" ? (DANDA_LANGS.has(lang) ? "।" : ".") : hit.mark;
      if (out.length) out[out.length - 1] = out[out.length - 1].replace(/[.,?!।]+$/, "") + mark;
      else out.push(mark);
      i += hit.length;
      continue;
    }
    out.push(tokens[i]);
    i += 1;
  }
  if (lang !== "en") return out.join(" ");
  let capital = startsSentence;
  return out
    .map((word) => {
      const result = capital && /^[a-z]/.test(word) ? word[0].toUpperCase() + word.slice(1) : word;
      capital = /[.?!]$/.test(word);
      return result;
    })
    .join(" ");
}
