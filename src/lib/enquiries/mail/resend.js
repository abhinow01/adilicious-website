import 'server-only';

/**
 * Optional alternative provider: Resend (https://resend.com), plain HTTPS, no SDK.
 * Use it if Apps Script quotas or a Workspace policy get in the way. It needs a domain you
 * control, verified in Resend (DNS records), e.g. EMAIL_FROM="Adilicious <hello@adilicious.co>".
 * There's no spreadsheet logging with this transport (log: 'disabled').
 */
export function resendTransport() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const inbox = process.env.ENQUIRY_INBOX;
  const configured = Boolean(key && from && inbox);

  async function send(message, idempotencyKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        reply_to: message.replyTo ? [message.replyTo] : undefined,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`resend:${res.status}`);
  }

  return {
    name: 'resend',
    configured,
    reason: configured ? null : 'RESEND_API_KEY / EMAIL_FROM / ENQUIRY_INBOX missing',

    async deliver({ reference, internal, visitor }) {
      if (!configured) return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: 'not_configured' };
      try {
        await send({ ...internal, to: inbox }, `${reference}-internal`);
      } catch (err) {
        return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: err.message };
      }
      if (!visitor) return { internal: 'accepted', visitor: 'skipped', log: 'disabled' };
      try {
        await send({ ...visitor, replyTo: inbox }, `${reference}-visitor`);
        return { internal: 'accepted', visitor: 'accepted', log: 'disabled' };
      } catch (err) {
        return { internal: 'accepted', visitor: 'failed', log: 'disabled', error: err.message };
      }
    },
  };
}