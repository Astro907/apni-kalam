import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

// A stand-in for the voice service, so the tests need no key and no internet.
const requests = [];
const fakeMp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(64, 1)]);
const upstream = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw);
    requests.push({ path: req.url, key: req.headers["api-subscription-key"], body });
    if (body.text === "fail") {
      res.writeHead(500, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: { message: "boom" } }));
    }
    // Pretend the service still wants the older field name for this text.
    if (body.text === "rename me" && body.language_code) {
      res.writeHead(422, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: { message: "field required: target_language_code" } }));
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ request_id: "r1", audios: [fakeMp3.toString("base64")] }));
  });
});

let tts;
before(async () => {
  await new Promise((r) => upstream.listen(0, "127.0.0.1", r));
  process.env.TTS_API_KEY = "test-key";
  process.env.TTS_BASE_URL = "http://127.0.0.1:" + upstream.address().port;
  process.env.TTS_MAX_CHARS_PER_HOUR = "100";
  tts = await import("../lib/tts.js");
});
after(() => upstream.close());

test("asks for the student's language, in Indian voices, as mp3", async () => {
  const clip = await tts.synthesize("வணக்கம் மாணவர்களே", "ta", 1.2, 1000);
  assert.equal(clip.type, "audio/mpeg");
  assert.deepEqual(clip.audio, fakeMp3);
  const { path, key, body } = requests.at(-1);
  assert.equal(path, "/text-to-speech");
  assert.equal(key, "test-key");
  assert.equal(body.language_code, "ta-IN");
  assert.equal(body.model, "bulbul:v3");
  assert.equal(body.pace, 1.2);
  assert.equal(body.output_audio_codec, "mp3");
  assert.equal(body.speaker, undefined, "no speaker unless TTS_SPEAKER is set");
});

test("a sentence already spoken is not paid for again", async () => {
  const before = requests.length;
  await tts.synthesize("வணக்கம் மாணவர்களே", "ta", 1.2, 1000);
  assert.equal(requests.length, before);
});

test("adapts once if the service wants the older language field", async () => {
  const clip = await tts.synthesize("rename me", "hi", 1, 1000);
  assert.equal(clip.type, "audio/mpeg");
  const [first, second] = requests.slice(-2);
  assert.equal(first.body.language_code, "hi-IN");
  assert.equal(second.body.target_language_code, "hi-IN");
  assert.equal(second.body.language_code, undefined);
});

test("the hourly cost guard stops new text, then resets", async () => {
  const long = "x".repeat(80);
  await assert.rejects(() => tts.synthesize(long, "en", 1, 2000), (err) => err.status === 429);
  const clip = await tts.synthesize(long, "en", 1, 4_000_000);
  assert.equal(clip.type, "audio/mpeg");
});

test("a failing service is an error the seat can fall back from", async () => {
  await assert.rejects(() => tts.synthesize("fail", "en", 1, 4_000_000), /voice service returned 500/);
});

test("audio type comes from the bytes, not from what was asked for", () => {
  assert.equal(tts.audioType(Buffer.from("RIFF0000WAVE")), "audio/wav");
  assert.equal(tts.audioType(Buffer.from("ID3abc")), "audio/mpeg");
  assert.equal(tts.audioType(Buffer.from([0xff, 0xfb, 0x90, 0x00])), "audio/mpeg");
});
