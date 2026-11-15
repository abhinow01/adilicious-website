import 'server-only';
import { createHash } from 'node:crypto';

// In-memory abuse controls and duplicate suppression.
//
// They live in the server process: exact on a single VPS process (`next start`), and
// best-effort on Vercel, where each serverless instance has its own memory. A second layer
// that works across instances is the de-duplication by enquiry reference inside the Apps
// Script relay. If abuse becomes a real problem, move these maps to Redis (e.g. Upstash) or
// add Cloudflare Turnstile; the call sites don't need to change.

const MINUTE = 60_000;

const windows = new Map(); // key -> timestamps[]

/** Sliding-window limiter. Returns true when the action is allowed (and records it). */
function hit(key, limit, windowMs) {
  const now = Date.now();
  const list = (windows.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    windows.set(key, list);
    return false;
  }
  list.push(now);
  windows.set(key, list);
  return true;
}

/** Per-IP limits on submissions: 5 per 10 minutes, 20 per day. */
export function allowSubmission(ip) {
  return hit(`ip10:${ip}`, 5, 10 * MINUTE) && hit(`ipday:${ip}`, 20, 24 * 60 * MINUTE);
}

/**
 * Per-recipient limit on confirmation emails: 3 per day per address. Beyond that the enquiry
 * is still recorded (internal notification), but no further confirmation is sent, so the
 * form can't be used to flood someone's inbox.
 */
export function allowConfirmation(email) {
  return hit(`confirm:${hash(email)}`, 3, 24 * 60 * MINUTE);
}

// ── Duplicate suppression ────────────────────────────────────────────────────
// The same submission (same idempotency key → same reference, or the same email + category +
// message within 10 minutes) returns the first result instead of sending again.

const DEDUPE_MS = 10 * MINUTE;
const recent = new Map(); // key -> { at, promise }

export function dedupe(keys, run) {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > DEDUPE_MS) recent.delete(k);

  for (const k of keys) {
    const hitEntry = recent.get(k);
    if (hitEntry) return { duplicate: true, promise: hitEntry.promise };
  }
  const forget = () => keys.forEach((k) => recent.delete(k));
  const promise = run().then(
    (result) => {
      // Failed deliveries are forgotten so the visitor can retry.
      if (!result.recorded) forget();
      return result;
    },
    (err) => {
      forget();
      throw err;
    },
  );
  for (const k of keys) recent.set(k, { at: now, promise });
  return { duplicate: false, promise };
}

export const hash = (value) => createHash('sha256').update(value).digest('hex');

// Periodic cleanup so the maps can't grow without bound on a long-running VPS process.
const sweep = setInterval(() => {
  const now = Date.now();
  for (const [k, list] of windows) {
    const keep = list.filter((t) => now - t < 24 * 60 * MINUTE);
    if (keep.length) windows.set(k, keep);
    else windows.delete(k);
  }
}, 30 * MINUTE);
sweep.unref?.();

/** Client IP: X-Real-IP (set by nginx and Vercel), else the last X-Forwarded-For hop. */
export function clientIp(headers) {
  const real = headers.get('x-real-ip');
  if (real) return real.trim();
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',').at(-1).trim();
  return 'unknown';
}