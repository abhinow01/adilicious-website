import 'server-only';
import { CATEGORY_IDS, LIMITS } from './categories';

// Server-side validation. Everything from the browser is untrusted: the category must be a
// known id, text is normalised, and nothing the visitor typed can reach an email header.

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Control characters except tab/newline; zero-width and bidi-override characters.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;

const oneLine = (v) => String(v ?? '').replace(CONTROL, '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
const multiLine = (v) =>
  String(v ?? '')
    .replace(CONTROL, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();

/**
 * @returns {{ ok: true, data: object } | { ok: false, errors: Record<string, string> }}
 */
export function validateEnquiry(body) {
  const name = oneLine(body?.name);
  const email = oneLine(body?.email).toLowerCase();
  const message = multiLine(body?.message);
  const category = String(body?.category ?? '');
  const idempotencyKey = String(body?.idempotencyKey ?? '');

  const errors = {};
  if (!name) errors.name = 'required';
  else if (name.length > LIMITS.name) errors.name = 'too_long';

  if (!email) errors.email = 'required';
  else if (email.length > LIMITS.email || !EMAIL.test(email)) errors.email = 'invalid';

  if (!message) errors.message = 'required';
  else if (message.length > LIMITS.message) errors.message = 'too_long';

  if (!CATEGORY_IDS.has(category)) errors.category = 'invalid';
  if (!UUID.test(idempotencyKey)) errors.idempotencyKey = 'invalid';

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { name, email, message, category, idempotencyKey } };
}

/**
 * First name for the confirmation email greeting. Only letters, marks, apostrophes and hyphens
 * survive, so the field can't be used to inject links or text into someone else's inbox.
 */
export function safeFirstName(name) {
  const first = name.split(' ')[0] ?? '';
  const clean = first.replace(/[^\p{L}\p{M}'’-]/gu, '').slice(0, 30);
  return clean.length >= 1 ? clean : 'there';
}

/** Rough spam heuristics. Returns a reason string, or null when the message looks normal. */
export function spamReason({ name, message }) {
  const links = (message.match(/https?:\/\/|www\./gi) ?? []).length;
  if (links > 3) return 'too_many_links';
  if (/https?:\/\/|www\./i.test(name)) return 'link_in_name';
  if (/\[url=|<a\s+href/i.test(message)) return 'markup_links';
  return null;
}