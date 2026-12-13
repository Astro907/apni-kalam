// The student's exam seat, built to be used without seeing it.
// The invigilator prepares the seat once (room code, seat number and seat key). After that the student
// needs one key, Space, and their voice: they log in by saying their roll number, hear each
// question, speak their answers and hear them read back. A student who cannot use a keyboard
// gets hands-free mode. Everything on screen is for low-vision students and the invigilator.
import { api, h, clock, spokenDuration, fill, loadSettings, saveSettings } from "./api.js";
import { parse, formatDictation, endsSentence, mentionsStart, cleanSpeech } from "./commands.js";
import { readSpelling, spellOut } from "./spelling.js";
import { readWorkingLine, readWorkingLines, speakWorking } from "./working-line.js";
import { speakMathsText, showMathsText } from "./speak-maths.js";
import { LANGUAGES, languageName, findLanguage } from "./languages.js";
import { Speaker, BrowserEngine, ServerEngine, NoiseMonitor } from "./voice.js";
import { TEXT, LABELS } from "./seat-text.js";

const $ = (id) => document.getElementById(id);
const SETTINGS_KEY = "apni-kalam-settings";
const settings = loadSettings(SETTINGS_KEY, {
  rate: 1,
  readBack: true,
  handsFree: false,
  screenReader: false,
  curtain: false,
  naturalVoice: true,
  voices: {},
});

const FATAL_ENGINE_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"];
const SECTIONS = ["fatal", "setup", "ready", "talk", "gate", "exam", "done"];

const hash = new URLSearchParams(location.hash.slice(1));
let token = hash.get("t");
let roomCode = (hash.get("room") || "").trim().toUpperCase();
let seatNo = Number(hash.get("seat")) || null;
// The seat's own key, from the link the invigilator opened. Without it this seat cannot log anyone in.
let seatKey = (hash.get("key") || "").trim().toUpperCase();
// One-key seats: when the invigilator's link already names the student (roll=, and lang= for the
// answer language), the student only presses Space. The seat logs them in, says their seat and
// roll number with the instructions, and the next press of Space starts the exam.
const presetRoll = (hash.get("roll") || "").trim();
const presetLang = (hash.get("lang") || "").trim() || null;
let oneKey = false;

let mode = "none"; // setup, ready, login, gate, intro, exam, done
let uiLang = "en";
let T = TEXT.en;
// What is shown can differ from what is spoken. On a computer with no Kannada voice, the screen
// stays in Kannada (ST, screenLang) while the voice speaks English (T, uiLang).
let screenLang = "en";
let ST = TEXT.en;
let info = null; // the room, before login
let view = null; // the student's exam, after login
let speaker = null;
let engine = null;
let browserEngine = null;
let serverPossible = false;
let health = {}; // what the exam server offers: a speech engine, natural voices
let engineBroken = false;
let noise = null;
let stream = null;
let audioReady = false;
let index = 0;
let clockOffset = 0;
let pendingSubmit = false;
let pendingTimer = null;
let listening = false;
let listenStartedAt = 0;
let busy = false;
let loginStep = "roll";
let candidate = null;
let interimText = "";
let lastHeardAt = 0;
let silenceTimer = null;
// The last line of working, as it was said, so a piece said after letting go of Space
// ("... equals 2 pi", then "r squared by 360") can be joined back onto it.
let lastSpoken = null;
// A piece that starts with one of these carries on the line before it.
const CARRY_ON = /^(by|upon|over|into|times|plus|minus|equals|is equal to|divided by|multiplied by|square|squared|cube|cubed|to the power|and|बटा|गुणा|धन|ऋण|बराबर)\b/i;
let flow = false; // listening until Space is pressed again
// After "replace line 2", "insert after line 2" or "spell", the next thing said is for that:
// { type: "edit" | "insert", line } or { type: "spell" }. Any other command ends the wait.
let awaiting = null;
let heldNotice = null; // a time warning that came while the student was talking
let sayId = 0;
const warned = new Set();

// ---- helpers ----

const currentQ = () => view.questions[index];
const itemsOf = (q) => (view.answers && view.answers[q.id]) || [];
const running = () => Boolean(view && view.startedAt && !view.submittedAt);
const remainingMs = () => (view && view.endsAt ? Date.parse(view.endsAt) - (Date.now() + clockOffset) : 0);
const countWords = (text) => String(text).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const wordsLabel = (n, t = T) => (n === 1 ? t.oneWord : fill(t.words, { n }));
// An answer is read in its own language. If this computer has no voice that can read that
// language, the student hears how many words were written, never silence.
const answerPiece = (text) => {
  const lang = view ? view.lang : uiLang;
  return speaker && !speaker.hasVoice(lang) ? wordsLabel(countWords(text)) : { text, lang };
};
// A line of a numerical answer is read the way it was dictated ("x squared minus 5 x"), not as symbols.
const linePiece = (q, text) => answerPiece(q && q.answerType === "numerical" ? speakWorking(text, view.lang) : text);
// "R103" is read as "R 1 0 3", the way a person would check it.
const spell = (value) => String(value).replace(/[^A-Za-z0-9]/g, "").split("").join(" ");
const spellCode = (code) => String(code).split("-").map(spell).join(", ");

function lastText(items) {
  for (let i = items.length - 1; i >= 0; i--) if (items[i].kind === "text") return items[i].text;
  return "";
}

// A numerical answer is working: every spoken step stays on its own line, so the student hears
// it step by step and the invigilator reads it the same way. Other answers flow as paragraphs.
function paragraphs(items, steps = false) {
  const out = [];
  let current = [];
  for (const item of items) {
    if (steps && item.kind === "text") {
      if (current.length) out.push(current);
      out.push([item.text]);
      current = [];
    } else if (item.kind === "para") {
      if (current.length) out.push(current);
      current = [];
    } else current.push(item.text);
  }
  if (current.length) out.push(current);
  return out.map((parts) => parts.join(" ").replace(/\s+([.,?!।])/g, "$1"));
}

function answeredCount() {
  return view.questions.filter((q) => itemsOf(q).some((i) => i.kind === "text")).length;
}

function setView(next) {
  view = next;
  clockOffset = Date.parse(view.serverNow) - Date.now();
}

function show(section) {
  for (const id of SECTIONS) $(id).hidden = id !== section;
  $("dock").hidden = !(section === "talk" || section === "exam");
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.hidden = true), 5000);
}

function fatal(message) {
  mode = "fatal";
  $("fatal-text").textContent = message;
  show("fatal");
}

function useLanguage(lang, screen = lang) {
  uiLang = TEXT[lang] ? lang : "en";
  T = TEXT[uiLang];
  screenLang = TEXT[screen] ? screen : uiLang;
  ST = TEXT[screenLang];
  document.documentElement.lang = uiLang;
  if (speaker) speaker.lang = uiLang;
  applyLabels();
  fillVoices();
}

function createSpeaker() {
  if (speaker) return;
  speaker = new Speaker({
    lang: uiLang,
    rate: settings.rate,
    screenReader: settings.screenReader,
    live: $("live"),
    caption: $("caption"),
    // The natural voice is only for seats: before login the room code proves it, after it the token.
    natural: health.tts ? () => ({ token, room: roomCode }) : null,
    choice: settings.voices,
  });
  speaker.useNatural = Boolean(health.tts) && settings.naturalVoice;
  speaker.ready().then(fillVoices);
  if ("speechSynthesis" in window) speechSynthesis.addEventListener?.("voiceschanged", fillVoices);
}

// Settings: the laptop voice for the app's language, best first, and the natural voice switch.
function fillVoices() {
  $("natural-row").hidden = !health.tts;
  $("set-natural").checked = settings.naturalVoice;
  if (!speaker) return;
  const list = speaker.voicesFor(uiLang);
  const chosen = settings.voices[uiLang] || "";
  $("set-voice").replaceChildren(
    h("option", { value: "" }, LABELS[screenLang].voiceAuto + (list[0] ? ": " + list[0].name : "")),
    ...list.map((v) => h("option", { value: v.voiceURI }, v.name + " (" + v.lang + ")"))
  );
  $("set-voice").value = list.some((v) => v.voiceURI === chosen) ? chosen : "";
}

function playSample(local = false) {
  createSpeaker();
  speaker.speak(T.sample, { local });
}

// Speaks, and shows on screen what is being read ("the screen follows the voice").
function say(parts, target = null) {
  if (!speaker) return Promise.resolve();
  if (heldNotice) {
    parts = [...[].concat(parts), heldNotice];
    heldNotice = null;
  }
  const id = ++sayId;
  document.querySelectorAll(".reading").forEach((el) => el.classList.remove("reading"));
  if (target) target.classList.add("reading");
  return speaker.speak(parts).then(() => {
    if (id !== sayId) return;
    if (target) target.classList.remove("reading");
    autoListen();
  });
}

async function send(event) {
  try {
    setView(await api("/api/event", { method: "POST", token, body: event }));
    render();
    return true;
  } catch (err) {
    const quiet = ["noise", "focus", "nav", "check"].includes(event.type);
    if (err.status === 409 || err.status === 401) {
      try {
        setView(await api("/api/me", { token }));
      } catch {
        /* keep the old view */
      }
      if (view && view.submittedAt) {
        showSubmitted(true);
        return false;
      }
    }
    if (!quiet) {
      say(err.message);
      toast(err.message);
    }
    return false;
  }
}

// ---- screens ----

// Buttons show the student's language; their spoken names (aria-label) use the voice's language.
function applyLabels() {
  const shown = LABELS[screenLang];
  const spoken = LABELS[uiLang];
  document.querySelectorAll("[data-label]").forEach((el) => {
    const text = shown[el.dataset.label];
    if (text) el.textContent = text;
  });
  document.querySelectorAll("[data-cmd]").forEach((el) => {
    const text = spoken[el.dataset.cmd];
    if (text) el.setAttribute("aria-label", text);
  });
  $("btn-speak").setAttribute("aria-label", spoken.speak);
}

function renderHeader() {
  if (view) {
    $("paper-title").textContent = view.title;
    $("seat-info").textContent =
      ST.seat + " " + view.seat + " · " + ST.roll + " " + view.roll + (view.name ? " · " + view.name : "");
  } else if (info) {
    $("paper-title").textContent = info.title;
    $("seat-info").textContent = (info.practice ? "Practice room " : "Room ") + info.code + " · Seat " + seatNo;
  }
}

function summaryList() {
  const rows = [
    [ST.sumPaper, view.title],
    [ST.sumQuestions, String(view.count)],
    [ST.sumTime, fill(ST.sumTimeValue, { minutes: view.durationMinutes, extra: view.extraMinutes })],
    [ST.sumLang, languageName(view.lang, screenLang)],
  ];
  return h("dl", { class: "summary" }, rows.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
}

function setTalk(step) {
  const heads = {
    roll: [ST.stepLogin, ST.titleRoll],
    confirm: [ST.stepLogin, ST.titleConfirm],
    lang: [ST.stepLang, ST.titleLang],
    langConfirm: [ST.stepLang, ST.titleLang],
    joining: [ST.stepLang, ST.titleJoining],
    intro: [ST.stepIntro, ST.titleIntro],
  };
  const [eyebrow, title] = heads[step];
  $("talk-step").textContent = eyebrow;
  $("talk-title").textContent = step === "confirm" && candidate && !candidate.name ? ST.titleConfirmNoName : title;
  const detail = $("talk-detail");
  if (step === "confirm" && candidate) {
    detail.replaceChildren(
      h("div", { class: "id-card" }, h("div", { class: "id-roll" }, candidate.roll), candidate.name ? h("div", { class: "id-name" }, candidate.name) : null)
    );
  } else if (step === "lang" || step === "langConfirm") {
    detail.replaceChildren(
      h(
        "ul",
        { class: "lang-chips" },
        LANGUAGES.map((l) =>
          h(
            "li",
            { class: candidate && candidate.lang === l.code ? "on" : null },
            h(
              "button",
              { type: "button", lang: l.code, onclick: () => pickLanguage(l.code) },
              l.native,
              l.native !== l.name ? h("span", {}, l.name) : null
            )
          )
        )
      )
    );
  } else if (step === "intro" && view) {
    detail.replaceChildren(summaryList());
  } else {
    detail.replaceChildren();
  }
  $("talk-yesno").hidden = !(step === "confirm" || step === "langConfirm");
  $("talk-start").hidden = step !== "intro";
  $("typed-login-wrap").hidden = !(step === "roll" || step === "confirm" || step === "lang");
}

function render() {
  if (mode !== "exam" || !view || !view.questions.length) return;
  renderHeader();
  const q = currentQ();
  $("q-number").textContent = fill(ST.questionOf, { n: q.number, total: view.questions.length });
  $("q-marks").textContent = q.marks ? fill(ST.marks, { m: q.marks }) : "";
  $("q-marks").hidden = !q.marks;
  $("q-text").textContent = showMathsText(q.text);
  $("q-text").lang = view.paperLang;
  // Given data on screen too, for low-vision students and the invigilator.
  $("q-given").replaceChildren(...(q.given || []).map((g) => h("li", { lang: view.paperLang }, showMathsText(g.text))));
  $("q-given").hidden = !q.given?.length;

  $("q-nav").replaceChildren(
    ...view.questions.map((x, i) => {
      const done = itemsOf(x).some((it) => it.kind === "text");
      return h(
        "button",
        {
          type: "button",
          class: "pill" + (i === index ? " current" : "") + (done ? " done" : ""),
          "aria-current": i === index ? "true" : null,
          "aria-label": fill(T.questionOf, { n: x.number, total: view.questions.length }),
          onclick: () => goTo(i),
        },
        String(x.number)
      );
    })
  );

  const paras = paragraphs(itemsOf(q), q.answerType === "numerical");
  const box = $("answer");
  box.lang = view.lang;
  box.classList.toggle("steps", q.answerType === "numerical");
  box.replaceChildren(
    ...(paras.length
      ? paras.map((p, i) => h("p", { class: i === paras.length - 1 ? "latest" : null }, p))
      : [h("p", { class: "placeholder" }, ST.nothingWritten)])
  );
  box.scrollTop = box.scrollHeight;
  $("words").textContent = wordsLabel(countWords(paras.join(" ")), ST);
  $("pending").textContent = ST.pending;
  $("pending").hidden = !pendingSubmit;
}

const latestParagraph = () => $("answer").querySelector("p.latest");

// listening: just started; hold: Space is held down; flow: Space was pressed twice.
function setStatus(state) {
  const free = settings.handsFree;
  const text = {
    ready: free ? ST.readyFree : ST.ready,
    listening: free ? ST.listeningFree : ST.listening,
    hold: ST.listeningHold,
    flow: ST.listeningFlow,
    processing: ST.processing,
  }[state];
  const dot = state === "hold" || state === "flow" ? "listening" : state;
  $("status").textContent = text;
  $("status-dot").className = "dot " + dot;
  $("btn-speak").classList.toggle("active", dot === "listening");
}

function setCurtain(on) {
  settings.curtain = on;
  saveSettings(SETTINGS_KEY, settings);
  $("curtain").hidden = !on;
}

// ---- 1. The invigilator prepares the seat ----

function showSetup() {
  mode = "setup";
  if (roomCode) $("setup-room").value = roomCode;
  if (seatNo) $("setup-seat").value = seatNo;
  if (seatKey) $("setup-key").value = seatKey;
  $("setup-handsfree").checked = settings.handsFree;
  show("setup");
  (roomCode ? $("setup-seat") : $("setup-room")).focus();
}

async function prepareSeat(e) {
  e.preventDefault();
  const error = $("setup-error");
  error.textContent = "";
  const room = $("setup-room").value.trim().toUpperCase();
  const seat = Number($("setup-seat").value);
  const key = $("setup-key").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(room)) return (error.textContent = "The room code has 6 letters and numbers.");
  if (!Number.isInteger(seat) || seat < 1 || seat > 500) return (error.textContent = "The seat must be a number from 1 to 500.");
  if (!/^[A-Z0-9]{8}$/.test(key)) return (error.textContent = "The seat key has 8 letters and numbers. It is on the invigilator's screen, next to the seat number.");
  try {
    info = await api("/api/rooms/" + room + "/info");
  } catch (err) {
    return (error.textContent = err.message);
  }
  settings.handsFree = $("setup-handsfree").checked;
  saveSettings(SETTINGS_KEY, settings);
  roomCode = room;
  seatNo = seat;
  seatKey = key;
  history.replaceState(null, "", "#room=" + room + "&seat=" + seat + "&key=" + key);
  // Ask for the microphone now, so the invigilator answers the browser's question, not the student.
  if (!window.isSecureContext) {
    return showReady(
      "This page is not on a secure connection, so the browser will not allow the microphone. Open the app at localhost or over HTTPS (the README explains exam-centre setup)."
    );
  }
  const mic = await askMicrophone(60000);
  mic?.getTracks().forEach((t) => t.stop());
  showReady(mic ? "" : "The microphone is blocked. Click the icon at the left of the address bar and allow the microphone, or the student will have to type.");
}

// Waits for the browser's answer about the microphone, but never forever: a permission prompt
// nobody answers would otherwise leave a blind student in front of a silent screen.
function askMicrophone(ms, audio = true) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      resolve(value);
      return true;
    };
    const timer = setTimeout(() => finish(null), ms);
    if (!navigator.mediaDevices?.getUserMedia) return finish(null);
    navigator.mediaDevices.getUserMedia({ audio }).then(
      (s) => {
        if (!finish(s)) s.getTracks().forEach((t) => t.stop());
      },
      () => finish(null)
    );
  });
}

async function showReady(warning = "") {
  if (!info) {
    try {
      info = await api("/api/rooms/" + roomCode + "/info");
    } catch (err) {
      return fatal(err.message);
    }
  }
  mode = "ready";
  $("ready-room").textContent = (info.practice ? "Practice room " : "Room ") + info.code + " · " + info.title;
  $("ready-title").textContent = info.practice ? "Your practice seat is ready" : "Seat " + seatNo + " is ready";
  if (presetRoll) {
    $("ready-lede").replaceChildren("Put on headphones, then press ", h("strong", {}, "Space"), ", the long key at the bottom of the keyboard.");
  } else if (info.practice) {
    $("ready-lede").replaceChildren(
      "Put on headphones, then press ",
      h("strong", {}, "Space"),
      ", the long key at the bottom of the keyboard. Everything after that is by voice. When asked for a roll number, say any number, such as one two three."
    );
  }
  $("ready-warning").textContent = warning;
  renderHeader();
  show("ready");
  $("ready").focus();
}

// ---- 2. The student logs in by voice ----

async function setupAudio(lang) {
  if (audioReady) return;
  audioReady = true;
  const health = await api("/api/health").catch(() => ({}));
  stream = await askMicrophone(20000, { echoCancellation: true, noiseSuppression: true });
  browserEngine = BrowserEngine.supported() ? new BrowserEngine({ lang }) : null;
  serverPossible = Boolean(health.stt && stream && ServerEngine.supported());
  engine = browserEngine;
  $("engine").textContent = engine ? engine.label : "";
  if (stream) {
    noise = new NoiseMonitor(stream, (level) => {
      if (!listening && !speaker.speaking && running()) send({ type: "noise", level });
    });
    noise.start();
  }
}

// During the exam: the school's server engine if it has one (it cannot do hands-free),
// otherwise the browser's own engine, switched to the answer language.
function chooseEngine() {
  if (serverPossible && token && !settings.handsFree) engine = new ServerEngine({ token, stream });
  else if (browserEngine) {
    browserEngine.setLang(view.lang);
    engine = browserEngine;
  } else engine = null;
  $("engine").textContent = engine ? engine.label : "";
  if (!engine) $("type-tools").open = true;
}

async function beginLogin() {
  if (mode !== "ready") return;
  mode = "login";
  useLanguage(info.uiLang);
  createSpeaker();
  await speaker.ready();
  await setupAudio(info.uiLang);
  show("talk");
  setStatus("ready");
  loginStep = "roll";
  candidate = null;
  setTalk("roll");
  if (presetRoll) return presetLogin();
  if (!engine) {
    $("typed-login-wrap").open = true;
    return say([T.welcome, T.noEngine]);
  }
  say([T.welcome, settings.handsFree ? T.howToTalkFree : T.howToTalk, T.askRoll]);
}

async function handleLogin(text) {
  const confirming = loginStep === "confirm" || loginStep === "langConfirm";
  const parsed = parse(text, { asking: confirming });
  if (parsed.type === "help") return say(loginStep.startsWith("lang") ? T.askLang : T.loginHelp);
  if (parsed.type === "stop") return speaker.cancel();

  if (loginStep === "roll") {
    try {
      candidate = await api("/api/rooms/" + roomCode + "/lookup", { method: "POST", body: { spoken: text, seat: seatNo, key: seatKey } });
    } catch (err) {
      return say([err.message, T.askRollAgain]);
    }
    loginStep = "confirm";
    setTalk("confirm");
    return say(fill(candidate.name ? T.heardRoll : T.heardRollNoName, { roll: spell(candidate.roll), name: candidate.name }));
  }
  if (loginStep === "confirm") {
    if (parsed.type === "confirm") {
      // A language paper is answered in its own language, so there is nothing to ask.
      if (candidate.lang || info.answerLang) return joinSeat();
      loginStep = "lang";
      setTalk("lang");
      return say(T.askLang);
    }
    if (parsed.type === "cancel") {
      loginStep = "roll";
      candidate = null;
      setTalk("roll");
      return say(T.askRollAgain);
    }
    return say(T.yesOrNo);
  }
  if (loginStep === "lang") {
    const code = findLanguage(text);
    if (!code) return say(T.langUnknown);
    return pickLanguage(code);
  }
  if (loginStep === "langConfirm") {
    if (parsed.type === "confirm") return joinSeat();
    if (parsed.type === "cancel") {
      candidate.lang = null;
      loginStep = "lang";
      setTalk("lang");
      return say(T.askLang);
    }
    return say(T.yesOrNo);
  }
}

// The answer language, said aloud or clicked on screen. The student then confirms it.
function pickLanguage(code) {
  if (!candidate || !(loginStep === "lang" || loginStep === "langConfirm")) return;
  candidate.lang = code;
  loginStep = "langConfirm";
  setTalk("langConfirm");
  return say(fill(T.heardLang, { lang: languageName(code, uiLang) }));
}

async function joinSeat() {
  loginStep = "joining";
  setTalk("joining");
  say(T.joining);
  try {
    const result = await api("/api/join", {
      method: "POST",
      body: {
        room: roomCode,
        seat: seatNo,
        key: seatKey,
        roll: candidate.roll,
        name: candidate.name,
        lang: candidate.lang,
        // The languages this seat can read aloud, so the paper and instructions come in one it can say.
        speaks: LANGUAGES.filter((l) => speaker.hasVoice(l.code)).map((l) => l.code),
      },
    });
    token = result.token;
    history.replaceState(null, "", "#t=" + encodeURIComponent(token));
    setView(result.view);
    await enterSession();
  } catch (err) {
    loginStep = "roll";
    candidate = null;
    setTalk("roll");
    say([err.message, T.askRollAgain]);
  }
}

// The link named the student: look them up and join, with no questions. If anything is missing
// or wrong, fall back to the spoken login so the student is never stuck.
async function presetLogin() {
  try {
    candidate = await api("/api/rooms/" + roomCode + "/lookup", {
      method: "POST",
      body: { spoken: presetRoll, typed: true, seat: seatNo, key: seatKey },
    });
  } catch (err) {
    candidate = null;
    return say([T.welcome, err.message, T.askRollAgain]);
  }
  oneKey = true;
  candidate.lang = presetLang || candidate.lang || null;
  if (!candidate.lang && !info.answerLang) {
    loginStep = "lang";
    setTalk("lang");
    return say([T.welcome, T.askLang]);
  }
  joinSeat();
}

async function typedLogin(e) {
  e.preventDefault();
  $("typed-error").textContent = "";
  const roll = $("typed-roll").value.trim();
  if (!roll) return;
  try {
    candidate = await api("/api/rooms/" + roomCode + "/lookup", {
      method: "POST",
      body: { spoken: roll, typed: true, seat: seatNo, key: seatKey },
    });
  } catch (err) {
    $("typed-error").textContent = err.message;
    return;
  }
  candidate.lang = candidate.lang || $("typed-lang").value || null;
  // No language picked in the form: ask the student, who can say it or click it on screen.
  if (!candidate.lang && !info.answerLang) {
    loginStep = "lang";
    setTalk("lang");
    return say(T.askLang);
  }
  joinSeat();
}

// ---- 3. Instructions, then the exam ----

async function enterSession() {
  useLanguage(view.uiLang, view.screenLang);
  chooseEngine();
  renderHeader();
  const readLang = view.readLang || view.paperLang;
  const voiceOk = speaker.hasVoice(view.lang) && speaker.hasVoice(readLang);
  send({ type: "check", mic: Boolean(stream), voice: voiceOk, engine: engine ? engine.kind : "none" });
  if (view.submittedAt) return showSubmitted(false);
  const notes = [];
  if (!stream) notes.push(T.noMic);
  if (!voiceOk) {
    const missing = speaker.hasVoice(view.lang) ? readLang : view.lang;
    notes.push(fill(T.noVoice, { lang: languageName(missing, uiLang) }));
  }
  if (view.startedAt) return resumeExam(notes);
  mode = "intro";
  show("talk");
  setTalk("intro");
  setStatus("ready");
  if (oneKey) $("talk-title").textContent = ST.introStartSpace || TEXT.en.introStartSpace;
  say([
    oneKey ? fill(T.seatInfo || TEXT.en.seatInfo, { seat: seatNo, roll: spell(candidate.roll) }) : "",
    fill(T.intro, {
      name: view.name ? " " + view.name : "",
      title: view.spokenTitle || view.title,
      count: view.count,
      minutes: view.durationMinutes,
      extra: view.extraMinutes,
    }),
    view.langFromPaper ? fill(T.paperInLang, { lang: languageName(view.lang, uiLang) }) : "",
    settings.handsFree ? T.introHowFree : T.introHow,
    view.lang !== uiLang && !view.langFromPaper ? fill(T.introAnswerLang, { lang: languageName(view.lang, uiLang) }) : "",
    ...notes,
    view.waitingForStart ? T.waitForStart : oneKey ? T.introStartSpace || TEXT.en.introStartSpace : T.introStart,
  ]);
  if (view.waitingForStart) {
    $("talk-title").textContent = ST.waitForStart.split(/[.।;]/)[0]; // the first sentence fits the heading
    waitForInvigilator();
  }
}

function handleIntro(text) {
  const parsed = parse(text, { started: false });
  if (parsed.type === "start" || (parsed.kind !== "command" && mentionsStart(text))) return startExam();
  if (parsed.type === "help") return say([settings.handsFree ? T.introHowFree : T.introHow, T.introStart]);
  if (parsed.type === "call") return callInvigilator();
  if (parsed.type === "stop") return speaker.cancel();
  return say(T.sayStart);
}

// A room the invigilator starts: the seat checks every 2 seconds, and the moment the exam starts
// it says so and reads the first question. Nothing for the student to do but listen.
let waitTimer = null;
function waitForInvigilator() {
  clearInterval(waitTimer);
  waitTimer = setInterval(async () => {
    if (mode !== "intro") return clearInterval(waitTimer);
    try {
      const next = await api("/api/me", { token });
      if (!next.startedAt) return;
      clearInterval(waitTimer);
      setView(next);
      openExam();
      const q = currentQ();
      say([T.examStartedNow, questionIntro(q), spokenQuestion(q)], $("q-card"));
    } catch {
      /* the next check tries again */
    }
  }, 2000);
}

async function startExam() {
  if (mode !== "intro") return;
  if (view.waitingForStart) return say(T.waitForStart);
  mode = "starting";
  if (!(await send({ type: "start" }))) {
    mode = "intro";
    return;
  }
  openExam();
  readQuestion();
}

function openExam() {
  mode = "exam";
  index = Math.max(0, view.questions.findIndex((q) => q.id === view.current));
  const left = remainingMs();
  for (const m of [30, 10, 5, 1]) if (left <= m * 60000) warned.add(m);
  show("exam");
  render();
  setStatus("ready");
  $("curtain").hidden = !settings.curtain;
}

function resumeExam(notes = []) {
  openExam();
  const q = currentQ();
  say([T.resume, ...notes, questionIntro(q), spokenQuestion(q)], $("q-card"));
}

// Opening the page again (browser closed, laptop restarted) shows a gate: speech needs a key press first.
async function showGate() {
  mode = "gate";
  useLanguage(view.uiLang, view.screenLang);
  renderHeader();
  $("gate-eyebrow").textContent = fill(ST.continueEyebrow, { seat: view.seat, roll: view.roll });
  $("gate-title").textContent = view.startedAt ? ST.resumeTitle : ST.notStartedTitle;
  $("gate-body").textContent = view.startedAt ? ST.resumeBody : ST.notStartedBody;
  show("gate");
  $("gate").focus();
}

async function leaveGate() {
  if (mode !== "gate") return;
  mode = "starting";
  createSpeaker();
  await speaker.ready();
  await setupAudio(view.lang);
  await enterSession();
}

// ---- listening ----

function canListen() {
  if (mode === "login" || mode === "intro") return true;
  return mode === "exam" && running();
}

function engineProblem(code) {
  if (["not-allowed", "service-not-allowed", "audio-capture"].includes(code)) return T.micBlocked;
  if (code === "network") return T.network;
  if (!code || code === "no-speech" || code === "aborted") return null;
  return T.engineError;
}

// Hands-free mode: start listening whenever the app stops talking.
function autoListen() {
  if (!settings.handsFree || listening || busy || engineBroken || !canListen()) return;
  setTimeout(() => {
    if (!listening && !busy && canListen() && !(speaker && speaker.speaking)) startListening();
  }, 300);
}

function startListening() {
  if (!canListen() || listening || busy) return false;
  if (!engine) {
    say(T.noEngine);
    if (mode === "exam") $("type-tools").open = true;
    return;
  }
  sayId += 1;
  speaker?.cancel();
  flow = false;
  listening = true;
  interimText = "";
  lastHeardAt = listenStartedAt = Date.now();
  noise?.pause(true);
  setStatus("listening");
  $("interim").textContent = "";
  try {
    engine.start((text) => {
      interimText = text;
      lastHeardAt = Date.now();
      $("interim").textContent = text;
    });
  } catch {
    listening = false;
    noise?.pause(false);
    setStatus("ready");
    say(T.engineError);
    return false;
  }
  if (settings.handsFree) {
    clearInterval(silenceTimer);
    silenceTimer = setInterval(() => {
      if (!listening) return clearInterval(silenceTimer);
      const now = Date.now();
      if ((interimText && now - lastHeardAt > 1600) || now - listenStartedAt > 60000) stopListening();
    }, 200);
  }
  return true;
}

// Space pressed twice: keep listening, through pauses, until Space is pressed once more.
// A long answer is never cut off by a pause for thought. (After 5 minutes it is written down
// anyway, so a forgotten press does not lose the answer.)
function startFlow() {
  if (!listening) return;
  flow = true;
  beep("start");
  setStatus("flow");
  clearInterval(silenceTimer);
  silenceTimer = setInterval(() => {
    if (!listening || !flow) return clearInterval(silenceTimer);
    if (Date.now() - listenStartedAt > 5 * 60000) finishTalking();
  }, 1000);
}

function finishTalking() {
  if (flow) beep("stop");
  flow = false;
  return stopListening();
}

// A single press is not speech: drop what the engine started.
function cancelListening() {
  if (!listening) return;
  listening = false;
  flow = false;
  clearInterval(silenceTimer);
  engine?.cancel?.();
  noise?.pause(false);
  $("interim").textContent = "";
  setStatus("ready");
}

// Short tones: a rising one when the seat starts listening freely, a falling one when it stops.
let tones = null;
function beep(kind) {
  try {
    tones ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === "start" ? [660, 880] : [880, 660];
    notes.forEach((freq, i) => {
      const osc = tones.createOscillator();
      const gain = tones.createGain();
      const t = tones.currentTime + i * 0.1;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain).connect(tones.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  } catch {
    /* the tones are a courtesy */
  }
}

async function stopListening() {
  if (!listening) return;
  listening = false;
  flow = false;
  clearInterval(silenceTimer);
  busy = true;
  setStatus("processing");
  let text = "";
  let failed = false;
  try {
    text = await engine.stop();
  } catch (err) {
    failed = true;
    say(err.message || T.engineError);
  }
  busy = false;
  noise?.pause(false);
  $("interim").textContent = "";
  setStatus("ready");
  if (failed) return;
  if (!text) {
    if (FATAL_ENGINE_ERRORS.includes(engine.lastError)) engineBroken = true;
    const problem = engineProblem(engine.lastError);
    if (problem) return say(problem);
    if (settings.handsFree) return autoListen(); // silence is normal in hands-free mode
    return say(T.notHeard);
  }
  // In an answer, words the speech engine was unsure of are not written: a scribe asks again.
  if (mode === "exam" && engine.unclear?.()) {
    $("interim").textContent = text;
    return say(T.unclear);
  }
  await handleHeard(text, "voice");
}

async function handleHeard(text, via) {
  if (mode === "login") return handleLogin(text);
  if (mode === "intro") return handleIntro(text);
  if (mode === "exam") return handleAnswer(text, via);
}

async function handleAnswer(raw, via) {
  if (awaiting) return handleAwaited(raw, via);
  const parsed = parse(raw, { started: true, asking: pendingSubmit });
  if (parsed.kind === "empty") return;
  if (parsed.kind === "command") return run(parsed);
  if (pendingSubmit) setPending(false);
  const q = currentQ();
  const items = itemsOf(q);
  const previous = lastText(items);
  const startsSentence =
    !previous || endsSentence(previous) || (items.length > 0 && items[items.length - 1].kind === "para");
  const said = via === "typed" ? parsed.text : cleanSpeech(parsed.text, view.lang);
  if (!said) return say(T.notHeard);
  // Numerical working goes through the maths engine: written as maths, read back as maths, and
  // if the dictation could mean two things, it asks and writes nothing. Sentences stay sentences.
  // One breath is often several steps, so each sentence becomes its own line. If one sentence is
  // unclear, the lines before it are written, the app asks about it, and the student says it again.
  if (q.answerType === "numerical") {
    const heard = [];
    const lines = textLines(q);
    const carry = lastSpoken && lastSpoken.q === q.id && lastSpoken.line === lines.length && CARRY_ON.test(said.trim());
    let pieces = readWorkingLines(carry ? lastSpoken.said + " " + said : said, view.lang);
    if (carry) {
      const [first, ...rest] = pieces;
      if (first.kind === "ask") return say([fill(T.askAbout || TEXT.en.askAbout, { said: first.said }), first.ask]);
      const text = first.kind === "maths" ? first.text : formatDictation(first.said, view.lang, { startsSentence: true }).replace(/[.]?$/, ".");
      if (!(await send({ type: "edit", q: q.id, line: lines.length, text, via }))) return;
      heard.push(answerPiece(first.kind === "maths" ? first.readBack : text));
      lastSpoken = { q: q.id, said: first.said, line: lines.length };
      pieces = rest;
    }
    for (const m of pieces) {
      if (m.kind === "ask") {
        return say([heard.length ? T.written : "", ...heard, fill(T.askAbout || TEXT.en.askAbout, { said: m.said }), m.ask, T.sayFromHere || TEXT.en.sayFromHere]);
      }
      const text = m.kind === "maths" ? m.text : formatDictation(m.said, view.lang, { startsSentence: true }).replace(/[.]?$/, ".");
      if (!(await send({ type: "dictate", q: q.id, text, via }))) return;
      heard.push(answerPiece(m.kind === "maths" ? m.readBack : text));
      lastSpoken = { q: q.id, said: m.said, line: textLines(q).length };
    }
    if (heard.length) say([T.written, ...heard], latestParagraph());
    return;
  }
  const text = formatDictation(said, view.lang, { startsSentence });
  const ok = await send({ type: "dictate", q: q.id, text, via });
  if (ok && settings.readBack) say([T.written, answerPiece(text)], latestParagraph());
  else if (ok) autoListen();
}

// The second half of "replace line 2", "insert after line 2" and "spell": what was just said.
async function handleAwaited(raw, via) {
  const wanted = awaiting;
  const parsed = parse(raw, { started: true, asking: true });
  if (parsed.kind === "empty") return;
  if (parsed.kind === "command" && (parsed.type === "cancel" || parsed.type === "stop")) {
    awaiting = null;
    return say(T.editCancelled);
  }
  const q = currentQ();
  if (wanted.type === "spell") {
    const word = readSpelling(raw);
    if (!word) {
      if (parsed.kind === "command") {
        awaiting = null;
        return run(parsed);
      }
      return say(T.spellAgain); // still waiting for the letters
    }
    awaiting = null;
    if (await addWord(q, word, via)) say([fill(T.spelled, { word }), spellOut(word)], latestParagraph());
    return;
  }
  // Any command but "yes" ends the wait and runs, so the student is never stuck. "Yes" can be a line.
  if (parsed.kind === "command" && parsed.type !== "confirm") {
    awaiting = null;
    return run(parsed);
  }
  const said = via === "typed" ? String(raw).trim() : cleanSpeech(raw, view.lang);
  if (!said) return say(T.notHeard);
  awaiting = null;
  const lines = textLines(q);
  const previous = lines[(wanted.type === "edit" ? wanted.line - 1 : wanted.line) - 1];
  let text = null;
  if (q.answerType === "numerical") {
    const m = readWorkingLine(said, view.lang);
    if (m.kind === "ask") {
      awaiting = wanted; // still waiting for this line
      return say(m.ask);
    }
    if (m.kind === "maths") text = m.text;
  }
  text ??= formatDictation(said, view.lang, { startsSentence: !previous || endsSentence(previous) });
  const n = wanted.type === "edit" ? wanted.line : wanted.line + 1;
  if (await send({ type: wanted.type, q: q.id, line: wanted.line, text, via })) {
    say([fill(wanted.type === "edit" ? T.lineReplaced : T.lineAdded, { n }), linePiece(q, text)], lineElement(q, n));
  }
}

// A spelled word goes at the end of the latest line, before its full stop if it has one.
// With nothing written yet, it starts the answer.
function addWord(q, word, via) {
  const lines = textLines(q);
  const last = lines[lines.length - 1];
  if (!last) return send({ type: "dictate", q: q.id, text: word, via });
  const end = /[.?!।]\s*$/.exec(last);
  const body = (end ? last.slice(0, end.index) : last).trimEnd();
  return send({ type: "edit", q: q.id, line: lines.length, text: body + " " + word + (end ? end[0].trim() : ""), via });
}

const textLines = (q) => itemsOf(q).filter((item) => item.kind === "text").map((item) => item.text);

// On a numerical answer every line is its own row on screen, so the line itself lights up.
function lineElement(q, n) {
  return (q.answerType === "numerical" && $("answer").children[n - 1]) || $("answer-card");
}

// "read line 2", "replace line 2", "insert after line 2", "delete line 2".
async function lineCommand(q, { action, line, said }) {
  const lines = textLines(q);
  const lowest = action === "insert" ? 0 : 1;
  if (!lines.length && !(action === "insert" && line === 0)) return say(T.nothingWritten);
  if (line < lowest || line > lines.length) return say(fill(T.noSuchLine, { n: said ?? line, total: lines.length }));
  const text = lines[line - 1];
  switch (action) {
    case "read":
      return say([fill(T.lineSays, { n: line }), linePiece(q, text)], lineElement(q, line));
    case "remove":
      if (await send({ type: "remove", q: q.id, line })) say([fill(T.lineRemoved, { n: line }), linePiece(q, text)]);
      return;
    case "replace":
      awaiting = { type: "edit", line };
      return say([fill(T.lineSays, { n: line }), linePiece(q, text), T.sayNewLine], lineElement(q, line));
    case "insert":
      awaiting = { type: "insert", line };
      return say(T.sayInsertLine);
  }
}

// ---- commands ----

function setPending(on) {
  pendingSubmit = on;
  clearTimeout(pendingTimer);
  if (on) pendingTimer = setTimeout(() => setPending(false), 30000);
  $("pending").textContent = ST.pending;
  $("pending").hidden = !on;
}

function questionIntro(q) {
  return fill(T.questionIntro, {
    n: q.number,
    total: view.questions.length,
    marks: q.marks ? fill(T.marksPart, { m: q.marks }) : "",
  });
}

// The question as read aloud: the student's language, or a language this computer can speak.
function spokenQuestion(q) {
  // Printed maths (∫, x⁶, sin²θ, dy/dx) is read as words, not skipped.
  return { text: speakMathsText(q.spoken || q.text), lang: view.readLang || view.paperLang };
}

function readQuestion() {
  const q = currentQ();
  return say([questionIntro(q), spokenQuestion(q), q.given?.length ? T.hasGiven : ""], $("q-card"));
}

// The data and constants the paper gives for this question, read one by one in their spoken form.
function readGiven(q) {
  if (!q.given?.length) return say(T.noGiven);
  const lang = view.readLang || view.paperLang;
  return say([T.givenIntro, ...q.given.map((g) => ({ text: speakMathsText(g.spoken || g.text), lang }))], $("q-card"));
}

function goTo(i) {
  if (mode !== "exam") return;
  index = i;
  awaiting = null;
  setPending(false);
  render();
  send({ type: "nav", q: currentQ().id });
  readQuestion();
}

async function callInvigilator() {
  if (!token) return;
  await send({ type: "call" });
  say(T.called);
}

async function run(command) {
  if (mode === "intro") {
    if (command.type === "start") return startExam();
    if (command.type === "call") return callInvigilator();
    return;
  }
  if (mode !== "exam" || !running()) return;
  const total = view.questions.length;
  const q = currentQ();
  switch (command.type) {
    case "next":
      return index >= total - 1 ? say(T.lastQ) : goTo(index + 1);
    case "previous":
      return index <= 0 ? say(T.firstQ) : goTo(index - 1);
    case "goto":
      return command.n < 1 || command.n > total ? say(fill(T.noSuchQ, { n: command.n, total })) : goTo(command.n - 1);
    case "start":
    case "question":
      return readQuestion();
    case "given":
      return readGiven(q);
    case "answer": {
      // Numerical working is read with its line numbers, so the student knows which line to fix.
      const steps = q.answerType === "numerical";
      const paras = paragraphs(itemsOf(q), steps);
      const pieces = steps ? paras.flatMap((p, i) => [fill(T.lineN, { n: i + 1 }), linePiece(q, p)]) : paras.map(answerPiece);
      return say(paras.length ? [T.yourAnswer, ...pieces] : T.nothingWritten, $("answer-card"));
    }
    case "line":
      return lineCommand(q, command);
    case "spell":
      awaiting = { type: "spell" };
      return say(T.spellNow);
    case "last": {
      const text = lastText(itemsOf(q));
      return say(text ? linePiece(q, text) : T.nothingWritten, latestParagraph());
    }
    case "delete": {
      // "delete" removes the last line; "delete the last three lines" removes three.
      const lines = itemsOf(q).filter((item) => item.kind === "text");
      if (!lines.length) return say(T.nothingToDelete);
      // One dictation can hold several sentences. "Delete last line" takes off only the last
      // sentence; the earlier sentences of that dictation stay.
      const last = lines[lines.length - 1].text;
      const sentences = last.split(/(?<=[.?!।])\s+/).filter(Boolean); // "3.5" is not two sentences
      if (!command.n && sentences.length > 1) {
        const keep = sentences.slice(0, -1).join(" ").trim();
        if (await send({ type: "edit", q: q.id, line: lines.length, text: keep })) say([T.deleted, answerPiece(sentences[sentences.length - 1].trim())]);
        lastSpoken = null;
        return;
      }
      lastSpoken = null;
      const want = Math.min(command.n || 1, lines.length);
      let done = 0;
      while (done < want && (await send({ type: "delete", q: q.id }))) done += 1;
      if (done === 1) say([T.deleted, linePiece(q, lines[lines.length - 1].text)]);
      else if (done > 1) say(fill(T.deletedLines, { n: done }));
      return;
    }
    case "paragraph":
      if (await send({ type: "para", q: q.id })) say(T.newPara);
      return;
    case "time":
      return say(fill(T.timeLeft, { t: spokenDuration(remainingMs(), uiLang) }));
    case "slower":
    case "faster": {
      const step = command.type === "slower" ? -0.15 : 0.15;
      settings.rate = Math.round(Math.min(1.8, Math.max(0.6, settings.rate + step)) * 100) / 100;
      speaker.rate = settings.rate;
      $("set-rate").value = settings.rate;
      saveSettings(SETTINGS_KEY, settings);
      return say(command.type === "slower" ? T.slower : T.faster);
    }
    case "help":
      return say(T.help);
    case "stop":
      return speaker.cancel();
    case "call":
      return callInvigilator();
    case "screenOff":
      setCurtain(true);
      return say(T.screenOff);
    case "screenOn":
      setCurtain(false);
      return say(T.screenOn);
    case "submit": {
      setPending(true);
      const missing = view.questions.filter((x) => !itemsOf(x).some((i) => i.kind === "text")).map((x) => x.number);
      return say([
        fill(T.confirmSubmit, { a: total - missing.length, total }),
        missing.length ? fill(T.unanswered, { list: missing.join(", ") }) : "",
        T.confirmAsk,
      ]);
    }
    case "confirm":
      if (!pendingSubmit) return;
      setPending(false);
      if (await send({ type: "submit" })) showSubmitted(true);
      return;
    case "cancel":
      setPending(false);
      return say(T.cancelled);
  }
}

// ---- the end ----

async function showSubmitted(speakIt) {
  mode = "done";
  listening = false;
  clearInterval(silenceTimer);
  noise?.stop();
  stream?.getTracks().forEach((t) => t.stop());
  $("curtain").hidden = true;
  $("clock").textContent = "";
  renderHeader();
  show("done");
  const closing = view.submitReason === "time" ? T.timeUp : T.submitted;
  $("done-title").textContent = ST.submittedTitle;
  $("done-body").textContent =
    fill(ST.answeredOf, { a: view.questions.length ? answeredCount() : 0, total: view.count }) +
    " " +
    (view.submitReason === "time" ? ST.timeUp : ST.submitted);
  $("done-script").href = "script.html#t=" + encodeURIComponent(token);
  $("done-script").textContent = ST.openScript;
  $("done-code-label").textContent = ST.codeLabel;
  let code = null;
  try {
    code = (await api("/api/me/script", { token })).integrity.code;
  } catch {
    /* the script page shows it too */
  }
  $("done-code").textContent = code || "";
  $("done-code-wrap").hidden = !code;
  if (speakIt) say([closing, code ? fill(T.submittedCode, { code: spellCode(code) }) : ""]);
}

// ---- time ----

async function tick() {
  if (mode !== "exam" || !running()) return;
  const left = remainingMs();
  $("clock").textContent = clock(left);
  $("clock").classList.toggle("low", left < 5 * 60000);
  for (const m of [30, 10, 5, 1]) {
    if (!warned.has(m) && left <= m * 60000 && left > 0) {
      warned.add(m);
      const notice = m === 1 ? T.warnOne : fill(T.warn, { m });
      if (!listening || (settings.handsFree && !interimText)) {
        if (listening) cancelListening();
        say(notice);
      } else heldNotice = notice; // said right after the student finishes
    }
  }
  if (left <= 0) {
    mode = "ending";
    await send({ type: "submit", auto: true });
    showSubmitted(true);
  }
}

// ---- input ----

function isTyping(target) {
  return target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
}

// Space talks from anywhere on the seat. It stays an ordinary key only where it has a job to do:
// in a typing box that already has text in it, and on a setting the student reached with Tab.
// After a mouse click on a setting, the next Space talks instead of quietly changing that setting.
const TEXT_BOXES = new Set(["text", "search", "email", "number", "password", "tel", "url"]);
let clickedLast = false;

function spaceTalksFrom(target) {
  if (!isTyping(target)) return true;
  if (target.tagName === "TEXTAREA" || TEXT_BOXES.has(target.type)) return target.value === "";
  return clickedLast;
}

const EXAM_KEYS = {
  ArrowRight: "next", ArrowLeft: "previous", q: "question", r: "answer", l: "last", Backspace: "delete",
  Delete: "delete", n: "paragraph", t: "time", h: "help", "?": "help", s: "submit", i: "call", "+": "faster",
  "=": "faster", "-": "slower", Escape: "stop",
};

// The Space bar, the way Wispr Flow uses its key:
// - press twice: speak for as long as you like, then press once to finish;
// - or hold it down while you speak, and let go to finish;
// - a single press while the app is talking stops it.
// Listening starts on the first press, so no word is lost while the seat waits to see
// whether a second press follows. Finishing writes the line down and reads it back.
const HOLD_MS = 350;
const DOUBLE_MS = 400;
const space = { down: false, at: 0, wasSpeaking: false, holdTimer: null, tapTimer: null, ignoreUp: false, quietUntil: 0 };

function spaceDown() {
  const now = Date.now();
  if (now < space.quietUntil || busy) return;
  if (space.tapTimer) {
    // The second press: listen until the next press.
    clearTimeout(space.tapTimer);
    space.tapTimer = null;
    space.ignoreUp = true;
    return startFlow();
  }
  if (listening) {
    // Finishing a flow (or hands-free listening): write it down and read it back.
    space.quietUntil = now + 600;
    space.ignoreUp = true;
    return finishTalking();
  }
  space.wasSpeaking = Boolean(speaker && speaker.speaking);
  if (!startListening()) return;
  space.down = true;
  space.at = now;
  clearTimeout(space.holdTimer);
  space.holdTimer = setTimeout(() => {
    if (space.down && listening && !flow) setStatus("hold");
  }, HOLD_MS);
}

function spaceUp() {
  if (space.ignoreUp) {
    space.ignoreUp = false;
    return;
  }
  if (!space.down) return;
  space.down = false;
  clearTimeout(space.holdTimer);
  if (!listening) return;
  if (Date.now() - space.at >= HOLD_MS) return stopListening(); // held while speaking
  space.tapTimer = setTimeout(() => {
    // One short press and no second one.
    space.tapTimer = null;
    cancelListening();
    if (!space.wasSpeaking) say(T.tapHint);
  }, DOUBLE_MS);
}

// The on-screen button: press to start listening freely, press again to finish.
function toggleTalking() {
  if (listening) return finishTalking();
  if (startListening()) startFlow();
}

function bindKeys() {
  document.addEventListener("pointerdown", () => (clickedLast = true), true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") clickedLast = false;
    const talkKey = e.code === "Space" && ["login", "intro", "exam"].includes(mode) && spaceTalksFrom(e.target);
    if (isTyping(e.target) && !talkKey) {
      if (e.key === "Escape") e.target.blur();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const space = e.code === "Space";
    if ((mode === "ready" || mode === "gate") && (space || key === "Enter")) {
      e.preventDefault();
      if (!e.repeat) mode === "ready" ? beginLogin() : leaveGate();
      return;
    }
    if (!["login", "intro", "exam"].includes(mode)) return;
    // A one-key seat: in the instructions, Space starts the exam.
    if (space && mode === "intro" && oneKey) {
      e.preventDefault();
      if (!e.repeat) startExam();
      return;
    }
    if (space) {
      e.preventDefault();
      if (!e.repeat) spaceDown();
      return;
    }
    if (mode === "login") {
      if (loginStep === "confirm" || loginStep === "langConfirm") {
        if (key === "y" || key === "Enter") return e.preventDefault(), handleLogin("yes");
        if (key === "n") return e.preventDefault(), handleLogin("no");
      }
      return;
    }
    if (mode === "intro") {
      if (key === "Enter") return e.preventDefault(), startExam();
      if (key === "h" || key === "?") return e.preventDefault(), handleIntro("help");
      if (key === "Escape") return speaker.cancel();
      return;
    }
    if (pendingSubmit) {
      if (key === "Enter" || key === "y") return e.preventDefault(), run({ type: "confirm" });
      if (key === "Escape" || key === "n") return e.preventDefault(), run({ type: "cancel" });
    }
    if (key === "c") return e.preventDefault(), run({ type: settings.curtain ? "screenOn" : "screenOff" });
    if (/^[1-9]$/.test(key)) return e.preventDefault(), run({ type: "goto", n: Number(key) });
    if (EXAM_KEYS[key]) {
      e.preventDefault();
      run({ type: EXAM_KEYS[key] });
    }
  });
  document.addEventListener("keyup", (e) => {
    if (e.code === "Space" && ["login", "intro", "exam"].includes(mode) && spaceTalksFrom(e.target)) {
      e.preventDefault();
      spaceUp();
    }
  });
}

function bindButtons() {
  $("setup-form").addEventListener("submit", prepareSeat);
  $("ready-start").addEventListener("click", beginLogin);
  $("gate-start").addEventListener("click", leaveGate);
  $("intro-start").addEventListener("click", startExam);
  $("talk-yes").addEventListener("click", () => handleLogin("yes"));
  $("talk-no").addEventListener("click", () => handleLogin("no"));
  $("typed-login").addEventListener("submit", typedLogin);
  $("curtain-off").addEventListener("click", () => run({ type: "screenOn" }));
  const speakButton = $("btn-speak");
  speakButton.addEventListener("click", (e) => {
    e.preventDefault();
    toggleTalking();
  });
  document.querySelectorAll("[data-cmd]").forEach((button) => {
    button.addEventListener("click", () => run({ type: button.dataset.cmd }));
  });
  $("type-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("type-input");
    const value = input.value.trim();
    if (!value || mode !== "exam") return;
    input.value = "";
    handleAnswer(value, "typed");
  });
  $("typed-lang").replaceChildren(
    h("option", { value: "" }, "Ask the student"),
    ...LANGUAGES.map((l) => h("option", { value: l.code }, l.name + (l.native !== l.name ? " · " + l.native : "")))
  );
}

function bindSettings() {
  const fields = {
    readBack: $("set-readback"),
    handsFree: $("set-free"),
    screenReader: $("set-sr"),
  };
  for (const [key, el] of Object.entries(fields)) el.checked = settings[key];
  $("set-rate").value = settings.rate;
  const update = () => {
    for (const [key, el] of Object.entries(fields)) settings[key] = el.checked;
    settings.rate = Number($("set-rate").value);
    if (speaker) {
      speaker.rate = settings.rate;
      speaker.screenReader = settings.screenReader;
    }
    saveSettings(SETTINGS_KEY, settings);
    if (!listening) setStatus("ready");
    if (settings.handsFree) autoListen();
  };
  [...Object.values(fields), $("set-rate")].forEach((el) => el.addEventListener("change", update));

  $("set-natural").addEventListener("change", () => {
    settings.naturalVoice = $("set-natural").checked;
    if (speaker) speaker.useNatural = Boolean(health.tts) && settings.naturalVoice;
    saveSettings(SETTINGS_KEY, settings);
    playSample();
  });
  $("set-voice").addEventListener("change", () => {
    settings.voices = { ...settings.voices, [uiLang]: $("set-voice").value };
    if (speaker) speaker.choice = settings.voices;
    saveSettings(SETTINGS_KEY, settings);
    playSample(true);
  });
  $("voice-test").addEventListener("click", () => playSample());
}

// ---- start ----

async function init() {
  bindKeys();
  bindButtons();
  bindSettings();
  health = await api("/api/health").catch(() => ({}));
  fillVoices();
  document.addEventListener("visibilitychange", () => {
    if (mode === "exam" && running()) send({ type: "focus", state: document.hidden ? "hidden" : "visible" });
  });
  setInterval(tick, 1000);

  if (token) {
    try {
      setView(await api("/api/me", { token }));
    } catch (err) {
      return fatal(err.message);
    }
    if (view.submittedAt) {
      useLanguage(view.uiLang, view.screenLang);
      createSpeaker();
      return showSubmitted(false);
    }
    return showGate();
  }
  if (roomCode && seatNo && seatKey) return showReady();
  showSetup();
}

init();
