// Encrypts the saved data file, so a copied laptop disk does not show student names and answers.
// AES-256-GCM from Node's own crypto: it hides the text and also detects any change to the file.
// The key comes from DATA_KEY in .env (any long passphrase); it is hashed to the 32 bytes AES needs.
import crypto from "node:crypto";

const PREFIX = "AKENC1:"; // marks an encrypted file, so an older plain file can still be read once

const keyFrom = (passphrase) => crypto.createHash("sha256").update(passphrase).digest();

export const isSealed = (text) => text.startsWith(PREFIX);

export function seal(text, passphrase) {
  const iv = crypto.randomBytes(12); // a fresh nonce for every save
  const cipher = crypto.createCipheriv("aes-256-gcm", keyFrom(passphrase), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function unseal(text, passphrase) {
  const raw = Buffer.from(text.slice(PREFIX.length), "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyFrom(passphrase), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28)); // a wrong key or an edited file fails here
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}
