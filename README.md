# Apni Kalam · अपनी कलम

**A voice exam scribe for blind and motor-impaired students.** The student speaks. The app reads every question aloud, writes down exactly what was said, reads it back after every line, and gives the invigilator an answer script that can be checked for changes.

Built for the Scaler x Wispr Flow hackathon *India Runs on Voice*. Theme: inclusive education.

![A student's exam seat: the question, the answer written so far, and the controls](docs/img/exam.png)

---

## Run it

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Chrome or Edge.

- No API key and no `.env` file are needed. Everything works without one.
- Use headphones. The app speaks a lot, and the microphone should hear the student, not the app.
- Without Docker: Node 20 or newer, then `node server.js`. There is no `npm install`, because there are no packages.

### Try it in two minutes

1. On the home page, pick a practice paper (the mixed Class 10 paper, Science, History, Geography, or an English, Hindi, Marathi, Kannada or Tamil language paper) and click **Try it as a student**. A practice seat opens.
2. Allow the microphone if Chrome asks. Put on headphones. Press **Space**.
3. The app greets you and asks for a roll number. Press Space twice (a rising tone), say "one two three", press Space once.
4. Say "yes". Say a language, for example "English", "Hindi", "Marathi", "Kannada" or "Tamil". Say "yes" again. From here the seat speaks your language. A language paper skips this step: the English paper is answered in English.
5. Listen to the briefing. Say "start".
6. Press Space twice and answer the question out loud, for as long as you like, pausing whenever you want. Press Space once to finish. The app writes it down and reads it back.
7. Try "read my answer", "delete", "delete the last two lines", "next question", "time left", "call sir" and "submit".

To see the teacher side, click **Set up an exam room**. Open the invigilator view and a seat link in two windows side by side.

---

## The problem

**A blind student's exam is written in someone else's hand.** The rules allow a scribe and extra time. In practice the student has to find the scribe, the scribe is often younger and less qualified, and nobody can check that the paper says what the student said.

- **Finding a scribe is left to the student.** In Tamil Nadu a scribe is paid ₹300 for a school exam and ₹100 for a college exam, and too few come forward ([The Statesman](https://www.thestatesman.com/india/dearth-scribes-visually-impaired-students-tn-face-difficulties-writing-exams-1503085842.html)). Colleges set their own rules ([The News Minute](https://www.thenewsminute.com/article/visually-impaired-bengaluru-students-struggle-find-scribes-colleges-play-their-own-rules)).
- **The scribe often knows less than the student.** Qualification rules push students toward younger scribes. One Class 10 student wrote an exam through a Class 7 scribe ([The Tribune](https://www.tribuneindia.com/news/haryana/blind-students-in-fix-over-qualification-rules-for-scribes-381936/amp), [IDR](https://idronline.org/kn-in/ground-up-stories/the-challenge-for-blind-students-to-find-good-scribes/)).
- **The student cannot read the paper back.** A misheard word, a skipped line or a changed answer goes unnoticed, and the marks follow the paper.

India counts **50.3 lakh** people with a seeing disability and **54.4 lakh** with a movement disability ([Census 2011](https://www.mospi.gov.in/sites/default/files/publication_reports/Disabled_persons_in_India_2016.pdf)), and about **21.5 lakh** children with special needs in school ([UDISE+ 2024-25](https://educationforallinindia.com/inclusive-education-in-india-analysing-cwsn-enrolment-trends-from-udise-2024-25-data/)).

---

## "A person still has to be in the room. Why an app?"

Yes, and that person is the **invigilator**, who is in every exam room anyway. Apni Kalam removes the **scribe**, the second person holding the pen for each student. One invigilator can supervise a whole room of students who write for themselves, with a live view of every seat.

| | With a human scribe | With Apni Kalam |
|---|---|---|
| People needed | One qualified scribe per student, for every paper | One invigilator for the room |
| What gets written | What the scribe understood | Exactly what the student said, read back after every line |
| Checking the answer | Only by asking the scribe to read it out | Say "read my answer" at any time |
| Changes after the exam | Hard to detect | Every word and edit is chained into a verification code |
| Languages | Whatever the scribe knows | 9 Indian languages, commands included |
| Cost per paper | ₹100 to ₹300, if someone agrees | Free with the browser's own speech engine and voices. About ₹25 with the optional natural voices and server speech engine |

---

## One exam, start to finish

**A. Before the exam: the teacher (2 minutes).** On **Set up an exam room** the teacher types the paper (or picks a demo paper: a mixed one, Science, History, Geography, or an English, Hindi, Marathi, Kannada or Tamil language paper), pastes the class list (`Roll, Name, Language`, optional) and chooses Hindi or English for the login. After login, a student who answers in English, Hindi, Marathi, Kannada or Tamil hears everything in that language. They get a room code and a PIN.

![Setting up a room](docs/img/teacher.png)

**B. Before the student sits down: the invigilator.** The invigilator opens the seat link for each laptop (`exam.html#room=CODE&seat=3`), allows the microphone once, and leaves the laptop on the ready screen. The student never sees a form, a room code or a login box.

**C. The student, by voice only.**

1. Puts on headphones and presses **Space**, the longest key, found by touch.
2. The app says: *"Welcome to Apni Kalam... Please say your roll number."*
3. Student, holding Space: *"R one zero three."* App: *"Roll number R103, Kavya Raman. Is that you? Say yes or no."* Student: *"Yes."*
4. The answer language comes from the class list (Tamil for Kavya), so the app does not ask. Without a class list it asks, and the student says it.
5. The app explains the exam: questions, marks, time, extra time, how to talk, how to call the invigilator. The clock starts only when the student says **"start"**.
6. For each question: the app reads it, the student holds Space and answers, the app says *"Written: ..."* and reads the line back. "Delete" removes the last line, and "delete the last two lines" removes two. "Next question", "question 3", "repeat question" and "read my answer" move around the paper.
7. *"Call sir"* raises a flag on the invigilator's screen, with a chime, until someone attends.
8. *"Submit."* App: *"You have answered 4 of 5 questions. Not answered yet: question 3. Say yes to submit now, or no to keep writing."* The student says yes and hears their **verification code**, character by character.

**D. After the exam: the answer script.** The invigilator prints every script from one page. Each script shows the answers exactly as spoken, the language, how many lines were spoken, typed or deleted, help calls, noise, time outside the exam page, and the verification code that the student also heard.

![A printed answer script with the integrity record](docs/img/answer-script.png)

**Meanwhile, the invigilator's live view** shows every seat: who is on which question, words written, setup problems (no microphone, no voice for that language, no speech engine), help calls, noise, time spent outside the exam page, and any copying pattern between seats.

![The invigilator's live view of a room](docs/img/invigilator.png)

---

## How a blind student uses it without seeing the screen

- **Nothing to navigate.** The invigilator prepares each seat. The seat link already carries the room and the seat number.
- **One key, used the way Wispr Flow uses its key.** Press Space twice and speak for as long as you like, pausing to think: the seat keeps listening. Press it once to finish, and the line is written down and read back. Or hold Space while you speak and let go. One press while the app is talking stops it. A soft rising tone means the seat is listening, a falling one that it has stopped.
- **Hands-free mode** for students who cannot press a key: the app listens whenever it is quiet and stops after a pause. No key at all after the invigilator starts the seat.
- **Login by voice.** Roll number spoken and confirmed, name read back from the class list.
- **Everything is spoken**: the question, every written line, the time left, which questions are unanswered, the verification code.
- **A clear voice.** With a voice key on the server, every seat reads in a natural Indian voice in all 9 languages. Without one, the app picks the best voice the laptop has, never the first one it finds, and a woman's voice when there is a choice. Marathi is read with the Hindi voice when the laptop has no Marathi voice, and so are Kannada, Tamil, Telugu, Malayalam, Bengali and Gujarati: their scripts line up letter for letter with Devanagari, so the app spells the same words in Devanagari and the Hindi voice says them, with a Hindi accent. If no voice on the laptop can read the language, the seat says how many words it wrote after each line, so the student is never met with silence. The invigilator can try other voices with "Play a sample".
- **The whole exam in English, Hindi, Marathi, Kannada or Tamil** (instructions, prompts, buttons and paper), and answers in any of 9 languages: English, Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, Malayalam and Gujarati. The demo paper is written in all 9, and each student hears it in their own language when the laptop can read that language aloud; otherwise in the instruction language, and the invigilator is told.
- **Own screen reader?** One setting hands the text to NVDA or JAWS instead of the app's voice.
- **If the laptop or the page restarts**, the seat opens on *"Continue your exam"*. The answers are on the server, not in the laptop.

---

## Built for a room full of students

Many students speaking at once creates new ways to cheat. Each one has a guardrail:

| Risk | What Apni Kalam does |
|---|---|
| Hearing the next seat's answer | Headphones and push-to-talk. Each seat hears the questions in a **different order**, so "question 3" at the next seat is a different question. |
| Copying by ear anyway | **Copy-by-ear check**: every spoken line is timed. A 4-word phrase said at one seat and repeated at another within 2 minutes is counted, and a pair of seats is flagged at 10 words. Phrases from the question paper are ignored. Flags are for review, not proof. |
| Changing answers after the exam | Every event is **SHA-256 hash-chained** to the one before. Change one word and the 12-character verification code on the script, which the student heard at the end, no longer matches. |
| A fast laptop clock | The **server keeps time**. Extra time of 20 minutes per hour (rounded up to 5 minutes) is added automatically, and the server ends the exam. |
| Someone whispering answers | Loud sound near the seat while the student is not speaking is logged as a **noise event** on the invigilator's screen. |
| Opening another tab or app | Leaving the exam page is logged and shown. In kiosk mode (below) the browser shows only the exam page. |
| Two devices on one seat or roll number | A seat and a roll number can be held by one device only. Rejoining cuts off the old device. |
| Guessing the room PIN | The PIN is stored hashed, and 8 wrong tries lock the room for a minute. |
| An AI "improving" the answer | Nothing rewrites, corrects, summarises or completes an answer. The only formatting is spoken punctuation ("full stop", "पूर्ण विराम") and a capital letter at the start of an English sentence. |

---

## Voice commands

A command has to be the whole sentence. "The next step is evaporation" is written down as an answer, not treated as "next".

| Say (English) | Say (Hindi) | Say (Marathi) | Key | What happens |
|---|---|---|---|---|
| next question | अगला प्रश्न | पुढचा प्रश्न | → | Goes to the next question and reads it |
| previous question | पिछला प्रश्न | मागचा प्रश्न | ← | Goes back one question |
| question 3 | प्रश्न 3 | प्रश्न क्रमांक 3 | 3 | Jumps to question 3 |
| repeat question | प्रश्न दोहराओ | प्रश्न पुन्हा वाचा | Q | Reads the question again |
| read my answer | मेरा उत्तर पढ़ो | माझे उत्तर वाचा | R | Reads everything written for this question |
| read last line | आखिरी लाइन पढ़ो | शेवटची ओळ वाचा | L | Reads the last line |
| delete | हटाओ | खोडा | Backspace | Removes the last line and says what was removed |
| delete the last two lines | आखिरी दो लाइन हटाओ | शेवटच्या दोन ओळी खोडा | | Removes that many lines (any number up to 20) |
| new paragraph | नया पैराग्राफ | नवीन परिच्छेद | N | Starts a new paragraph |
| time left | कितना समय बचा है | किती वेळ उरला आहे | T | Says the time left |
| slower, faster | धीरे बोलो, तेज़ बोलो | हळू बोला, भरभर बोला | -, + | Changes the voice speed |
| help | मदद | मदत | H | Lists the commands |
| call sir, call madam | सर को बुलाओ | सरांना बोलवा | I | Flags the seat on the invigilator's screen |
| screen off, screen on | स्क्रीन बंद करो | स्क्रीन बंद करा | C | Blanks the screen while writing continues |
| submit | जमा करो | जमा करा | S | Lists unanswered questions, then asks yes or no |
| stop | रुको | थांबा | Esc | Stops reading |

Every command also works in the other 6 languages, for example அடுத்த கேள்வி (Tamil), পরের প্রশ্ন (Bengali), తదుపరి ప్రశ్న (Telugu), ಮುಂದಿನ ಪ್ರಶ್ನೆ (Kannada), അടുത്ത ചോദ്യം (Malayalam) and આગળનો પ્રશ્ન (Gujarati). The words on the seat's own buttons count too ("उत्तर सुनें", "जमा करें"), as do polite forms ("जमा कीजिए") and English said through an Indian speech engine: நெக்ஸ்ட் is "next" and रीड माय आंसर is "read my answer". Speech engines spell the same word in more than one way, with or without the nasal mark and with a long or a short vowel (उत्तर सुनें, उत्तर सुने), or with श for स (शुरू, सुरू), and every spelling counts. Before the exam, anything that says start starts it ("चलिए शुरू करते हैं"), unless it also says no. A command has to be the whole utterance, so an answer that contains these words is written down, not obeyed.

Full stop, comma and question mark can be said in English or in each language's own words, for example पूर्णविराम, स्वल्पविराम and प्रश्नचिन्ह in Marathi.

**Seat settings** (in the Settings box on the seat): read back each line, hands-free, I use my own screen reader, the laptop voice, and voice speed.

---

## Running it in a real exam centre

**Server.** One laptop or a small cloud machine runs `docker compose up -d`. Data is saved in the `kalam-data` volume, so a restart loses nothing.

**Seats.** Any laptop with Chrome or Edge, a microphone and headphones. Nothing is installed on the seat.

**The microphone needs a secure page.** Browsers give a page the microphone only on `https://` or on `localhost`. A seat opening `http://192.168.1.10:3000` will be refused. Two ways around it:

1. Serve the app over HTTPS, for example behind Caddy or nginx with a certificate, or on a cloud host with TLS.
2. On a closed exam network, start Chrome on each seat in kiosk mode and mark the server as trusted:

```bash
google-chrome --kiosk --user-data-dir=/tmp/apni-kalam-seat --unsafely-treat-insecure-origin-as-secure=http://192.168.1.10:3000 "http://192.168.1.10:3000/exam.html#room=AB12CD&seat=3"
```

On Windows the program is `"C:\Program Files\Google\Chrome\Application\chrome.exe"` with the same flags. Kiosk mode also keeps the seat on the exam page: no tabs and no address bar.

**Voices.** The simplest way to a good voice on every seat is the natural voice: set `TTS_API_KEY` on the server (see below) and every language is covered. Without it, questions are read by the laptop's own voices, and the app ranks them: Edge's "Natural" voices first, then downloaded Premium and Enhanced voices, then Chrome's Google voices, then the basic voices. Among voices of the same quality, a woman's voice comes first. Joke voices are never used. A language with no voice of its own borrows one that reads the same script: Marathi is read with the Hindi voice. The invigilator can pick another voice under Settings > Laptop voice and press **Play a sample**; the choice is remembered on that laptop. To add voices:

- Windows: Settings > Time & language > Speech > Manage voices > Add voices. Edge also has natural voices for Indian languages built in.
- macOS: System Settings > Accessibility > Spoken Content > System voice > Manage Voices. Choose the Enhanced or Premium versions.

If a seat has no voice for the student's language, the invigilator's view says so (for example "No Tamil voice") before the exam starts, and after each line the seat says how many words it wrote instead of reading the line. The screen still shows the paper and the buttons in the student's language; only the voice reads each question from the English (or Hindi) version of the paper.

---

## Speech engines, voices and keys

Both keys are optional. Without them the app is complete and free.

| What | Without a key | With a key | Cost with the key |
|---|---|---|---|
| Listening (speech to text) | The browser's engine (Web Speech API in Chrome or Edge) | `STT_API_KEY`: Whisper through any OpenAI-compatible API, Groq by default | Groq whisper-large-v3 lists $0.111 per hour of audio, at least 10 seconds per request: about ₹5 for an exam with half an hour of speech |
| Speaking (text to speech) | The best voice the laptop has | `TTS_API_KEY`: natural Indian voices from Sarvam AI's Bulbul, in all 9 languages | ₹3 per 1,000 characters: about ₹20 per student for a full exam, most of it reading the student's answers back. Repeated sentences are cached and free. New Sarvam accounts get ₹100 of credit |

**Without the keys**, `/api/health` reports `"stt": false` and `"tts": false`, and the footer of the home page says *"Server speech engine: off, because STT_API_KEY is not set"* and *"Natural voice: off, because TTS_API_KEY is not set"*. `POST /api/transcribe` and `POST /api/speak` answer 503 with the same messages. Everything else works the same. The placeholder `your-key-here` in `.env.example` counts as no key.

**To turn them on:**

```bash
cp .env.example .env
```

Put your keys in `.env`, then run `docker compose up --build` again.

- The student's answer language is sent to Whisper, so a Tamil answer is written in Tamil. Hands-free mode always uses the browser engine, because it needs to hear pauses as they happen.
- Natural voices are fetched sentence by sentence and played in order. If the voice service is slow, down or out of credit, the seat switches to the laptop's voice in the middle of the sentence list and tries the service again a minute later: the exam never waits on it. `TTS_MAX_CHARS_PER_HOUR` (60,000 by default) caps what the server can spend in an hour. `TTS_SPEAKER` picks the voice (for example `ritu`, `priya` or `rahul` for `bulbul:v3`).
- Privacy: with the natural voice on, the text that is read aloud (questions and the student's answers) goes to Sarvam. With the browser engine, the student's audio goes to the browser maker. For a fully local setup, use a self-hosted Whisper for listening and the laptop's voices for speaking.

---

## How it is built

- Plain Node 20 or newer. No npm packages, no database, no build step. About 5,500 lines of JavaScript, plus HTML and CSS.
- A strict Content Security Policy: no inline scripts or styles, no third-party requests, no fonts or trackers from elsewhere.
- Answers and logs are stored in one JSON file on the server (`DATA_FILE`, `/app/data/store.json` in Docker).

| File | What it does |
|---|---|
| `server.js` | HTTP server: API routes, static files, security headers |
| `lib/store.js` | Rooms, seats, the event log, the clock, PIN checks, views for each page |
| `lib/chain.js` | The hash chain and the verification code |
| `lib/echo.js` | The copy-by-ear check |
| `lib/paper.js` | The mixed demo paper, and reading the teacher's paper and class list |
| `lib/demo-papers.js` | Science, History and Geography papers in five languages, and the English, Hindi, Marathi, Kannada and Tamil language papers |
| `lib/stt.js` | The optional server speech engine |
| `lib/tts.js` | The optional natural voice (Sarvam Bulbul), with a cache and an hourly cost guard |
| `public/js/exam.js` | The seat: voice login, briefing, reading, listening, commands, submit |
| `public/js/voice.js` | Speaker (natural voice, or the best laptop voice with fallback), browser and server speech engines, noise monitor |
| `public/js/commands.js` | What the student said: a command in 9 languages, or answer text |
| `public/js/languages.js` | The 9 languages, their names in English, Hindi and their own script |
| `public/js/invigilator.js` | The live room view, help calls, chime |
| `public/js/teacher.js` | Room setup form |
| `public/js/script.js` | Printable answer scripts |

### API

| Route | Who | What |
|---|---|---|
| `GET /api/health` | Anyone | Server status and whether the server speech engine is on |
| `POST /api/rooms` | Teacher | Create a room. Returns the code and the PIN |
| `POST /api/practice` | Anyone | Create a practice room with a demo paper (`{"paper": "science"}`, `"english"` and so on; the mixed paper by default) |
| `GET /api/rooms/:code` | Invigilator (PIN) | Live view of every seat |
| `GET /api/rooms/:code/scripts` | Invigilator (PIN) | All answer scripts |
| `GET /api/rooms/:code/seats/:n/script` | Invigilator (PIN) | One answer script |
| `POST /api/rooms/:code/seats/:n/ack` | Invigilator (PIN) | Mark a help call as attended |
| `GET /api/rooms/:code/info` | Seat | Room title, languages, time (no answers) |
| `POST /api/rooms/:code/lookup` | Seat | Find a roll number on the class list during voice login |
| `POST /api/join` | Seat | Take a seat. Returns a session token |
| `GET /api/me` | Student (token) | The student's exam state |
| `POST /api/event` | Student (token) | Start, dictate, delete, move, call, submit and so on. Every event is chained |
| `GET /api/me/script` | Student (token) | The student's own script |
| `POST /api/transcribe` | Student (token) | Audio to text through the server engine (503 without a key) |
| `POST /api/speak` | Seat (token, or a room code before login) | A short text as natural-voice audio (503 without a key) |

### Tests

```bash
node --test
```

72 tests cover the hash chain (an edited, removed or reordered event is caught), the copy-by-ear check, every command in all 9 languages (with the seat's button labels, each speech engine's spellings, spoken punctuation, and every command the help lists), every seat message in English, Hindi, Marathi, Kannada and Tamil, deleting several lines by voice in five languages, leaving out ums and stammered repeats in English (and never in Indian languages), the paper in each student's own language, subject papers answered in the student's language and language papers answered in their own, reading papers and class lists, voice login, the server clock, the PIN lockout, seats that cannot be taken twice, editing the stored log after the exam, choosing the best laptop voice (a woman's voice first, Marathi read with the Hindi voice), and the natural voice (its requests, cache, cost guard and failures, against a stand-in service, so no key is needed).

---

## Limits

- **Not yet used by blind students in a real exam.** It has been tested with scripted speech and by hand. A supervised pilot is the first step of the launch plan.
- **The browser engine needs internet**, and the audio goes to the browser maker's speech service (Google, for Chrome). For a centre without internet, or where audio must stay on site, point `STT_BASE_URL` at a Whisper server you run yourself.
- **Without a voice key, voices depend on the laptop.** Good Hindi and English voices are common, and Marathi can use the Hindi voice. On the Mac this was built on, Chrome had no Telugu, Kannada, Malayalam, Bengali or Gujarati voice: those seats hear a word count after each line, not the line itself, until a voice is installed or the natural voice is on. The invigilator is warned before the exam. The natural voice has been tested against a stand-in service, not yet with a live Sarvam key.
- **The Kannada and Tamil seat text, and the command words and demo papers outside English and Hindi, have not yet been checked by students who speak those languages.** The buttons and keyboard keys work the same in every language.
- **Seat instructions are in English, Hindi, Marathi, Kannada and Tamil.** A student answering in Telugu, Malayalam, Bengali or Gujarati hears the instructions in English or Hindi, and the paper and their answers in their own language. A Kannada seat sounds best with a Kannada voice on the laptop (on a Mac: System Settings, Accessibility, Spoken Content, System voice, Manage Voices, Kannada). Without one, the Hindi voice reads the Kannada words, spelt in Devanagari, with a Hindi accent.
- **The Space timings** (a hold is 350 ms or longer, a second press comes within 400 ms) were checked with simulated key presses, not yet with blind students.
- **Speech recognition makes mistakes**, more with accents, noise and technical words. Reading back every line is how the student catches them, and "delete" fixes them. Nothing is corrected automatically, except that in spoken English the seat leaves out "um" and words stammered twice ("please please"), as a careful scribe would. Indian languages repeat words on purpose (धीरे धीरे), so there every word stays.
- **Text answers only.** No maths notation, diagrams or maps yet.
- **The app does not check the student's voice.** The invigilator checks identity, as in any exam.
- **One JSON file on one server.** Fine for an exam centre. A board-wide rollout needs a database and backups.

## Roadmap

1. A supervised pilot with a blind school and a college disability cell, run by their own invigilators.
2. Login by scanning the admit card's QR code with the laptop camera, so no speaking is needed to start.
3. Natural voices that run on the exam server itself (open-source Indian text-to-speech), so no text leaves the centre.
4. An offline centre kit: a self-hosted Whisper on the exam server.
5. Spoken maths written as notation.
6. More languages: Odia, Punjabi, Assamese and Urdu.

## Sources

- Census 2011, disability tables: [Disabled Persons in India, MoSPI 2016](https://www.mospi.gov.in/sites/default/files/publication_reports/Disabled_persons_in_India_2016.pdf)
- Children with special needs in school: [UDISE+ 2024-25 analysis](https://educationforallinindia.com/inclusive-education-in-india-analysing-cwsn-enrolment-trends-from-udise-2024-25-data/)
- Scribe shortage and pay in Tamil Nadu: [The Statesman](https://www.thestatesman.com/india/dearth-scribes-visually-impaired-students-tn-face-difficulties-writing-exams-1503085842.html)
- Colleges' own rules in Bengaluru: [The News Minute](https://www.thenewsminute.com/article/visually-impaired-bengaluru-students-struggle-find-scribes-colleges-play-their-own-rules)
- Qualification rules for scribes: [The Tribune](https://www.tribuneindia.com/news/haryana/blind-students-in-fix-over-qualification-rules-for-scribes-381936/amp), [IDR](https://idronline.org/kn-in/ground-up-stories/the-challenge-for-blind-students-to-find-good-scribes/)
- Scribe and extra time guidelines under the RPwD Act 2016: [guidelines PDF](https://app4.iitd.ac.in/jam2025/pdfs/Scribe_RPwD_Act_2016-Guidelines.pdf)
- Assistive technology in exams, DEPwD memo of August 2025: [memo PDF](https://tgtet.aptonline.in/Documents/PWD-F.No.p-13013-75-2023-Policy-DD-III_01082025.pdf)

## Licence

MIT. See [LICENSE](LICENSE).
