import 'server-only';
import { appsScriptTransport } from './appsScript';
import { resendTransport } from './resend';
import { consoleTransport } from './console';

/**
 * The email provider is chosen with EMAIL_TRANSPORT. Every transport has the same contract,
 * so the form and the templates never change when the provider does:
 *
 *   deliver({ reference, internal, visitor, log }) → Promise<{
 *     internal: 'accepted' | 'failed',               // the record of the enquiry
 *     visitor:  'accepted' | 'failed' | 'skipped',   // confirmation to the visitor
 *     log:      'ok' | 'failed' | 'disabled',        // optional spreadsheet row
 *     duplicate?: boolean,                           // relay had already handled this ref
 *     error?: string,                                // short diagnostic, no personal data
 *   }>
 *
 *   internal = { subject, html, text, replyTo }         (to: the Adilicious inbox)
 *   visitor  = { to, subject, html, text } | null       (null = don't send)
 *   log      = { timestamp, reference, category, name, email, message }
 *
 * Transports must send `internal` first and must NOT send `visitor` if `internal` failed:
 * the visitor is only told "we received it" once the enquiry is actually recorded.
 * "accepted" means the provider accepted the message, not that it reached an inbox.
 */
export function getTransport() {
  const kind = (process.env.EMAIL_TRANSPORT || 'console').toLowerCase();
  switch (kind) {
    case 'apps-script':
      return appsScriptTransport();
    case 'resend':
      return resendTransport();
    case 'console':
      if (process.env.NODE_ENV === 'production' && process.env.ALLOW_CONSOLE_TRANSPORT !== '1') {
        return misconfigured('EMAIL_TRANSPORT is not set (console transport is disabled in production)');
      }
      return consoleTransport();
    default:
      return misconfigured(`Unknown EMAIL_TRANSPORT "${kind}"`);
  }
}

function misconfigured(reason) {
  return {
    name: 'misconfigured',
    configured: false,
    reason,
    async deliver() {
      return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: reason };
    },
  };
}