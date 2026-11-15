import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * Sends through a Google Apps Script web app deployed by the Adilicious Gmail account
 * (integrations/apps-script/Code.gs). The script sends with MailApp from that account and,
 * optionally, appends a row to the Google Sheet it's attached to.
 *
 * No Gmail password or OAuth token is stored anywhere: the account owner authorises the script
 * once in Google's own UI. The website only knows the web app URL and a shared signing secret.
 *
 * Request body: { v: 1, ts, payload: "<json string>", sig: hex(HMAC-SHA256(secret, ts + "." + payload)) }
 * (Apps Script can't read request headers, so the signature travels in the body.)
 */
export function appsScriptTransport() {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  const configured = Boolean(url && secret && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url));

  return {
    name: 'apps-script',
    configured,
    reason: configured ? null : 'APPS_SCRIPT_URL / APPS_SCRIPT_SECRET missing or malformed',

    async deliver({ reference, internal, visitor, log }) {
      if (!configured) return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: 'not_configured' };

      const payload = JSON.stringify({ reference, internal, visitor, log });
      const ts = Date.now();
      const sig = createHmac('sha256', secret).update(`${ts}.${payload}`, 'utf8').digest('hex');

      let res;
      try {
        // Apps Script answers with a 302 to googleusercontent.com; fetch follows it (as GET),
        // which is how Google serves the script's output.
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ v: 1, ts, payload, sig }),
          redirect: 'follow',
          signal: AbortSignal.timeout(25_000),
          cache: 'no-store',
        });
      } catch (err) {
        // Timeout or network error: the script may still have sent. Report failure; a retry
        // with the same reference is de-duplicated by the script, so nothing is sent twice.
        return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: `network:${err.name}` };
      }

      const raw = await res.text();
      let out;
      try {
        out = JSON.parse(raw);
      } catch {
        // An HTML page here usually means the deployment isn't public ("Anyone") or was deleted.
        const hint = /accounts\.google\.com|<html/i.test(raw) ? 'not_public_or_wrong_url' : 'bad_response';
        return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: `${hint}:${res.status}` };
      }

      if (!out.ok) {
        return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: `relay:${out.error ?? 'unknown'}` };
      }
      return {
        internal: out.internal === 'accepted' ? 'accepted' : 'failed',
        visitor: ['accepted', 'skipped'].includes(out.visitor) ? out.visitor : 'failed',
        log: ['ok', 'disabled'].includes(out.log) ? out.log : 'failed',
        duplicate: Boolean(out.duplicate),
        quotaRemaining: typeof out.quotaRemaining === 'number' ? out.quotaRemaining : undefined,
        error: out.error,
      };
    },
  };
}