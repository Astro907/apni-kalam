# Demo video script (3 minutes or less)

Record in real Chrome on your laptop, with the real microphone. The video has to show what the judges will doubt most: that a student who cannot see can get from a blank screen to a submitted, checkable answer script by voice alone.

## Before you record (10 minutes)

1. Start the app: `docker compose up --build`, then open `http://localhost:3000` in Chrome.
2. Open **Set up an exam room**. Keep the demo paper and the English instructions. Paste this class list (put your own name on R101):

   ```
   Roll, Name, Language
   R101, Your Name, English
   R102, Priya Sharma, Hindi
   R103, Aman Verma, English
   ```

3. Create the room. Write down the PIN. Tick **Play a sound when a student calls** on the invigilator view.
4. Open three windows side by side or as separate desktops:
   - **Invigilator**: the room view.
   - **Seat 1**: the "Seat 1" link. This is you, on camera.
   - **Seat 3**: the "Seat 3" link. Allow the microphone, press Space, say "one zero three", "yes", then "start". Leave it on its first question.
5. Optional, for languages: open **Seat 2**, log in as "one zero two" (Priya, Hindi) and answer one line in Hindi. Devanagari on screen says "9 languages" faster than any slide. To show a whole exam in Marathi (instructions, paper and read-back), put "Marathi" as Priya's language in the class list. Kannada and Tamil work the same way. To show a language paper, choose **English paper** under **Which demo paper**: every student is then heard in English, whatever their own language.
6. On Seat 1, allow the microphone and leave it on the **ready screen**. Do not press Space yet.
7. Open the **Teacher** page in a tab with the form filled in, for the 5-second shot of setup.
8. Turn on Do Not Disturb. Hide the bookmarks bar. Set the Chrome zoom to 110% so text reads on a phone.

**Voice.** Judges will hear the app's voice more than anything else, so make it a good one.

- Best: sign up at dashboard.sarvam.ai (new accounts get ₹100 of credit, enough for many practice runs). Run `cp .env.example .env`, paste the key after `TTS_API_KEY=`, and run `docker compose up --build -d`. The footer of the home page should then say "Natural voice: on". The `.env` file is ignored by git, so the key never goes to GitHub.
- Without a key: on Seat 3, once it is in its exam, open **Settings**, choose a voice under **Laptop voice** and press **Play a sample** until you like one. The choice applies to every seat on this laptop. In Chrome, Google UK English Female is usually the clearest English voice.

**Sound.** Cmd+Shift+5 records your microphone, not the laptop's own sound. For this recording only, use the laptop **speakers** at a low to medium volume, so the app's voice reaches the video through the microphone. The app stops talking the moment you press Space, so its voice never gets written into your answers. (OBS can record both the system sound and the microphone, if you prefer.)

## Answers to use

Each seat hears the questions in its own order, so use whichever of these fits the question Seat 1 reads first. Each is long enough for the copy check, which needs 10 repeated words.

| Question | Say this |
|---|---|
| Rainwater harvesting | Rainwater harvesting means collecting rain from rooftops and storing it in tanks so the ground water stays high in summer. |
| Weather and climate | Weather is what the sky does on one day, but climate is the usual pattern of a place over many years. |
| Plastic waste | My town can ban thin plastic bags in the vegetable market and give every shop cloth bags at a low price. |
| Library period | Respected Principal, our class would like one library period every week because reading helps us in every subject. |
| Photosynthesis | Green plants use sunlight, water from the soil and carbon dioxide from the air to make their own food and give out oxygen. |

## The video

Narrate only while the app is quiet. When the app is talking, let it talk: its voice and yours tell the story.

| Time | On screen | You say or do |
|---|---|---|
| 0:00 to 0:15 | Home page, scroll slowly through "The problem" | *"In India, a blind student's exam is written in someone else's hand. The student has to find a scribe, the scribe is often a younger child, and the student can never check what was written in their name."* |
| 0:15 to 0:25 | Teacher page, filled in | *"A teacher sets up the room in two minutes: the paper, the class list and the language of the instructions."* |
| 0:25 to 0:40 | Invigilator view | *"The invigilator opens each seat's link before the student arrives. The student never sees a form or a code. One invigilator watches every seat, and each seat hears the questions in a different order."* Point at the Question order column. |
| 0:40 to 0:45 | Seat 1, full screen | *"From here I keep my eyes closed."* Close your eyes or put on a blindfold. |
| 0:45 to 1:35 | Seat 1 | Press **Space**. The app welcomes you and asks for your roll number. Press Space twice (a rising tone): *"one zero one"*, then press Space once. It reads back your name. Hold Space: *"yes."* As the briefing starts, hold Space: *"start."* It reads the question. Press Space twice and say the matching answer from the table, pausing once in the middle: the seat keeps listening. Press Space once (a falling tone). It says *"Written:"* and reads the line back. Hold Space: *"read my answer."* |
| 1:35 to 1:55 | Seat 3, then the invigilator view | *"Students in one room could copy by ear."* On Seat 3, press Space twice, repeat the exact same sentence, and press Space once. Switch to the invigilator view: under **Copying check** it says seat 3 repeated words that seat 1 had just said. *"Every line is timed. When one seat repeats another, the invigilator sees it."* |
| 1:55 to 2:10 | Seat 1, then the invigilator view | Hold Space: *"call sir."* The app says the invigilator is coming. The invigilator view shows the seat calling, with the chime. Click **Mark attended**. |
| 2:10 to 2:35 | Seat 1 | Hold Space: *"submit."* The app says how many questions are answered and which are not. Hold Space: *"yes."* It reads the verification code, letter by letter. |
| 2:35 to 2:50 | The answer script (Invigilator view, Script column, Open) | *"The printed script carries the same code the student heard. Change one word afterwards, and the code no longer matches."* Point at the code. |
| 2:50 to 3:00 | The GitHub page or the terminal with `docker compose up` | *"No scribe, nine languages, one command, no API key. Apni Kalam: my pen, my words."* |

## If something goes wrong

- **The app does not hear you**: Chrome's speech engine needs internet. Check the connection. After pressing Space twice, wait for the rising tone before you speak.
- **It writes the wrong words**: that is real, and the read-back is the answer to it. Say *"delete"* and say the line again. Keep that take if it happens, because it shows the student is in control.
- **The video runs long**: cut the pauses in iMovie or the YouTube editor. Do not cut the read-back or the verification code.

## Upload

- YouTube, public or unlisted as the submission form asks. Title: *Apni Kalam, a voice exam scribe for blind students (Scaler x Wispr Flow)*.
- Put the video link at the top of the README and in the submission form.
