# Apni Kalam: how it works, and the jury's likely questions

Every answer below matches what the code does today (13 December 2026). Where something is not solved, it says so.

---

## 1. The platform in one paragraph

Apni Kalam is a voice exam scribe for students who cannot write by hand: blind and low-vision students, and students with a movement disability. The teacher sets up a room with the real paper. The invigilator prepares each laptop and starts the exam for the whole room. The student only presses Space (or nothing at all, in hands-free mode): the app reads each question aloud, writes down exactly what the student says, reads every line back, and lets them fix any line by voice. At the end the invigilator gets a printed answer script with a verification code that shows if anything was changed. Maths is written as maths. Nothing is ever solved or corrected.

It works for every subject and 9 answer languages (English, Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, Malayalam, Gujarati). The maths engine is one part of it, used for numerical answers.

---

## 2. Architecture

```
 TEACHER PAGE            INVIGILATOR VIEW               STUDENT SEAT (browser, one per laptop)
 creates a room          live seats, help calls,        ┌──────────────────────────────────────────┐
 from the real paper     copy check, Start button,      │ Space key / hands-free                    │
       │                 print scripts                  │   │                                       │
       │                       │  every 3 s             │   ▼                                       │
       ▼                       ▼                        │ Microphone ──► speech engine ─────────┐   │
 ┌──────────────────────────────────────────────┐       │   (server: Whisper, or browser's own)  │   │
 │ NODE SERVER (plain Node, no packages)         │◄─────┤                                       ▼   │
 │  routes + rate limits + room PIN              │       │ Command parser: is it "next", "delete",│  │
 │  /api/transcribe ──► Groq Whisper large-v3    │       │   "read answer"... or an answer?       │  │
 │  /api/speak     ──► Sarvam Bulbul v3          │       │        │ answer                        │  │
 │  event store: every action is an event,       │       │        ▼                               │  │
 │    hash-chained to the one before             │       │ Numerical question? ─► MATHS ENGINE    │  │
 │  copy-by-ear check, room clock                │       │   tokenizer ─► parser ─► tree          │  │
 │  data/store.json (saved within 0.3 s)         │       │   ─► written text + spoken read-back   │  │
 └──────────────────────────────────────────────┘       │   or a clarifying question             │  │
       ▲   events (dictate, edit, delete, nav,          │        │                               │  │
       └── start, call, noise, focus, submit) ──────────┤        ▼                               │  │
                                                        │ Speaker: reads back "Written: ..."     │  │
                                                        │   Sarvam voice, or the laptop's voice  │  │
                                                        └──────────────────────────────────────────┘
```

What runs where:

| Part | Where | File | Job |
|---|---|---|---|
| Seat | browser | `public/js/exam.js` | the whole student flow: keys, modes, what to say next |
| Speech in | browser + server | `public/js/voice.js`, `lib/stt.js` | records audio, sends it to Whisper, or uses Chrome's own recognition |
| Speech out | browser + server | `public/js/voice.js`, `lib/tts.js` | Sarvam natural voice; falls back to the laptop's voice |
| Command parser | browser | `public/js/commands.js` | decides if what was said is a command ("delete last line") or an answer, in Indian languages |
| Maths engine | browser | `public/js/maths.js`, `maths-vocab.js`, `working-line.js` | turns spoken maths into written maths, or asks |
| Printed maths reader | browser | `public/js/speak-maths.js` | reads ∫, x⁶, sin²θ, dy/dx in questions as words |
| Store and chain | server | `lib/store.js`, `lib/chain.js` | every action as a hash-chained event; answers rebuilt from events |
| Copy-by-ear check | server | `lib/echo.js` | flags a phrase heard at one seat that turns up at another |
| Paper upload | server | `lib/paper.js` | turns a pasted paper into questions, marks and given data |

---

## 3. "Which agent does what?"

**There are no AI agents.** This is deliberate. An exam scribe must not invent anything, so no language model decides what goes on the script.

Only two outside AI models are used, and both only convert between sound and text:

1. **Speech to text: Whisper large-v3, run by Groq.** Sound in, words out. If it is unavailable, Chrome's own speech recognition is used instead.
2. **Text to speech: Sarvam AI Bulbul v3.** Natural Indian voices in all 9 languages. If it is unavailable or the hourly budget is used up, the laptop's own voice is used.

Everything else is our own deterministic code: the command parser, the maths engine, the event store, the hash chain, the copy check. Same input, same output, every time, so it can be audited.

---

## 4. Core logic

1. **Write exactly what was said.** Never correct, never complete, never solve. "Two plus two equals five" is written 2 + 2 = 5.
2. **Read every line back.** The student always knows what is on the script.
3. **When a line could mean two things, ask, and write nothing until answered.** "1 over 2 plus 3" could be (1/2) + 3 or 1/(2 + 3). A human scribe guesses. We ask.
4. **Every action is an event in a chain.** Each event's hash includes the previous one, so changing or removing any line afterwards breaks the chain. The last hash becomes the verification code on the printed script.

---

## 5. How the maths engine reads an integral, a derivative and a limit

It is a small compiler: tokenizer, then a recursive-descent parser, then three outputs from one tree (screen text, LaTeX, and the spoken read-back).

**Example: "integral of 4 x to the power 6 minus 2 x cube plus 7 x minus 4 d x"**

1. **Tokenizer** turns words into tokens. `integral` → INTEGRAL. `of` → OF (only in a calculus line). `4` → number. `x` → letter. `to the power` → POWER. `cube` → CUBED. `d x` at the end of an integral → DVAR(x).
2. **Parser** sees INTEGRAL and reads: optional "from A to B" limits, skips "of", then reads the body as an ordinary sum until it reaches DVAR. If there is no "d x", it does not guess where the integral ends: it asks "Where does the integral end? Say d x after it."
3. **Tree:** `∫ [ 4·x⁶ − 2·x³ + 7·x − 4 ] dx`
4. **Outputs:** screen `∫ 4x⁶ − 2x³ + 7x − 4 dx`; read-back "integral of 4 x to the power 6 minus 2 x cubed plus 7 x minus 4, d x".

**Derivative:** "d by d x of x squared" becomes one token D/DX(x), then the expression after "of": `d/dx (x²)`. "d y by d x" becomes the symbol `dy/dx`.

**Limit:** "limit x tends to 0 of sin x by x": LIMIT, the letter, TENDS, the value, then the expression: `lim(x→0) (sin x/x)`.

**Reading a printed question aloud** works the other way (`speak-maths.js`): `∫4x⁶−2x³` is read as "integral of 4 x to the power 6 minus 2 x cubed", `sin²θ` as "sine squared theta", `dy/dx` as "d y by d x".

**Indian phrasing is first class:** "by" and "upon" are fractions, "into" is times, "square" is squared, "ut" is u t, Hindi "बटा", "का वर्ग", "धन या ऋण".

---

## 6. Speech to text and text to speech

**Speech to text (the student speaks):**
- Default: the seat records the student's audio while Space is held (or between two presses), and sends it to our server, which sends it to Whisper large-v3 on Groq. The text comes back to the seat.
- We do not send the question to Whisper as a hint. We tried; on unclear audio Whisper returned the question itself as if the student had said it. Now a transcript that only repeats the question is also dropped.
- Silence and noise that Whisper turns into words ("Thank you.") are dropped using Whisper's own confidence scores.
- Fallback: Chrome's built-in speech recognition (used in hands-free mode, and if the server engine is off).
- Audio is never saved. Only the text the student heard read back is stored.

**Text to speech (the app speaks):**
- Default: Sarvam Bulbul v3, natural Indian voices, through our server (the API key never reaches the browser).
- Cost guard: a cap on characters per hour, and a cache, so repeated phrases ("Written:", the instructions) cost nothing.
- Fallback: the laptop's own voice (on a Mac, the Indian English voice), which works offline.

---

## 7. Hands-free mode

For students who cannot use a keyboard at all.

- **How to turn it on:** when the invigilator prepares the seat, tick "This student cannot use a keyboard. Turn on hands-free mode". It is also in the seat's Settings ("Hands-free").
- **What changes:** the seat listens whenever the app is quiet. When the student stops speaking for about 1.6 seconds, it writes what was said and reads it back. No key is ever needed, including to start.
- **Limit:** hands-free uses Chrome's own speech recognition, not Whisper, and it needs a quiet room.

---

## 8. The jury's questions, with answers

### "Human scribes already exist. Why would a blind student use this?"
Because the scribe is the problem, not the solution:
- **Finding one is left to the student,** and too few come forward. In Tamil Nadu a scribe is paid ₹300 for a school exam (The Statesman).
- **The scribe often knows less than the student.** One Class 10 student wrote through a Class 7 scribe (The Tribune). In maths a scribe who does not know the notation writes the wrong thing.
- **The student cannot check what was written.** With Apni Kalam they hear every line back and can say "read my answer" at any time.
- **People needed:** one scribe per student per paper, versus one invigilator for the whole room, who is there anyway.

A scribe can still be the fallback. We remove the need, not the option.

### "How do you make sure there is no cheating?"
- **The invigilator starts the exam** for the whole room, and every seat ends at the same time. A late seat gets no extra time.
- **Each seat has its own key;** the room code alone cannot log anyone in. With a class list, only listed roll numbers can join.
- **Every word and every edit is a chained event.** The printed script carries a verification code; any later change breaks it.
- **Copy-by-ear check:** if a phrase said at one seat turns up at another seat within 2 minutes, the invigilator sees a flag.
- **Noise flags:** sustained loud sound near a seat while the student is silent is logged for the invigilator.
- **Leaving the exam page** (switching tabs or windows) is logged.
- **Typed lines are marked** as typed on the script.
- **The engine never solves,** so the tool itself gives no help.

Not covered: someone whispering answers right next to the student. That is the invigilator's job, as in any exam hall.

### "How do you handle overlapping voices? Is it 100% fixed?"
**No, not 100%.** What we do:
- The microphone uses the browser's echo cancellation and noise suppression, and the student wears headphones, so the app does not hear itself.
- Whisper writes the dominant voice, which is the student's when the mic is close.
- Nothing is written without being read back, so a stray word from a neighbour is heard and the student can delete it.
- Sustained noise at a seat is flagged to the invigilator; the copy check flags phrases that travel between seats.

What is not solved: picking out one speaker when two people talk into the same mic. The real fix is physical (spacing seats, close-talk headsets) plus a future speaker check. **We have not tested a hall with 20 students speaking at once.**

### "Can blind students really use a computer? What if a student has never used one?"
They do not need to. The student never sees a form, a login box or a menu:
- The invigilator prepares the laptop and opens the seat link.
- The student needs **one key: Space,** the longest key, found by touch. Or **no keys** in hands-free mode.
- Everything else is by voice: "next question", "read my answer", "delete last line", "time left", "call sir", "submit". Saying "help" reads all commands.
- A practice room lets them try the whole exam before the real one.

### "What happens if the server crashes or the internet goes off?"
- **Laptop or browser crash:** every line is saved on the server within 0.3 seconds. Reopen the seat, press Space, and it says "Continue your exam. Your answers are saved." Tested.
- **Server crash:** it writes a new file and swaps it in, so the file is never half-written. Restart it and every seat continues; the chain still verifies. The last 0.3 seconds can be lost; the read-back makes a missing line noticeable.
- **Internet off:** the app itself runs on one laptop and the seats reach it over the school's local network, with no internet. The laptop's own voice works offline. **Speech to text does not:** Whisper and Chrome's recognition both need the internet. The student can still continue with a typed fallback by the invigilator. The fix is to run Whisper on the exam laptop (whisper.cpp). Not done yet.

### "Is it accessible to everyone?"
It covers: blind and low-vision students (everything is spoken), students with a movement disability (hands-free, no keys), screen-reader users (a mode where the app stays quiet so their own screen reader speaks), and 9 Indian languages.

It does not yet cover: students who are deaf-blind, students who cannot speak clearly (speech impairment), and diagrams or graphs that must be drawn.

### "What security risks are there right now?"
1. **The seat link carries the seat key.** Anyone who gets the link can sit at that seat. The invigilator confirms identity before pressing Start.
2. **The data file is not encrypted.** Student names and answers sit in `data/store.json` on the exam laptop.
3. **Whoever owns the laptop could rebuild the whole chain.** The hash proves the log is consistent, not that nobody rewrote all of it. Fix: hand the verification code to the student and examiner at submission, so a rewrite no longer matches.
4. **Audio goes to Groq and text to Sarvam,** outside the school. Needs consent and a data agreement; on-device speech removes it.
5. **Across a school network, the microphone needs HTTPS.** Chrome only allows the mic on localhost or HTTPS, so a multi-laptop room needs a certificate set up.
6. **Room creation has no login.** It is rate-limited per address, and the room PIN is hashed, compared safely, and locked after repeated wrong guesses.

### "Why does the invigilator need to start the exam?"
- **Fairness:** everyone starts together and ends together, like a real exam hall. A seat that joins late does not get extra time.
- **Identity:** the invigilator checks every student is the right person before the clock starts.
- **No early look:** no student hears a question before the official start.
- **Record:** each seat's log says the invigilator started it, at what time.
Practice rooms still start on their own, so a student can practise alone.

### "What are your limitations?"
- Speech to text needs the internet.
- Not yet tested with blind students; accuracy in a noisy hall is unknown.
- Maths engine: no chemistry equations, no diagrams or graphs; letters are small unless "capital" is said; "30 m" right after a number is read as metres; a digit pasted right after a maths letter (x6) is read as a power.
- Marathi, Kannada and Tamil seat messages are machine-translated, not checked by native speakers.
- One JSON file on one laptop: fine for an exam room, not for a national service (next: SQLite built into Node, then Postgres; the hash chain stays the same).
- Boards have not approved it in place of a scribe. That is a policy step, not a code one.

### "Anyone can build this. What is unique?"
Anyone can connect speech to text. What is hard, and what we built:
1. A maths grammar for how Indian students speak, that **asks instead of guessing** and **never solves**.
2. **Copy-by-ear detection** between seats.
3. A **tamper-evident script** with a verification code.
4. Built to **board rules**: the real CBSE paper for visually impaired candidates, compensatory time, an invigilator-started room.

"Dictation is a commodity. An exam scribe a board can trust is not."

### "Why not just use Wispr Flow, Google voice typing or Gemini?"
They write words, not maths; anyone can edit the text afterwards; nothing proves the script was not changed; and an AI assistant may "helpfully" correct or complete an answer, which is not allowed in an exam.

### "Does it work in Hinglish?"
Yes for maths phrasing ("1 by 2", "x into y", "बटा"), commands in Hindi ("aakhri line hatao", "हटाओ"), and Hindi answers. Whisper handles mixed Hindi and English speech, but we have not measured its accuracy on Hinglish.

### "How will you scale to 500 students?"
Each exam centre runs its own laptop, so 500 students across 20 centres is about 25 per laptop, which the current store handles. For one central server: move from the JSON file to SQLite (built into Node, no package), then Postgres. The hash chain, not the database, is what proves the script.

### "What does it cost?"
Free with the browser's own speech engine and the laptop's voice. With Whisper and Sarvam natural voices, about ₹25 per paper (README estimate), against ₹100 to ₹300 for a scribe.
