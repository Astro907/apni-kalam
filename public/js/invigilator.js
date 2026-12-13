// Invigilator view: every seat live, help calls, setup warnings, the copying check and log status.
import { api, h, remember, timeOfDay } from "./api.js";
import { languageName } from "./languages.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const code = (params.get("room") || "").trim().toUpperCase();
const isNew = params.has("new");
let pin = params.get("pin") || remember("pin:" + code) || "";
let timer = null;
let audio = null;
let knownCalls = new Set();
let firstRender = true;

if (params.get("pin")) {
  remember("pin:" + code, pin);
  history.replaceState(null, "", "#room=" + code + (isNew ? "&new=1" : ""));
}

const STATUS = { joined: "Listening to instructions", writing: "Writing", submitted: "Submitted" };

function showPinGate(message) {
  clearInterval(timer);
  timer = null;
  $("room").hidden = true;
  $("live-chip").hidden = true;
  $("pin-gate").hidden = false;
  $("pin-code").textContent = code;
  $("pin-error").textContent = message || "";
  $("pin-input").focus();
}

async function refresh() {
  if (!code) {
    $("pin-gate").hidden = false;
    $("pin-error").textContent = "No room code. Open a room from the teacher page.";
    return;
  }
  if (!pin) return showPinGate("");
  try {
    render(await api("/api/rooms/" + code, { pin }));
    if (!timer) timer = setInterval(refresh, 3000);
  } catch (err) {
    if (err.status === 403 || err.status === 429 || err.status === 404) showPinGate(err.message);
    else $("updated").textContent = err.message;
  }
}

// A short two-note chime, made in the browser (no sound file). Only after the invigilator turns it on.
function chime() {
  if (!audio || !$("chime").checked) return;
  const now = audio.currentTime;
  [660, 880].forEach((freq, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.18 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.35);
    osc.connect(gain).connect(audio.destination);
    osc.start(now + i * 0.18);
    osc.stop(now + i * 0.18 + 0.4);
  });
}

function ago(iso, serverNow) {
  const s = Math.max(0, Math.round((Date.parse(serverNow) - Date.parse(iso)) / 1000));
  if (s < 60) return s + " s ago";
  return Math.floor(s / 60) + " min " + (s % 60) + " s ago";
}

async function startRoom() {
  $("start-room").disabled = true;
  try {
    await api("/api/rooms/" + code + "/start", { method: "POST", pin });
    refresh();
  } catch (err) {
    $("updated").textContent = err.message;
  } finally {
    $("start-room").disabled = false;
  }
}

async function attend(seat) {
  try {
    await api("/api/rooms/" + code + "/seats/" + seat + "/ack", { method: "POST", pin });
    refresh();
  } catch (err) {
    $("updated").textContent = err.message;
  }
}

function setupCell(s) {
  if (!s.check) return h("td", { class: "muted" }, s.status === "submitted" ? "" : "Checking");
  const flags = [];
  if (!s.check.mic) flags.push(h("span", { class: "badge bad" }, "No microphone"));
  if (!s.check.voice) flags.push(h("span", { class: "badge bad", title: "This laptop has no text-to-speech voice for the student's language. Install one, or read the questions aloud." }, "No " + s.langName + " voice"));
  if (s.check.engine === "none") flags.push(h("span", { class: "badge bad" }, "No speech engine"));
  if (!flags.length) flags.push(h("span", { class: "badge good" }, "Ready"));
  return h(
    "td",
    {},
    h("div", { class: "setup-flags" }, flags),
    h("span", { class: "sub" }, s.check.engine === "server" ? "Server engine" : s.check.engine === "browser" ? "Browser engine" : "")
  );
}

function seatRow(s) {
  const paperQ = s.order[s.currentNumber - 1];
  return h(
    "tr",
    { class: s.calling ? "calling" : null },
    h("td", { class: "mono" }, String(s.seat)),
    h("td", { class: "student" }, s.roll, s.name ? h("span", { class: "sub" }, s.name) : null, h("span", { class: "sub" }, s.langName)),
    h("td", {}, h("span", { class: "badge " + s.status }, STATUS[s.status] || s.status)),
    setupCell(s),
    h("td", { class: "mono", title: "Paper question numbers, in the order this seat hears them" }, s.order.join(" ")),
    h("td", {}, s.status === "writing" ? "Q" + s.currentNumber + " (paper Q" + paperQ + ")" : ""),
    h("td", {}, s.answered + " / " + s.total),
    h("td", {}, String(s.words)),
    h("td", {}, s.spoken + " / " + s.typed),
    h("td", { class: s.noise ? "bad" : null }, String(s.noise)),
    h("td", { class: s.leftScreen ? "bad" : null }, String(s.leftScreen)),
    h("td", { class: s.calling ? "bad" : null }, String(s.calls)),
    h("td", { class: s.rejoins ? "bad" : null, title: "Times this student logged in again at this seat" }, String(s.rejoins || 0)),
    h(
      "td",
      {},
      s.logOk
        ? h("span", { class: "ok", title: s.events + " events, each chained to the one before" }, "Verified", h("span", { class: "sub mono" }, s.code))
        : h("span", { class: "badge bad" }, "Log broken")
    ),
    h("td", {}, h("a", { href: "script.html#room=" + code + "&seat=" + s.seat }, "Open"))
  );
}

// Seat keys come from the server (they need the PIN). Each link opens that seat ready to log in.
async function showSeatLinks(count) {
  try {
    const { seats } = await api("/api/rooms/" + code + "/seat-keys?from=1&to=" + count, { pin });
    $("seat-links").replaceChildren(
      ...seats.map((s) =>
        h(
          "a",
          { class: "btn small", href: "exam.html#room=" + code + "&seat=" + s.seat + "&key=" + s.key, target: "_blank", rel: "noopener" },
          "Seat " + s.seat,
          h("span", { class: "sub mono" }, s.key)
        )
      )
    );
  } catch (err) {
    $("seat-links").textContent = err.message;
  }
}

function renderCalls(view) {
  const calling = view.seats.filter((s) => s.calling);
  const keys = calling.map((s) => s.seat + "@" + s.calledAt);
  if (keys.some((k) => !knownCalls.has(k)) && !firstRender) chime();
  knownCalls = new Set(keys);
  const who = (s) => s.roll + (s.name ? " · " + s.name : "") + " · " + ago(s.calledAt, view.serverNow);
  // Same calls as last time: only update "6 s ago", so a button being clicked is never replaced.
  if (keys.join(",") === renderCalls.last) {
    calling.forEach((s, i) => {
      const el = $("calls").children[i]?.querySelector(".who");
      if (el) el.textContent = who(s);
    });
    return;
  }
  renderCalls.last = keys.join(",");
  $("calls").replaceChildren(
    ...calling.map((s) =>
      h(
        "div",
        { class: "call" },
        h("span", { class: "call-dot", "aria-hidden": "true" }),
        h("strong", {}, "Seat " + s.seat + " is calling you"),
        h("span", { class: "who" }, who(s)),
        h("button", { type: "button", class: "btn small", onclick: () => attend(s.seat) }, "Mark attended")
      )
    )
  );
}

function flagCard(f) {
  return h(
    "div",
    { class: "flag" },
    h("h3", {}, "Seat " + f.echoSeat + " repeated " + f.echoedWords + " words that seat " + f.sourceSeat + " had just said"),
    h(
      "ul",
      {},
      f.examples.map((x) =>
        h("li", {}, "“" + x.text + "”, " + x.gapSeconds + " s after seat " + f.sourceSeat + " (at " + timeOfDay(x.saidAt) + ")")
      )
    )
  );
}

// The verification codes leave the laptop at the end of the exam (a file, mailed or printed).
// Each code is the hash of a student's whole log, so a later rewrite of the saved answers gives
// different codes, and the copy kept elsewhere shows it.
let lastView = null;
function saveCodes() {
  if (!lastView) return;
  const rows = lastView.seats
    .filter((s) => s.status === "submitted")
    .map((s) => [s.seat, s.roll, s.name || "", s.submittedAt || "", s.code].join("\t"));
  const text =
    "Apni Kalam verification codes\nRoom " + code + ": " + lastView.title + "\nSaved " + new Date().toISOString() +
    "\n\nSeat\tRoll\tName\tSubmitted at\tCode\n" + (rows.join("\n") || "(no seat has submitted yet)") + "\n";
  const link = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain" })), download: "codes-" + code + ".txt" });
  link.click();
  URL.revokeObjectURL(link.href);
}

function render(view) {
  lastView = view;
  $("pin-gate").hidden = true;
  $("room").hidden = false;
  $("live-chip").hidden = false;
  $("bar-title").textContent = view.title;
  $("bar-sub").textContent = (view.practice ? "Practice room " : "Room ") + view.code + " · Invigilator view";
  $("room-code").textContent = view.code;
  $("room-paper").textContent =
    view.title + " · " + view.questionCount + " questions · " + view.durationMinutes + " min + " + view.extraMinutes + " min extra time";
  $("room-tags").replaceChildren(
    h("span", { class: "chip" }, view.rosterSize ? "Class list: " + view.rosterSize + " students" : "No class list: any roll number can join"),
    h("span", { class: "chip" }, "Instructions: " + languageName(view.uiLang))
  );

  // The invigilator starts the exam: every seat waits until then, and all end at the same time.
  $("start-box").hidden = !view.together;
  if (view.together) {
    const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const ready = view.seats.filter((s) => s.status === "joined").length;
    $("start-room").hidden = Boolean(view.startedAt);
    $("start-status").textContent = view.startedAt
      ? "Started at " + time(view.startedAt) + ". Every seat ends at " + time(view.endsAt) + "."
      : ready + (ready === 1 ? " seat is" : " seats are") + " waiting at the instructions. Press Start when every student is seated.";
  }

  if (isNew && !render.pinShown) {
    render.pinShown = true;
    $("pin-value").textContent = pin;
    $("pin-box").hidden = false;
  }

  if (!render.linksDone) {
    render.linksDone = true;
    const url = new URL("exam.html", location.href);
    $("seat-url").textContent = url.host + url.pathname;
    $("seat-url").href = "exam.html";
    $("print-all").href = "script.html#room=" + view.code + "&all=1";
    // One link per seat, each with that seat's own key: enough for the class list, at least 4.
    const highest = Math.max(0, ...view.seats.map((s) => s.seat));
    showSeatLinks(Math.min(100, Math.max(4, view.rosterSize, highest)));
  }

  renderCalls(view);
  $("seats").replaceChildren(...view.seats.map(seatRow));
  $("empty").hidden = view.seats.length > 0;
  $("waiting-wrap").hidden = !view.waiting.length;
  $("waiting").replaceChildren(
    ...view.waiting.map((r) => h("li", {}, r.roll + (r.name ? " · " + r.name : "") + " · " + languageName(r.lang)))
  );
  $("flags").replaceChildren(
    ...(view.flags.length ? view.flags.map(flagCard) : [h("p", { class: "clear" }, "No copying pattern found.")])
  );
  $("updated").textContent = "Updated " + timeOfDay(view.serverNow) + ". Refreshes every 3 seconds.";
  firstRender = false;
}

$("pin-form").addEventListener("submit", (e) => {
  e.preventDefault();
  pin = $("pin-input").value.trim();
  remember("pin:" + code, pin);
  refresh();
});

$("pin-hide").addEventListener("click", () => {
  $("pin-box").hidden = true;
});

// Browsers only allow sound after a click, so the chime starts when the invigilator ticks the box.
$("chime").addEventListener("change", () => {
  if ($("chime").checked && !audio) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      $("chime").checked = false;
      return;
    }
  }
  if ($("chime").checked) chime();
});

refresh();

$("start-room").addEventListener("click", startRoom);
$("save-codes").addEventListener("click", saveCodes);
