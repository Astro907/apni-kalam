// Per-address limits, so one laptop (or one script) cannot flood the server, fill the room cap,
// or lock the real invigilator out by guessing PINs.
// A fixed window: each address gets `max` hits per `windowMs`; the count resets when the window ends.
// Addresses come from the TCP connection, never from a header a client can write.

export class RateLimiter {
  constructor({ max, windowMs, now = () => Date.now(), maxKeys = 50000 }) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
    this.maxKeys = maxKeys;
    this.hits = new Map(); // key -> { count, resetAt }
  }

  // Counts one hit. Returns true while the key is under its limit.
  take(key) {
    const now = this.now();
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && this.hits.size >= this.maxKeys) this.sweep(now);
      entry = { count: 0, resetAt: now + this.windowMs };
      this.hits.set(key, entry);
    }
    entry.count += 1;
    return entry.count <= this.max;
  }

  // True if the key is already over its limit, without counting a hit (used to check before a PIN is tried).
  blocked(key) {
    const entry = this.hits.get(key);
    return Boolean(entry && entry.resetAt > this.now() && entry.count >= this.max);
  }

  // Seconds until the key's window ends, for the Retry-After header.
  retryAfter(key) {
    const entry = this.hits.get(key);
    return entry ? Math.max(1, Math.ceil((entry.resetAt - this.now()) / 1000)) : 1;
  }

  // Drops finished windows so memory stays bounded. If every entry is still live, the oldest go.
  sweep(now = this.now()) {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
    while (this.hits.size >= this.maxKeys) this.hits.delete(this.hits.keys().next().value);
  }
}
