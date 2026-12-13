// "Set up an exam room": the teacher's paper, class list and instruction language.
import { api, h, remember } from "./api.js";
import { LANGUAGES } from "./languages.js";

const $ = (id) => document.getElementById(id);
const picked = (name) => document.querySelector('input[name="' + name + '"]:checked').value;

$("f-paper-lang").replaceChildren(
  ...LANGUAGES.map((l) => h("option", { value: l.code }, l.name + (l.native !== l.name ? " · " + l.native : "")))
);

// Compensatory time: 20 minutes for every hour, as in the government guidelines for written exams,
// rounded up to the next 5 minutes. Same formula as compensatoryMinutes() on the server.
function showExtra() {
  const minutes = Number($("f-duration").value);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 300) {
    $("f-extra").textContent = "Enter a whole number of minutes, from 5 to 300.";
    return;
  }
  const extra = Math.max(5, Math.ceil((minutes * 20) / 60 / 5) * 5);
  $("f-extra").textContent =
    "Each student gets " + minutes + " + " + extra + " minutes. The extra time is added automatically, and the server clock decides when time is up.";
}

function showPaperChoice() {
  const own = picked("paper") === "own";
  $("own-paper").hidden = !own;
  $("demo-pick").hidden = own;
  if (own) $("f-paper").focus();
}

function openRoom(code, pin, isNew) {
  const stored = remember("pin:" + code, pin);
  // If the browser blocks storage, carry the PIN in the address fragment, which is never sent to the server.
  location.href = "invigilator.html#room=" + code + (isNew ? "&new=1" : "") + (stored ? "" : "&pin=" + pin);
}

// A paper uploaded as a text file goes into the box, so the teacher can check and edit it.
$("f-paper-file").addEventListener("change", async () => {
  const file = $("f-paper-file").files[0];
  $("form-error").textContent = "";
  if (!file) return;
  if (file.size > 400 * 1024) {
    $("form-error").textContent = "That file is too large for a question paper (at most 400 KB of text).";
    return;
  }
  $("f-paper").value = await file.text();
  // An uploaded paper is the teacher's own paper: switch to it and show how it is read.
  document.querySelector('input[name="paper"][value="own"]').checked = true;
  showPaperChoice();
  checkPaper();
});

// Shows each question as the seats will get it: its text, what is read aloud, its type and its data.
async function checkPaper() {
  const error = $("form-error");
  error.textContent = "";
  try {
    const paper = await api("/api/paper-preview", {
      method: "POST",
      body: { paperText: $("f-paper").value, paperLang: $("f-paper-lang").value, title: $("f-title").value.trim() },
    });
    const lang = paper.languages[0];
    const numerical = paper.questions.filter((q) => q.answerType === "numerical").length;
    const given = paper.questions.reduce((n, q) => n + (q.given ? q.given.length : 0), 0);
    $("f-preview-sum").textContent =
      paper.questions.length + " questions, " + numerical + " numerical, " + given + " given values or constants.";
    $("f-preview").replaceChildren(
      ...paper.questions.map((q) =>
        h(
          "li",
          { lang },
          q.text[lang],
          q.marks ? " [" + q.marks + "]" : "",
          h("span", { class: "sub" }, "Answer: " + q.answerType),
          q.spoken ? h("span", { class: "sub" }, "Read aloud as: " + q.spoken[lang]) : null,
          ...(q.given || []).map((g) => h("span", { class: "sub" }, (g.kind === "constant" ? "Constant: " : "Given: ") + g.text + " (said: " + g.spoken + ")"))
        )
      )
    );
    $("f-preview-wrap").hidden = false;
  } catch (err) {
    $("f-preview-wrap").hidden = true;
    error.textContent = err.message;
  }
}
$("f-check").addEventListener("click", checkPaper);

$("f-duration").addEventListener("input", showExtra);
document.querySelectorAll('input[name="paper"]').forEach((el) => el.addEventListener("change", showPaperChoice));

$("room-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = $("form-error");
  error.textContent = "";
  const own = picked("paper") === "own";
  if (own && !$("f-paper").value.trim()) {
    error.textContent = "Paste at least one question, or choose the demo paper.";
    $("f-paper").focus();
    return;
  }
  const body = {
    title: $("f-title").value.trim(),
    durationMinutes: $("f-duration").value.trim(),
    uiLang: picked("ui"),
    paperText: own ? $("f-paper").value : "",
    paperLang: $("f-paper-lang").value,
    languagePaper: own && $("f-language-paper").checked,
    demo: own ? "" : $("f-demo").value,
    rosterText: $("f-roster").value,
    together: $("f-together").checked,
  };
  const button = $("create");
  button.disabled = true;
  try {
    const room = await api("/api/rooms", { method: "POST", body });
    openRoom(room.code, room.pin, true);
  } catch (err) {
    error.textContent = err.message;
    button.disabled = false;
  }
});

$("open-form").addEventListener("submit", (e) => {
  e.preventDefault();
  openRoom($("open-room").value.trim().toUpperCase(), $("open-pin").value.trim(), false);
});

showExtra();
