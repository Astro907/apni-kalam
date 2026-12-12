// Printable answer script, rebuilt from the event log.
// Opened by the student (with their session token) or by the invigilator (with the room PIN),
// one seat at a time or the whole room at once (#room=CODE&all=1), one script per printed page.
import { api, h, remember, timeOfDay } from "./api.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const token = params.get("t");
const room = (params.get("room") || "").toUpperCase();
const seat = params.get("seat");
const all = params.has("all");
const pin = params.get("pin") || remember("pin:" + room) || "";

function field(label, value) {
  return h("div", {}, h("span", {}, label), value || "-");
}

function questionBlock(s, q) {
  const heading = "Question " + q.number + (q.askedAs !== q.number ? " (heard as question " + q.askedAs + ")" : "");
  const facts = [q.marks ? q.marks + " marks" : null, q.answerType === "numerical" ? "numerical" : null, q.words + " words"]
    .filter(Boolean)
    .join(" · ");
  return h(
    "section",
    { class: "sq" },
    h("h2", {}, h("span", {}, heading), h("span", { class: "muted" }, facts)),
    h("p", { class: "qt", lang: s.paperLang }, q.text),
    // The data and constants the paper gave, so the examiner can check the working against them.
    q.given && q.given.length
      ? h("p", { class: "given", lang: s.paperLang }, h("span", { class: "muted" }, "Given: "), q.given.join(";  "))
      : null,
    h(
      "div",
      { class: q.answerType === "numerical" ? "ans steps" : "ans", lang: s.lang },
      q.paragraphs.length ? q.paragraphs.map((p) => h("p", {}, p)) : h("p", { class: "empty" }, "No answer.")
    )
  );
}

function integrityBlock(s) {
  const i = s.integrity;
  const flags = s.flags.length
    ? h(
        "div",
        {},
        h("p", { class: "bad" }, h("strong", {}, "Copying check: review needed")),
        h(
          "ul",
          {},
          s.flags.map((f) =>
            h(
              "li",
              {},
              "Seat " + f.echoSeat + " repeated " + f.echoedWords + " words said earlier at seat " + f.sourceSeat +
                ", for example “" + (f.examples[0] ? f.examples[0].text : "") + "”"
            )
          )
        )
      )
    : h("p", { class: "ok" }, "Copying check: no pattern found involving this seat.");

  return h(
    "section",
    { class: "integrity" },
    h("h2", {}, "Integrity record"),
    i.ok
      ? h("div", { class: "code-block" }, h("div", { class: "code-label" }, "Verification code"), h("div", { class: "vcode" }, i.code))
      : h("p", { class: "bad" }, h("strong", {}, "The event log is broken at event " + i.brokenAt + ". Do not accept this script.")),
    h(
      "p",
      {},
      i.ok ? "Log verified: " + i.events + " events, each chained to the one before. " : "",
      "Spoken lines: " + i.spoken + " · Typed lines: " + i.typed + " · Deleted lines: " + i.deletions + " · Lines changed or added later: " + (i.corrections || 0) +
        " · Noise near the seat: " + i.noise + " · Left the exam screen: " + i.leftScreen + " · Called the invigilator: " + i.calls
    ),
    flags,
    i.head ? h("p", { class: "hash" }, "Full hash: " + i.head) : null,
    h(
      "p",
      { class: "muted small" },
      "To check a paper copy later, open this seat in the invigilator view. The verification code there must match the code on the paper."
    )
  );
}

function scriptArticle(s) {
  const submitted = s.submittedAt
    ? timeOfDay(s.submittedAt) + (s.submitReason === "time" ? " (time over)" : " (by the student)")
    : "Not yet submitted";
  return h(
    "article",
    { class: "script" },
    h(
      "div",
      { class: "script-head" },
      h("div", {}, h("h1", {}, s.title), h("div", { class: "muted" }, "Answer script written by voice, rebuilt from the verified event log")),
      h("div", { class: "muted small" }, "Generated " + new Date(s.generatedAt).toLocaleString())
    ),
    h(
      "div",
      { class: "meta" },
      field("Room", s.room),
      field("Seat", String(s.seat)),
      field("Roll number", s.roll),
      field("Name", s.name),
      field("Answer language", s.langName),
      field("Time allowed", s.durationMinutes + " min + " + s.extraMinutes + " min extra"),
      field("Started", timeOfDay(s.startedAt)),
      field("Submitted", submitted),
      field("Total words", String(s.totalWords))
    ),
    s.questions.map((q) => questionBlock(s, q)),
    integrityBlock(s),
    h(
      "div",
      { class: "signs" },
      h("div", {}, "Invigilator signature and date"),
      h("div", {}, "Candidate signature or thumb mark"),
      h("div", {}, "Verification code, copied by the invigilator")
    )
  );
}

async function load() {
  try {
    let scripts;
    if (token) {
      $("back").href = "exam.html#t=" + encodeURIComponent(token);
      scripts = [await api("/api/me/script", { token })];
    } else if (room && all) {
      $("back").href = "invigilator.html#room=" + room;
      scripts = await api("/api/rooms/" + room + "/scripts", { pin });
      $("bar-title").textContent = "All answer scripts · Room " + room;
      $("bar-sub").textContent = scripts.length + " scripts, one per printed page";
      if (!scripts.length) throw new Error("No student has joined this room yet.");
    } else if (room && seat) {
      $("back").href = "invigilator.html#room=" + room;
      scripts = [await api("/api/rooms/" + room + "/seats/" + encodeURIComponent(seat) + "/script", { pin })];
    } else {
      throw new Error("Nothing to show. Open a script from the exam or from the invigilator view.");
    }
    if (scripts.length === 1) {
      $("bar-title").textContent = scripts[0].title;
      $("bar-sub").textContent = "Seat " + scripts[0].seat + " · Roll " + scripts[0].roll;
    }
    $("scripts").replaceChildren(...scripts.map(scriptArticle));
  } catch (err) {
    $("error").textContent = err.status === 403 ? err.message + " Open the room from the invigilator view first." : err.message;
  }
}

$("print").addEventListener("click", () => window.print());
load();
