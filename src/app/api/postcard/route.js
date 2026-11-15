import { allowSubmission, clientIp } from '@/lib/enquiries/guards';
import { submitEnquiry } from '@/lib/enquiries/submit';
import { spamReason, validateEnquiry } from '@/lib/enquiries/validate';

// Receives postcards from the "come say hello" form.
// Flow: size check → honeypot/time trap → rate limit → validation → spam heuristics →
// internal notification (the record) → visitor confirmation → optional spreadsheet row.
//
// Response: { ok, reference?, confirmation?: 'sent'|'failed'|'skipped', error?, fields? }
//   200 ok:true    the enquiry is recorded (internal notification accepted by the provider)
//   4xx ok:false   the request was rejected; nothing was sent
//   502/503        the enquiry could NOT be recorded; the visitor should try again

export const maxDuration = 30; // seconds (used by Vercel; ignored by `next start`)

const MAX_BODY_BYTES = 16 * 1024;
const MIN_FILL_MS = 3000; // humans don't write a postcard in under 3 seconds

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: 'too_large' }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  // Bots: honeypot filled in, or "written" faster than a human could. Pretend it worked,
  // so they learn nothing, but send nothing.
  const elapsed = Number(body?.elapsedMs);
  if (body?.company || (Number.isFinite(elapsed) && elapsed < MIN_FILL_MS)) {
    console.info('[enquiry] dropped: bot trap');
    return json({ ok: true, reference: null, confirmation: 'skipped' });
  }

  if (!allowSubmission(clientIp(request.headers))) {
    return json({ ok: false, error: 'rate_limited' }, 429);
  }

  const result = validateEnquiry(body);
  if (!result.ok) return json({ ok: false, error: 'invalid', fields: result.errors }, 422);

  const spam = spamReason(result.data);
  if (spam) {
    console.info(`[enquiry] rejected: ${spam}`);
    return json({ ok: false, error: 'rejected' }, 422);
  }

  let outcome;
  try {
    outcome = await submitEnquiry(result.data);
  } catch (err) {
    console.error('[enquiry] unexpected error', err?.name, err?.message);
    return json({ ok: false, error: 'server_error' }, 500);
  }

  if (!outcome.recorded) return json({ ok: false, error: 'delivery_failed' }, 502);
  return json({ ok: true, reference: outcome.reference, confirmation: outcome.confirmation });
}