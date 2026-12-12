// The fixes from attacking our own build: seat keys, per-address PIN locks, the practice cap, rate limits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../lib/store.js";
import { RateLimiter } from "../lib/ratelimit.js";

function fakeClock() {
  let t = Date.UTC(2026, 11, 12, 10, 0, 0);
  const now = () => t;
  now.advance = (ms) => (t += ms);
  return now;
}

test("the room code alone cannot log anyone in: each seat needs its own key", () => {
  const store = new Store();
  const { code } = store.createRoom();
  const key1 = store.seatKey(code, 1);
  assert.match(key1, /^[A-Z2-9]{8}$/);
  assert.notEqual(key1, store.seatKey(code, 2), "every seat has a different key");
  assert.throws(() => store.join({ room: code, seat: 1, roll: "R1" }), /link is not valid/);
  assert.throws(() => store.join({ room: code, seat: 1, key: "AAAAAAAA", roll: "R1" }), /link is not valid/);
  assert.throws(() => store.join({ room: code, seat: 1, key: store.seatKey(code, 2), roll: "R1" }), /link is not valid/);
  assert.ok(store.join({ room: code, seat: 1, key: key1.toLowerCase(), roll: "R1" }).token, "typed in lower case is fine");
  const other = store.createRoom().code;
  assert.notEqual(store.seatKey(other, 1), key1, "rooms have different keys for the same seat number");
});

test("a seat-taking attempt reveals nothing and a real rejoin shows on the dashboard", () => {
  const store = new Store();
  const { code, pin } = store.createRoom();
  const join = (seat, roll) => store.join({ room: code, seat, key: store.seatKey(code, seat), roll });
  join(3, "R1");
  assert.throws(() => join(4, "R1"), (err) => !/3/.test(err.message) && /another seat/.test(err.message));
  assert.throws(() => join(3, "R2"), (err) => !/R1/.test(err.message) && /already taken/.test(err.message));
  join(3, "R1");
  const seat = store.roomView(store.checkPin(code, pin)).seats.find((s) => s.seat === 3);
  assert.equal(seat.rejoins, 1);
});

test("wrong PINs lock out only the computer that guessed them", () => {
  const now = fakeClock();
  const store = new Store({ now });
  const { code, pin } = store.createRoom();
  const wrong = pin === "000000" ? "111111" : "000000";
  for (let i = 0; i < 8; i++) assert.throws(() => store.checkPin(code, wrong, "10.0.0.66"), /Wrong PIN/);
  assert.throws(() => store.checkPin(code, pin, "10.0.0.66"), /Too many/);
  assert.equal(store.checkPin(code, pin, "10.0.0.5").code, code, "the real invigilator still gets in");
  now.advance(61000);
  assert.throws(() => store.checkPin(code, wrong, "10.0.0.66"), /Wrong PIN/, "the lock ends after a minute");
});

test("practice rooms have their own cap, so they can never block a teacher", () => {
  const store = new Store();
  for (let i = 0; i < 300; i++) store.createRoom({ practice: true });
  assert.throws(() => store.createRoom({ practice: true }), /practice rooms/);
  assert.match(store.createRoom({}).code, /^[A-Z2-9]{6}$/);
});

test("the rate limiter counts per address and resets after its window", () => {
  const now = fakeClock();
  const limiter = new RateLimiter({ max: 3, windowMs: 60000, now });
  assert.deepEqual([1, 2, 3, 4].map(() => limiter.take("a")), [true, true, true, false]);
  assert.equal(limiter.take("b"), true, "another address has its own count");
  assert.equal(limiter.retryAfter("a"), 60);
  now.advance(60001);
  assert.equal(limiter.take("a"), true);
});

test("the rate limiter keeps its memory bounded", () => {
  const limiter = new RateLimiter({ max: 5, windowMs: 60000, maxKeys: 100 });
  for (let i = 0; i < 1000; i++) limiter.take("addr" + i);
  assert.ok(limiter.hits.size <= 100);
});

test("the PIN is stored salted and slow-hashed, and old rooms are upgraded on first use", async () => {
  const { sha256 } = await import("../lib/chain.js");
  const store = new Store();
  const a = store.createRoom();
  const b = store.createRoom();
  const stored = store.room(a.code).pinHash;
  assert.match(stored, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.ok(!stored.includes(a.pin));
  assert.notEqual(store.room(a.code).pinHash.split("$")[1], store.room(b.code).pinHash.split("$")[1], "each room has its own salt");
  assert.equal(store.checkPin(a.code, a.pin).code, a.code);
  assert.equal(store.checkPin(a.code, a.pin).code, a.code, "the quick repeat check works");
  // A room saved by the old version keeps working and is upgraded.
  store.room(b.code).pinHash = sha256("pin/" + b.code + "/" + b.pin);
  store.pinSeen.clear();
  assert.equal(store.checkPin(b.code, b.pin).code, b.code);
  assert.match(store.room(b.code).pinHash, /^scrypt\$/);
  // A practice room has no PIN, so its live view never opens.
  const p = store.createRoom({ practice: true });
  assert.equal(p.pin, null);
  assert.throws(() => store.checkPin(p.code, ""), /Wrong PIN/);
});
