// Start page: a one-click practice room, the speech engine status line, and gentle motion.
import { api } from "./api.js";

const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("js");

// The server speech engine and the natural voice are optional. Without their keys the app
// still works: students use the browser's own speech engine and the laptop's own voices,
// and this line says so.
api("/api/health")
  .then((health) => {
    $("engine-status").textContent =
      (health.stt
        ? "Server speech engine: on (" + health.sttModel + "). "
        : "Server speech engine: off, because STT_API_KEY is not set. Students use the browser's own speech engine (Chrome or Edge). ") +
      (health.tts
        ? "Natural voice: on (" + health.ttsModel + ")."
        : "Natural voice: off, because TTS_API_KEY is not set. Seats use the best voice the laptop has.");
  })
  .catch(() => {});

async function practice(e) {
  const button = e.currentTarget;
  $("try-error").textContent = "";
  button.disabled = true;
  try {
    const { room, seat, key } = await api("/api/practice", { method: "POST", body: { paper: $("try-paper").value } });
    // One-key seat: the practice student is roll 1, so they only press Space, hear their seat, and press Space to start.
    // Papers set only in English answer in English. Every other paper asks the student which language,
    // and a language paper (Hindi, English...) already fixes its own answer language.
    const lang = ["cbse", "calculus"].includes($("try-paper").value) ? "&lang=en" : "";
    location.href = "exam.html#room=" + room + "&seat=" + seat + "&key=" + key + "&roll=1" + lang;
  } catch (err) {
    $("try-error").textContent = err.message;
    button.disabled = false;
    $("try-error").scrollIntoView({ block: "center" });
  }
}
$("try-student").addEventListener("click", practice);
$("try-student-2").addEventListener("click", practice);
$("try-student-3").addEventListener("click", practice);
// Coming back with the Back button, Chrome restores this page as it was left: with the button
// still disabled from the last click. Turn the buttons back on whenever the page is shown again.
window.addEventListener("pageshow", () => {
  for (const id of ["try-student", "try-student-2", "try-student-3"]) $(id).disabled = false;
});

// Header: transparent at the top, frosted once the page scrolls.
const head = $("site-head");
const onScroll = () => head.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Count the stat numbers up the first time they come into view.
function countUp(el) {
  const target = Number(el.dataset.count);
  if (reduceMotion || !target) return;
  const start = performance.now();
  const duration = 1200;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Sections fade up as they arrive. Without IntersectionObserver everything is simply shown.
const items = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && !reduceMotion) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        entry.target.querySelectorAll("[data-count]").forEach(countUp);
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
  );
  items.forEach((el) => observer.observe(el));
} else {
  items.forEach((el) => el.classList.add("in"));
}
