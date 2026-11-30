import { test } from "node:test";
import assert from "node:assert/strict";
import { genesisHash, linkEvent, verifyChain, verificationCode } from "../lib/chain.js";

function build(sessionId, bodies) {
  const events = [];
  let prev = genesisHash(sessionId);
  for (const body of bodies) {
    const event = linkEvent(prev, body);
    events.push(event);
    prev = event.hash;
  }
  return events;
}

const bodies = [
  { i: 0, t: "2026-11-30T10:00:00.000Z", type: "start" },
  { i: 1, t: "2026-11-30T10:01:00.000Z", type: "dictate", q: "q1", text: "Rain water is collected.", via: "voice" },
  { i: 2, t: "2026-11-30T10:02:00.000Z", type: "dictate", q: "q1", text: "It recharges ground water.", via: "voice" },
];

test("an untouched log verifies", () => {
  const result = verifyChain("s1", build("s1", bodies));
  assert.equal(result.ok, true);
  assert.equal(result.count, 3);
});

test("changing one word breaks the log at that event", () => {
  const events = build("s1", bodies);
  events[1] = { ...events[1], text: "Rain water is wasted." };
  const result = verifyChain("s1", events);
  assert.equal(result.ok, false);
  assert.equal(result.brokenAt, 1);
});

test("removing an event breaks the log", () => {
  const events = build("s1", bodies);
  events.splice(1, 1);
  assert.equal(verifyChain("s1", events).brokenAt, 1);
});

test("reordering events breaks the log", () => {
  const events = build("s1", bodies);
  [events[1], events[2]] = [events[2], events[1]];
  assert.equal(verifyChain("s1", events).ok, false);
});

test("a log copied to another session does not verify", () => {
  assert.equal(verifyChain("s2", build("s1", bodies)).ok, false);
});

test("verification code is short and readable", () => {
  assert.equal(verificationCode("ab12cd34ef56" + "0".repeat(52)), "AB12-CD34-EF56");
  assert.equal(verificationCode(null), null);
});
