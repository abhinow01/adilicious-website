import 'server-only';
import { allowConfirmation, dedupe, hash } from './guards';
import { getTransport } from './mail';
import { enquiryReference } from './reference';
import { renderInternalEmail } from './templates/internal';
import { renderVisitorEmail } from './templates/visitor';
import { safeFirstName } from './validate';

/**
 * Turns a validated postcard into: internal notification (the record) → visitor confirmation →
 * optional spreadsheet row. Returns what actually happened; nothing is reported as sent unless
 * the provider accepted it.
 *
 * @returns {Promise<{ recorded: boolean, reference: string, confirmation: 'sent'|'failed'|'skipped', duplicate: boolean }>}
 */
export function submitEnquiry({ name, email, message, category, idempotencyKey }) {
  const reference = enquiryReference(idempotencyKey, email);
  const contentKey = `content:${hash(`${email}|${category}|${message}`)}`;

  const { duplicate, promise } = dedupe([`ref:${reference}`, contentKey], () =>
    deliver({ name, email, message, category, reference }),
  );
  return promise.then((result) => ({ ...result, duplicate: duplicate || result.duplicate }));
}

async function deliver({ name, email, message, category, reference }) {
  const receivedAt = new Date().toISOString();
  const transport = getTransport();
  if (!transport.configured) {
    console.error(`[enquiry] ${reference} not sent: ${transport.reason}`);
    return { recorded: false, reference, confirmation: 'skipped', duplicate: false };
  }

  const firstName = safeFirstName(name);
  const visitorEmail = renderVisitorEmail({ category, firstName, email, reference, receivedAt });
  const internalEmail = renderInternalEmail({
    category,
    name,
    email,
    message,
    reference,
    receivedAt,
    followUpIncluded: visitorEmail.followUpIncluded,
  });

  const sendConfirmation = allowConfirmation(email);

  const started = Date.now();
  const outcome = await transport.deliver({
    reference,
    internal: { subject: internalEmail.subject, html: internalEmail.html, text: internalEmail.text, replyTo: email },
    visitor: sendConfirmation
      ? { to: email, subject: visitorEmail.subject, html: visitorEmail.html, text: visitorEmail.text }
      : null,
    log: { timestamp: receivedAt, reference, category, name, email, message },
  });

  // Diagnostics: statuses, timings and the reference only. No names, addresses or messages.
  const line = `[enquiry] ${reference} category=${category} via=${transport.name} internal=${outcome.internal} visitor=${outcome.visitor} log=${outcome.log}${
    outcome.duplicate ? ' duplicate=yes' : ''
  }${outcome.quotaRemaining !== undefined ? ` quota=${outcome.quotaRemaining}` : ''} ms=${Date.now() - started}${outcome.error ? ` error=${outcome.error}` : ''}`;
  (outcome.internal === 'accepted' && outcome.visitor !== 'failed' && outcome.log !== 'failed' ? console.info : console.error)(line);
  if (outcome.quotaRemaining !== undefined && outcome.quotaRemaining < 20) {
    console.warn(`[enquiry] daily email quota is low: ${outcome.quotaRemaining} recipients left`);
  }

  return {
    recorded: outcome.internal === 'accepted',
    reference,
    confirmation:
      outcome.internal !== 'accepted' ? 'skipped' : outcome.visitor === 'accepted' ? 'sent' : outcome.visitor,
    duplicate: Boolean(outcome.duplicate),
  };
}