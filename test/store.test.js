import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, seatOrder } from "../lib/store.js";

function fakeClock() {
  let t = Date.UTC(2026, 10, 30, 10, 0, 0);
  const now = () => t;
  now.advance = (ms) => (t += ms);
  return now;
}

function setup() {
  const now = fakeClock();
  const store = new Store({ now });
  const { code, pin } = store.createRoom();
  return { now, store, code, pin };
}

test("neighbouring seats never hear the questions in the same order", () => {
  const ids = ["q1", "q2", "q3", "q4", "q5"];
  for (const code of ["ABC234", "ZZZ999", "KQ7M2P"]) {
    for (let seat = 1; seat <= 10; seat++) {
      assert.notDeepEqual(seatOrder(ids, code, seat), seatOrder(ids, code, seat + 1), code + " seat " + seat);
    }
  }
});

test("a full exam: the script is rebuilt from the log", () => {
  const { store, code, pin } = setup();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.match(pin, /^\d{6}$/);
  const { token } = store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "R101", name: "Priya", lang: "en" });
  const s = store.sessionForToken(token);

  assert.equal(store.candidateView(s).questions.length, 0, "questions stay hidden before the start");
  store.apply(s, { type: "start" });
  assert.equal(store.candidateView(s).questions.length, 5);
  assert.equal(Date.parse(s.endsAt) - Date.parse(s.startedAt), 80 * 60000, "60 minutes plus 20 compensatory");

  const q = s.order[0];
  store.apply(s, { type: "dictate", q, text: "Rain water is collected." });
  store.apply(s, { type: "para", q });
  store.apply(s, { type: "dictate", q, text: "It is wrong." });
  store.apply(s, { type: "delete", q });
  store.apply(s, { type: "dictate", q, text: "It recharges ground water." });

  const script = store.scriptView(s);
  const answer = script.questions.find((x) => x.askedAs === 1);
  assert.deepEqual(answer.paragraphs, ["Rain water is collected.", "It recharges ground water."]);
  assert.equal(script.integrity.ok, true);
  assert.equal(script.integrity.deletions, 1);
  assert.match(script.integrity.code, /^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);

  store.apply(s, { type: "submit" });
  assert.throws(() => store.apply(s, { type: "dictate", q, text: "late" }), /already submitted/);
});

test("the server clock ends the exam, whatever the device says", () => {
  const { now, store, code } = setup();
  const { token } = store.join({ room: code, seat: 2, key: store.seatKey(code, 2), roll: "R102" });
  const s = store.sessionForToken(token);
  store.apply(s, { type: "start" });
  now.advance(81 * 60000);
  assert.throws(() => store.apply(s, { type: "dictate", q: s.order[0], text: "too late" }), /Time is over/);
  assert.equal(s.submitReason, "time");
});

test("wrong PINs lock the room for a minute", () => {
  const { now, store, code, pin } = setup();
  const wrong = pin === "000000" ? "111111" : "000000";
  for (let i = 0; i < 8; i++) assert.throws(() => store.checkPin(code, wrong), /Wrong PIN/);
  assert.throws(() => store.checkPin(code, pin), /Too many/);
  now.advance(61000);
  assert.equal(store.checkPin(code, pin).code, code);
});

test("seats and roll numbers cannot be taken twice; rejoining cuts off the old device", () => {
  const { store, code } = setup();
  const first = store.join({ room: code, seat: 3, key: store.seatKey(code, 3), roll: "R1" });
  assert.throws(() => store.join({ room: code, seat: 3, key: store.seatKey(code, 3), roll: "R2" }), /already taken/);
  assert.throws(() => store.join({ room: code, seat: 4, key: store.seatKey(code, 4), roll: "R1" }), /already logged in at another seat/);
  const again = store.join({ room: code, seat: 3, key: store.seatKey(code, 3), roll: "R1" });
  assert.notEqual(again.token, first.token);
  assert.throws(() => store.sessionForToken(first.token), /not found/);
  assert.equal(store.sessionForToken(again.token).seat, 3);
});

test("the room view flags copying between seats", () => {
  const { now, store, code, pin } = setup();
  const a = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "A1" }).token);
  const b = store.sessionForToken(store.join({ room: code, seat: 2, key: store.seatKey(code, 2), roll: "B2" }).token);
  store.apply(a, { type: "start" });
  store.apply(b, { type: "start" });
  const line = "Photosynthesis is how green plants use sunlight water and carbon dioxide to make their own food.";
  store.apply(a, { type: "dictate", q: a.order[0], text: line });
  now.advance(35000);
  store.apply(b, { type: "dictate", q: b.order[0], text: line });
  const flags = store.roomView(store.checkPin(code, pin)).flags;
  assert.equal(flags.length, 1);
  assert.equal(flags[0].sourceSeat, 1);
  assert.equal(flags[0].echoSeat, 2);
});

test("editing the stored log afterwards is detected", () => {
  const { store, code } = setup();
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "R1" }).token);
  store.apply(s, { type: "start" });
  store.apply(s, { type: "dictate", q: s.order[0], text: "Original words." });
  s.events[s.events.length - 1].text = "Changed words.";
  const script = store.scriptView(s);
  assert.equal(script.integrity.ok, false);
  assert.equal(script.integrity.code, null);
});
