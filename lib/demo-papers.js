// Ready-made Class 10 papers for practice and for a first room.
// Science, History and Geography can be answered in any language: each student hears the paper,
// and answers, in their own (English, Hindi, Marathi, Kannada or Tamil here).
// A language paper (English, Hindi, Marathi, Kannada, Tamil) is answered in that language, whatever
// the student's own language is: answerLang fixes it, so a Kannada student taking the English
// paper is heard in English.
import { SAMPLE_PAPER } from "./paper.js";

const FIVE = ["en", "hi", "mr", "kn", "ta"];

const subject = (id, title, questions) => ({ id, subject: id, title, durationMinutes: 60, languages: FIVE, questions });
const languagePaper = (id, lang, title, questions) => ({
  id,
  subject: id,
  answerLang: lang,
  title: { [lang]: title },
  durationMinutes: 60,
  languages: [lang],
  questions: questions.map(([marks, text], i) => ({ id: "q" + (i + 1), marks, text: { [lang]: text } })),
});

export const DEMO_PAPERS = {
  mixed: SAMPLE_PAPER,
  science: subject(
    "science",
    {
      en: "Class 10 Science (demo paper)",
      hi: "कक्षा 10 विज्ञान (डेमो प्रश्न पत्र)",
      mr: "इयत्ता 10 विज्ञान (नमुना प्रश्नपत्रिका)",
      kn: "10ನೇ ತರಗತಿ ವಿಜ್ಞಾನ (ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆ)",
      ta: "10ஆம் வகுப்பு அறிவியல் (மாதிரி வினாத்தாள்)",
    },
    [
      {
        id: "q1",
        marks: 3,
        text: {
          en: "What is photosynthesis? Name the gas that plants give out during it.",
          hi: "प्रकाश संश्लेषण क्या है? इस दौरान पौधे कौन सी गैस छोड़ते हैं?",
          mr: "प्रकाशसंश्लेषण म्हणजे काय? या क्रियेत वनस्पती कोणता वायू बाहेर सोडतात?",
          kn: "ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ ಎಂದರೇನು? ಆ ಸಮಯದಲ್ಲಿ ಸಸ್ಯಗಳು ಯಾವ ಅನಿಲವನ್ನು ಹೊರಬಿಡುತ್ತವೆ?",
          ta: "ஒளிச்சேர்க்கை என்றால் என்ன? அப்போது தாவரங்கள் எந்த வாயுவை வெளியிடுகின்றன?",
        },
      },
      {
        id: "q2",
        marks: 3,
        text: {
          en: "Name the three states of matter and give one example of each.",
          hi: "पदार्थ की तीन अवस्थाओं के नाम लिखिए और हर एक का एक उदाहरण दीजिए।",
          mr: "पदार्थाच्या तीन अवस्थांची नावे लिहा आणि प्रत्येकाचे एक उदाहरण द्या.",
          kn: "ದ್ರವ್ಯದ ಮೂರು ಸ್ಥಿತಿಗಳನ್ನು ಹೆಸರಿಸಿ ಮತ್ತು ಪ್ರತಿಯೊಂದಕ್ಕೂ ಒಂದು ಉದಾಹರಣೆ ಕೊಡಿ.",
          ta: "பொருளின் மூன்று நிலைகளைக் குறிப்பிட்டு, ஒவ்வொன்றுக்கும் ஒரு உதாரணம் தருக.",
        },
      },
      {
        id: "q3",
        marks: 5,
        text: {
          en: "What is the difference between an acid and a base? Give one example of each.",
          hi: "अम्ल और क्षार में क्या अंतर है? हर एक का एक उदाहरण दीजिए।",
          mr: "आम्ल आणि आम्लारी यांत काय फरक आहे? प्रत्येकाचे एक उदाहरण द्या.",
          kn: "ಆಮ್ಲ ಮತ್ತು ಪ್ರತ್ಯಾಮ್ಲಗಳ ನಡುವಿನ ವ್ಯತ್ಯಾಸವೇನು? ಪ್ರತಿಯೊಂದಕ್ಕೂ ಒಂದು ಉದಾಹರಣೆ ಕೊಡಿ.",
          ta: "அமிலத்துக்கும் காரத்துக்கும் உள்ள வேறுபாடு என்ன? ஒவ்வொன்றுக்கும் ஒரு உதாரணம் தருக.",
        },
      },
    ]
  ),
  history: subject(
    "history",
    {
      en: "Class 10 History (demo paper)",
      hi: "कक्षा 10 इतिहास (डेमो प्रश्न पत्र)",
      mr: "इयत्ता 10 इतिहास (नमुना प्रश्नपत्रिका)",
      kn: "10ನೇ ತರಗತಿ ಇತಿಹಾಸ (ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆ)",
      ta: "10ஆம் வகுப்பு வரலாறு (மாதிரி வினாத்தாள்)",
    },
    [
      {
        id: "q1",
        marks: 2,
        text: {
          en: "Who was the first Prime Minister of India, and in which year did he take office?",
          hi: "भारत के पहले प्रधानमंत्री कौन थे, और उन्होंने किस वर्ष पद संभाला?",
          mr: "भारताचे पहिले पंतप्रधान कोण होते, आणि त्यांनी कोणत्या वर्षी पद स्वीकारले?",
          kn: "ಭಾರತದ ಮೊದಲ ಪ್ರಧಾನಮಂತ್ರಿ ಯಾರು, ಮತ್ತು ಅವರು ಯಾವ ವರ್ಷ ಅಧಿಕಾರ ವಹಿಸಿಕೊಂಡರು?",
          ta: "இந்தியாவின் முதல் பிரதமர் யார், அவர் எந்த ஆண்டு பதவியேற்றார்?",
        },
      },
      {
        id: "q2",
        marks: 3,
        text: {
          en: "Why did Mahatma Gandhi start the Salt March in 1930?",
          hi: "महात्मा गांधी ने 1930 में नमक सत्याग्रह क्यों शुरू किया?",
          mr: "महात्मा गांधींनी 1930 मध्ये मिठाचा सत्याग्रह का सुरू केला?",
          kn: "ಮಹಾತ್ಮ ಗಾಂಧಿಯವರು 1930ರಲ್ಲಿ ಉಪ್ಪಿನ ಸತ್ಯಾಗ್ರಹವನ್ನು ಏಕೆ ಆರಂಭಿಸಿದರು?",
          ta: "மகாத்மா காந்தி 1930இல் உப்பு சத்தியாகிரகத்தை ஏன் தொடங்கினார்?",
        },
      },
      {
        id: "q3",
        marks: 2,
        text: {
          en: "When did India become independent, and when did its Constitution come into force?",
          hi: "भारत कब स्वतंत्र हुआ, और उसका संविधान कब लागू हुआ?",
          mr: "भारत कधी स्वतंत्र झाला, आणि भारताचे संविधान कधी लागू झाले?",
          kn: "ಭಾರತ ಯಾವಾಗ ಸ್ವತಂತ್ರವಾಯಿತು, ಮತ್ತು ಅದರ ಸಂವಿಧಾನ ಯಾವಾಗ ಜಾರಿಗೆ ಬಂದಿತು?",
          ta: "இந்தியா எப்போது சுதந்திரம் பெற்றது, அதன் அரசியலமைப்பு எப்போது நடைமுறைக்கு வந்தது?",
        },
      },
    ]
  ),
  geography: subject(
    "geography",
    {
      en: "Class 10 Geography (demo paper)",
      hi: "कक्षा 10 भूगोल (डेमो प्रश्न पत्र)",
      mr: "इयत्ता 10 भूगोल (नमुना प्रश्नपत्रिका)",
      kn: "10ನೇ ತರಗತಿ ಭೂಗೋಳ (ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆ)",
      ta: "10ஆம் வகுப்பு புவியியல் (மாதிரி வினாத்தாள்)",
    },
    [
      {
        id: "q1",
        marks: 2,
        text: {
          en: "Name the longest river in India and two states it flows through.",
          hi: "भारत की सबसे लंबी नदी का नाम लिखिए और उन दो राज्यों के नाम बताइए जिनसे होकर वह बहती है।",
          mr: "भारतातील सर्वात लांब नदीचे नाव लिहा आणि ती ज्या दोन राज्यांतून वाहते त्यांची नावे सांगा.",
          kn: "ಭಾರತದ ಅತಿ ಉದ್ದದ ನದಿಯನ್ನು ಹೆಸರಿಸಿ, ಅದು ಹರಿಯುವ ಎರಡು ರಾಜ್ಯಗಳನ್ನು ತಿಳಿಸಿ.",
          ta: "இந்தியாவின் மிக நீளமான ஆற்றின் பெயரையும், அது பாயும் இரண்டு மாநிலங்களையும் எழுதுக.",
        },
      },
      {
        id: "q2",
        marks: 3,
        text: {
          en: "What are monsoon winds? How do they affect farming in India?",
          hi: "मानसूनी पवनें क्या हैं? वे भारत की खेती पर कैसे असर डालती हैं?",
          mr: "मान्सून वारे म्हणजे काय? त्यांचा भारतातील शेतीवर कसा परिणाम होतो?",
          kn: "ಮುಂಗಾರು ಮಾರುತಗಳು ಎಂದರೇನು? ಅವು ಭಾರತದ ಕೃಷಿಯ ಮೇಲೆ ಹೇಗೆ ಪರಿಣಾಮ ಬೀರುತ್ತವೆ?",
          ta: "பருவக்காற்று என்றால் என்ன? அது இந்திய விவசாயத்தை எப்படி பாதிக்கிறது?",
        },
      },
      {
        id: "q3",
        marks: 3,
        text: {
          en: "Name two types of soil found in India and one crop that grows well in each.",
          hi: "भारत में पाई जाने वाली दो प्रकार की मिट्टी के नाम लिखिए और हर एक में अच्छी उगने वाली एक फसल बताइए।",
          mr: "भारतात आढळणाऱ्या मातीच्या दोन प्रकारांची नावे लिहा आणि प्रत्येकात चांगले येणारे एक पीक सांगा.",
          kn: "ಭಾರತದಲ್ಲಿ ಕಂಡುಬರುವ ಎರಡು ಬಗೆಯ ಮಣ್ಣುಗಳನ್ನು ಹೆಸರಿಸಿ, ಪ್ರತಿಯೊಂದರಲ್ಲೂ ಚೆನ್ನಾಗಿ ಬೆಳೆಯುವ ಒಂದು ಬೆಳೆಯನ್ನು ತಿಳಿಸಿ.",
          ta: "இந்தியாவில் காணப்படும் இரண்டு வகை மண்ணின் பெயர்களையும், ஒவ்வொன்றிலும் நன்றாக வளரும் ஒரு பயிரையும் எழுதுக.",
        },
      },
    ]
  ),
  // Maths, in English and Hindi. Numerical questions are answered as working, one step per line,
  // and carry their values so the student can ask for them again ("given data").
  // The Hindi wording is ours and needs a check by a Hindi-medium maths teacher.
  // A real board paper: CBSE Class 10 Mathematics (Basic), 2023, the paper set for visually impaired
  // candidates (Q.P. code 430(B), Set 5). Nine of its 38 questions, in English, as printed. The
  // spoken form says the maths in words so the read-aloud is exact (x² is "x squared").
  calculus: {
    id: "calculus",
    subject: "maths",
    title: { en: "Class 12 Mathematics practice: calculus (integrals, derivatives, limits)" },
    durationMinutes: 60,
    languages: ["en"],
    questions: [
      { id: "q1", marks: 2, answerType: "numerical", text: { en: "Question 1. Evaluate ∫ (4x⁶ − 2x³ + 7x − 4) dx." } },
      { id: "q2", marks: 2, answerType: "numerical", text: { en: "Question 2. Evaluate ∫₀¹ x² dx." },
        spoken: { en: "Question 2. Evaluate the integral from 0 to 1 of x squared, d x." } },
      { id: "q3", marks: 2, answerType: "numerical", text: { en: "Question 3. Find dy/dx if y = x³ + 2x² − 5x + 1." } },
      { id: "q4", marks: 2, answerType: "numerical", text: { en: "Question 4. Differentiate sin²x with respect to x." } },
      { id: "q5", marks: 2, answerType: "numerical", text: { en: "Question 5. Evaluate lim x→0 (sin 3x)/x." },
        spoken: { en: "Question 5. Evaluate the limit as x tends to 0 of sine 3 x over x." } },
    ],
  },
  cbse: {
    id: "cbse",
    subject: "maths",
    title: { en: "CBSE Class 10 Mathematics (Basic) 2023, for visually impaired candidates, Q.P. 430(B)" },
    durationMinutes: 180,
    languages: ["en"],
    questions: [
      {
        id: "q1", marks: 1,
        text: { en: "Question 2. The product of the HCF and LCM of two numbers 50 and 20 is: (a) 10 (b) 100 (c) 1000 (d) 20" },
        spoken: { en: "Question 2. The product of the H C F and L C M of two numbers, 50 and 20, is: option a, 10. Option b, 100. Option c, 1000. Option d, 20." },
      },
      {
        id: "q2", marks: 1,
        text: { en: "Question 4. A quadratic polynomial whose zeroes are 2 and 3 is: (a) x² + 5x + 6 (b) x² − 5x − 6 (c) x² + x − 6 (d) x² − 5x + 6" },
        spoken: { en: "Question 4. A quadratic polynomial whose zeroes are 2 and 3 is: option a, x squared plus 5 x plus 6. Option b, x squared minus 5 x minus 6. Option c, x squared plus x minus 6. Option d, x squared minus 5 x plus 6." },
      },
      {
        id: "q3", marks: 1,
        text: { en: "Question 16. A number is chosen at random from numbers 1 to 20. The probability that it is a prime number is: (a) 7/20 (b) 3/10 (c) 1/2 (d) 2/5" },
        spoken: { en: "Question 16. A number is chosen at random from numbers 1 to 20. The probability that it is a prime number is: option a, 7 by 20. Option b, 3 by 10. Option c, 1 by 2. Option d, 2 by 5." },
      },
      {
        id: "q4", marks: 2, answerType: "numerical",
        text: { en: "Question 21. Find two numbers whose sum is 75 and the difference is 25." },
        given: [
          { kind: "given", text: "sum = 75", spoken: { en: "the sum, 75" } },
          { kind: "given", text: "difference = 25", spoken: { en: "the difference, 25" } },
        ],
      },
      {
        id: "q5", marks: 2, answerType: "numerical",
        text: { en: "Question 22. A vertical pole 30 m high casts a shadow 15 m long on the ground. At the same time, a tower casts a shadow 70 m long on the ground. Find the height of the tower." },
        spoken: { en: "Question 22. A vertical pole 30 metres high casts a shadow 15 metres long on the ground. At the same time, a tower casts a shadow 70 metres long on the ground. Find the height of the tower." },
        given: [
          { kind: "given", text: "pole = 30 m", spoken: { en: "the pole, 30 metres" } },
          { kind: "given", text: "pole's shadow = 15 m", spoken: { en: "the pole's shadow, 15 metres" } },
          { kind: "given", text: "tower's shadow = 70 m", spoken: { en: "the tower's shadow, 70 metres" } },
        ],
      },
      {
        id: "q6", marks: 2, answerType: "numerical",
        text: { en: "Question 24 (a). The length of an arc of a circle of radius 18 cm is 10π cm. Find the angle subtended by this arc at the centre of the circle." },
        spoken: { en: "Question 24 a. The length of an arc of a circle of radius 18 centimetres is 10 pi centimetres. Find the angle subtended by this arc at the centre of the circle." },
        given: [
          { kind: "given", text: "r = 18 cm", spoken: { en: "radius, 18 centimetres" } },
          { kind: "given", text: "arc length = 10π cm", spoken: { en: "arc length, 10 pi centimetres" } },
        ],
      },
      {
        id: "q7", marks: 3, answerType: "numerical",
        text: { en: "Question 27. Find the zeroes of the quadratic polynomial x² − 5x − 6 and verify the relationship between the zeroes and the coefficients." },
        spoken: { en: "Question 27. Find the zeroes of the quadratic polynomial x squared minus 5 x minus 6, and verify the relationship between the zeroes and the coefficients." },
      },
      {
        id: "q8", marks: 3, answerType: "numerical",
        text: { en: "Question 28 (a). Solve the following pair of linear equations: 8x + 5y = 9; 3x + 2y = 4" },
        spoken: { en: "Question 28 a. Solve the following pair of linear equations. First: 8 x plus 5 y equals 9. Second: 3 x plus 2 y equals 4." },
      },
      {
        id: "q9", marks: 2,
        text: { en: "Question 23. Prove that in two concentric circles, the chord of the larger circle, which touches the smaller circle, is bisected at the point of contact." },
      },
    ],
  },
  maths: {
    id: "maths",
    subject: "maths",
    title: { en: "Class 10 Mathematics (demo paper)", hi: "कक्षा 10 गणित (डेमो प्रश्न पत्र)" },
    durationMinutes: 60,
    languages: ["en", "hi"],
    questions: [
      {
        id: "q1",
        marks: 2,
        answerType: "numerical",
        text: { en: "Solve for x: 2x + 3 = 11", hi: "x का मान ज्ञात कीजिए: 2x + 3 = 11" },
        spoken: {
          en: "Solve for x: two x plus three equals eleven.",
          hi: "x का मान ज्ञात कीजिए: दो x धन तीन बराबर ग्यारह।",
        },
      },
      {
        id: "q2",
        marks: 3,
        answerType: "numerical",
        text: {
          en: "Find the area of a circle of radius 7 cm. Take π = 22/7.",
          hi: "7 सेमी त्रिज्या वाले वृत्त का क्षेत्रफल ज्ञात कीजिए। π = 22/7 लीजिए।",
        },
        spoken: {
          en: "Find the area of a circle of radius seven centimetres. Take pi as twenty two by seven.",
          hi: "सात सेंटीमीटर त्रिज्या वाले वृत्त का क्षेत्रफल ज्ञात कीजिए। पाई को बाईस बटा सात लीजिए।",
        },
        given: [
          { kind: "given", text: "r = 7 cm", spoken: { en: "radius, seven centimetres", hi: "त्रिज्या, सात सेंटीमीटर" } },
          { kind: "constant", text: "π = 22/7", spoken: { en: "pi, twenty two by seven", hi: "पाई, बाईस बटा सात" } },
        ],
      },
      {
        id: "q3",
        marks: 3,
        answerType: "numerical",
        text: {
          en: "A rectangle is 12 cm long and 5 cm wide. Find the length of its diagonal.",
          hi: "एक आयत की लंबाई 12 सेमी और चौड़ाई 5 सेमी है। उसके विकर्ण की लंबाई ज्ञात कीजिए।",
        },
        spoken: {
          en: "A rectangle is twelve centimetres long and five centimetres wide. Find the length of its diagonal.",
          hi: "एक आयत की लंबाई बारह सेंटीमीटर और चौड़ाई पाँच सेंटीमीटर है। उसके विकर्ण की लंबाई ज्ञात कीजिए।",
        },
        given: [
          { kind: "given", text: "l = 12 cm", spoken: { en: "length, twelve centimetres", hi: "लंबाई, बारह सेंटीमीटर" } },
          { kind: "given", text: "b = 5 cm", spoken: { en: "breadth, five centimetres", hi: "चौड़ाई, पाँच सेंटीमीटर" } },
        ],
      },
      {
        id: "q4",
        marks: 3,
        answerType: "numerical",
        text: { en: "Find the roots of x² − 5x + 6 = 0", hi: "x² − 5x + 6 = 0 के मूल ज्ञात कीजिए।" },
        spoken: {
          en: "Find the roots of x squared minus five x plus six equals zero.",
          hi: "x का वर्ग घटा पाँच x धन छह बराबर शून्य के मूल ज्ञात कीजिए।",
        },
      },
      {
        id: "q5",
        marks: 2,
        answerType: "text",
        text: { en: "Write two properties of a parallelogram.", hi: "समांतर चतुर्भुज के दो गुण लिखिए।" },
      },
    ],
  },
  english: languagePaper("english", "en", "Class 10 English (demo paper)", [
    [5, "Write a short paragraph about your favourite festival."],
    [3, "Write the opposite of these words: happy, early, strong."],
    [5, "Write a letter to your friend inviting them to your birthday party."],
  ]),
  hindi: languagePaper("hindi", "hi", "कक्षा 10 हिंदी (डेमो प्रश्न पत्र)", [
    [5, "अपने प्रिय त्योहार पर एक छोटा अनुच्छेद लिखिए।"],
    [3, "इन शब्दों के विलोम शब्द लिखिए: दिन, सुख, आना।"],
    [5, "अपने मित्र को अपने जन्मदिन पर बुलाने के लिए एक पत्र लिखिए।"],
  ]),
  marathi: languagePaper("marathi", "mr", "इयत्ता 10 मराठी (नमुना प्रश्नपत्रिका)", [
    [5, "तुमच्या आवडत्या सणावर एक छोटा परिच्छेद लिहा."],
    [3, "पुढील शब्दांचे विरुद्धार्थी शब्द लिहा: दिवस, सुख, येणे."],
    [5, "तुमच्या मित्राला वाढदिवसाचे आमंत्रण देणारे पत्र लिहा."],
  ]),
  kannada: languagePaper("kannada", "kn", "10ನೇ ತರಗತಿ ಕನ್ನಡ (ಮಾದರಿ ಪ್ರಶ್ನೆಪತ್ರಿಕೆ)", [
    [5, "ನಿಮ್ಮ ನೆಚ್ಚಿನ ಹಬ್ಬದ ಬಗ್ಗೆ ಒಂದು ಚಿಕ್ಕ ಪ್ಯಾರಾ ಬರೆಯಿರಿ."],
    [3, "ಈ ಪದಗಳ ವಿರುದ್ಧಾರ್ಥಕ ಪದಗಳನ್ನು ಬರೆಯಿರಿ: ಹಗಲು, ಸುಖ, ಬರುವುದು."],
    [5, "ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬಕ್ಕೆ ನಿಮ್ಮ ಸ್ನೇಹಿತನನ್ನು ಆಹ್ವಾನಿಸಿ ಒಂದು ಪತ್ರ ಬರೆಯಿರಿ."],
  ]),
  tamil: languagePaper("tamil", "ta", "10ஆம் வகுப்பு தமிழ் (மாதிரி வினாத்தாள்)", [
    [5, "உங்களுக்குப் பிடித்த பண்டிகையைப் பற்றி ஒரு சிறு பத்தி எழுதுக."],
    [3, "இந்தச் சொற்களின் எதிர்ச்சொற்களை எழுதுக: பகல், இன்பம், வருதல்."],
    [5, "உங்கள் பிறந்தநாள் விழாவுக்கு உங்கள் நண்பரை அழைத்து ஒரு கடிதம் எழுதுக."],
  ]),
};
