import 'server-only';
import { createHash } from 'node:crypto';

// Crockford base32: no I, L, O or U, so references are easy to read out and type.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Enquiry reference, e.g. "ADL-7K3Q-9XWA".
 * Derived from the browser's idempotency key + email, so a retried submission gets the SAME
 * reference and the relay can recognise it as a duplicate instead of counting it twice.
 */
export function enquiryReference(idempotencyKey, email) {
  const digest = createHash('sha256').update(`${idempotencyKey}:${email}`).digest();
  let out = '';
  for (let i = 0; i < 8; i++) out += ALPHABET[digest[i] % 32];
  return `ADL-${out.slice(0, 4)}-${out.slice(4)}`;
}