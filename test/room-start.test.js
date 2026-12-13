import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../lib/store.js";

// A room the invigilator starts: seats wait, then all run on one clock and end together.
test("the invigilator starts the exam for every seat, and every seat ends at the same time", () => {
  let now = Date.parse("2026-12-13T10:00:00Z");
  const store = new Store({ now: () => now });
  const { code } = store.createRoom({ demo: "maths", together: true });
  const room = store.room(code);
  const sit = (n) => store.sessionForToken(store.join({ room: code, seat: n, key: store.seatKey(code, n), roll: String(100 + n), lang: "en" }).token);

  const a = sit(1);
  assert.equal(store.candidateView(a).waitingForStart, true);
  assert.throws(() => store.apply(a, { type: "start" }), /not started/, "a student cannot start before the invigilator");

  now += 60000;
  store.startRoom(room);
  assert.ok(a.startedAt, "a waiting seat starts when the invigilator starts");
  assert.equal(a.endsAt, room.endsAt);
  assert.equal(store.candidateView(a).waitingForStart, false);
  assert.equal(a.events.at(-1).by, "invigilator", "the log says who started it");

  now += 5 * 60000; // a student who sits down 5 minutes late
  const b = sit(2);
  store.apply(b, { type: "start" });
  assert.equal(b.endsAt, a.endsAt, "a late seat gets no extra time");
});

test("rooms without the setting, and practice rooms, still start on their own", () => {
  const store = new Store();
  const { code } = store.createRoom({ demo: "maths" });
  const s = store.sessionForToken(store.join({ room: code, seat: 1, key: store.seatKey(code, 1), roll: "101", lang: "en" }).token);
  store.apply(s, { type: "start" });
  assert.ok(s.startedAt);
  assert.throws(() => store.startRoom(store.room(code)), /start on their own/);
});
