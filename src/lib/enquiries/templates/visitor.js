import 'server-only';
import { categoryLabel } from '../categories';
import { ENQUIRY_CONFIG, followUpLink } from '../config';
import { VISITOR_COPY } from './copy';
import { BRAND, brandFooter, brandHeader, button, documentShell, esc, siteUrl } from './layout';

const ABUSE_NOTE =
  'You received this one-off email because this address was used to send a postcard on our website. ' +
  'If that wasn’t you, you can ignore it. We won’t add you to any mailing list.';

/**
 * Confirmation email to the visitor.
 *
 * On purpose, it does NOT repeat the visitor's message: anyone can type any address into a
 * public form, and echoing free text would let strangers use this form to send their words
 * to someone else's inbox. Only a sanitised first name and the enquiry reference are included.
 *
 * @returns {{subject: string, html: string, text: string, followUpIncluded: boolean}}
 */
export function renderVisitorEmail({ category, firstName, email, reference, receivedAt }) {
  const copy = VISITOR_COPY[category];
  const subject = ENQUIRY_CONFIG[category].visitorSubject;
  const form = followUpLink(category, { name: firstName === 'there' ? '' : firstName, email, reference });
  const fill = (s) => s.replace('{name}', firstName);

  const paragraphs = [
    ...copy.intro,
    ...(form ? [form.intro, ...copy.withForm] : copy.withoutForm),
    ...copy.outro,
  ]
    .filter(Boolean)
    .map(fill);

  // The button goes after the paragraph that introduces it.
  const buttonAfter = form ? copy.intro.length : -1;
  const date = formatDate(receivedAt);

  const p = (text) =>
    `<p style="margin:0 0 16px 0;font-family:${BRAND.sans};font-size:16px;line-height:25px;color:${BRAND.ink};">${esc(text)}</p>`;

  const body = `
${brandHeader()}
        <tr>
          <td bgcolor="${BRAND.paper}" class="px" style="background:${BRAND.paper};border:1px solid ${BRAND.line};border-radius:6px;padding:40px 44px 32px 44px;">
            <p style="margin:0 0 14px 0;font-family:${BRAND.sans};font-size:11px;line-height:14px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.red};">&mdash; Received in the kitchen &mdash;</p>
            <h1 class="h1" style="margin:0 0 22px 0;font-family:${BRAND.sans};font-size:36px;line-height:40px;font-weight:bold;letter-spacing:-1px;color:${BRAND.ink};">${esc(fill(copy.heading))}</h1>
            ${paragraphs
              .map((text, i) =>
                i === buttonAfter
                  ? `${p(text)}<table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr><td style="padding:4px 0 22px 0;">${button({ href: form.url, label: form.cta })}</td></tr></table>`
                  : p(text),
              )
              .join('\n            ')}
            <p style="margin:8px 0 0 0;font-family:${BRAND.serif};font-size:18px;line-height:24px;font-style:italic;color:${BRAND.ink};">&mdash; The Chefs, Adilicious</p>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:28px;">
              <tr>
                <td style="border-top:1px dashed ${BRAND.line};padding-top:14px;font-family:${BRAND.sans};font-size:12px;line-height:18px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">
                  About: ${esc(categoryLabel(category))} &middot; <span style="white-space:nowrap;">Ref ${esc(reference)}</span> &middot; <span style="white-space:nowrap;">${esc(date)}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
${brandFooter(ABUSE_NOTE)}`;

  const html = documentShell({ title: subject, preheader: copy.preheader, body });

  const site = siteUrl();
  const text = [
    fill(copy.heading),
    '',
    ...paragraphs.flatMap((t, i) => (i === buttonAfter ? [t, '', `${form.cta}: ${form.url}`, ''] : [t, ''])),
    '— The Chefs, Adilicious',
    '',
    `About: ${categoryLabel(category)} · Ref ${reference} · ${date}`,
    '',
    '--',
    'Adilicious · An ad agency that thinks like a restaurant.',
    site,
    '',
    ABUSE_NOTE,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  return { subject, html, text, followUpIncluded: Boolean(form) };
}

export function formatDate(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}