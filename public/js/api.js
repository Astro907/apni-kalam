// Small helpers shared by every page.

export async function api(path, { method = "GET", body, token, pin, raw, contentType } = {}) {
  const headers = {};
  if (token) headers["X-Session-Token"] = token;
  if (pin) headers["X-Room-Pin"] = pin;
  let payload;
  if (raw !== undefined) {
    payload = raw;
    headers["Content-Type"] = contentType || "application/octet-stream";
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers["Content-Type"] = "application/json";
  }
  let res;
  try {
    res = await fetch(path, { method, headers, body: payload });
  } catch {
    const err = new Error("Cannot reach the exam server. Check the connection.");
    err.status = 0;
    throw err;
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const err = new Error(data.error || "Request failed (" + res.status + ").");
    err.status = res.status;
    throw err;
  }
  return data;
}

// sessionStorage can be blocked (private mode, strict settings). Never let that break the page.
export function remember(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
    return true;
  } catch {
    return value === undefined ? null : false;
  }
}

export function loadSettings(key, defaults) {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* settings are a convenience only */
  }
}

// Builds DOM nodes. Strings always become text nodes, never HTML.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function clock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return (hours ? hours + ":" + pad(minutes) : String(minutes)) + ":" + pad(seconds);
}

export function timeOfDay(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function spokenDuration(ms, lang) {
  const minutesLeft = Math.ceil(Math.max(0, ms) / 60000);
  if (ms < 60000) {
    return { hi: "एक मिनट से कम", mr: "एका मिनिटापेक्षा कमी", kn: "ಒಂದು ನಿಮಿಷಕ್ಕಿಂತ ಕಡಿಮೆ", ta: "ஒரு நிமிடத்துக்கும் குறைவு" }[lang] || "less than a minute";
  }
  const hours = Math.floor(minutesLeft / 60);
  const minutes = minutesLeft % 60;
  if (lang === "hi") {
    return [hours ? hours + " घंटा" : "", minutes ? minutes + " मिनट" : ""].filter(Boolean).join(" ");
  }
  if (lang === "mr") {
    return [hours ? hours + " तास" : "", minutes ? minutes + (minutes === 1 ? " मिनिट" : " मिनिटे") : ""].filter(Boolean).join(" ");
  }
  if (lang === "kn") {
    return [hours ? hours + " ಗಂಟೆ" : "", minutes ? minutes + " ನಿಮಿಷ" : ""].filter(Boolean).join(" ");
  }
  if (lang === "ta") {
    return [hours ? hours + " மணி" : "", minutes ? minutes + " நிமிடம்" : ""].filter(Boolean).join(" ");
  }
  const part = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  return [hours ? part(hours, "hour") : "", minutes ? part(minutes, "minute") : ""].filter(Boolean).join(" ");
}

export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => (values[key] === undefined ? "" : values[key]));
}
