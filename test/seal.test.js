import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Store } from "../lib/store.js";

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ak-")), "store.json");

test("with DATA_KEY the data file holds no readable names and reopens with the key", () => {
  const file = tmpFile();
  const a = new Store({ file, dataKey: "test passphrase" });
  const room = a.createRoom({ title: "T", questions: [{ text: "Q1", marks: 1 }], students: "1, Kavya Raman, en" });
  a.flush();
  const raw = fs.readFileSync(file, "utf8");
  assert.ok(raw.startsWith("AKENC1:"));
  assert.ok(!raw.includes("Kavya"));
  const b = new Store({ file, dataKey: "test passphrase" });
  assert.ok(b.rooms[room.code]);
});

test("an encrypted file refuses to open without the key or with a wrong one", () => {
  const file = tmpFile();
  const a = new Store({ file, dataKey: "right" });
  a.createRoom({ title: "T", questions: [{ text: "Q1", marks: 1 }] });
  a.flush();
  assert.throws(() => new Store({ file }));
  assert.throws(() => new Store({ file, dataKey: "wrong" }));
});

test("an old plain file still opens, and is encrypted on the next save", () => {
  const file = tmpFile();
  const a = new Store({ file });
  const room = a.createRoom({ title: "T", questions: [{ text: "Q1", marks: 1 }] });
  a.flush();
  const b = new Store({ file, dataKey: "k" });
  assert.ok(b.rooms[room.code]);
  b.flush();
  assert.ok(fs.readFileSync(file, "utf8").startsWith("AKENC1:"));
});
