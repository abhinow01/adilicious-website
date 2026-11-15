import 'server-only';
import { categoryLabel } from '../categories';
import { ENQUIRY_CONFIG } from '../config';
import { BRAND, brandHeader, documentShell, esc, escMultiline } from './layout.js';

/**
 * Notification to the Adilicious inbox for EVERY valid postcard. This email is the record of
 * the enquiry, so the structure is fixed and machine-friendly:
 *  - Subject:  "<Category> Enquiry | Adilicious · <REF> · <Name>"
 *              The ref keeps Gmail from threading different enquiries into one conversation.
 *  - Body tag: "adilicious-enquiry:<category>" (searchable in Gmail).
 *  - Reply-To is the visitor (set by the sender), so "Reply" answers them directly.
 */
export function renderInternalEmail({ category, name, email, message, reference, receivedAt, followUpIncluded }) {
  const prefix = ENQUIRY_CONFIG[category].internalSubject;
  const subject = `${prefix} | Adilicious · ${reference} · ${name}`.slice(0, 180);
  const received = formatIST(receivedAt);
  const followUp = followUpIncluded ? 'Yes, follow-up form link included' : 'No form link (none configured for this category)';

  const rows = [
    ['Reference', esc(reference)],
    ['Category', esc(categoryLabel(category))],
    ['Name', esc(name)],
    ['Email', `<a href="mailto:${esc(email)}" style="color:${BRAND.blue};">${esc(email)}</a>`],
    ['Received', `${esc(received)}<br><span style="color:${BRAND.muted};font-size:12px;">${esc(receivedAt)}</span>`],
    ['Follow-up form', esc(followUp)],
  ];

  const body = `
${brandHeader()}
        <tr>
          <td bgcolor="#ffffff" class="px" style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:6px;padding:28px 32px;">
            <p style="margin:0 0 6px 0;font-family:${BRAND.sans};font-size:11px;line-height:14px;letter-spacing:3px;text-transform:uppercase;color:${BRAND.red};">New postcard</p>
            <h1 style="margin:0 0 20px 0;font-family:${BRAND.sans};font-size:24px;line-height:30px;font-weight:bold;color:${BRAND.ink};">${esc(prefix)}</h1>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
              ${rows
                .map(
                  ([label, value]) => `<tr>
                <td class="stack" width="140" valign="top" style="padding:8px 12px 8px 0;border-bottom:1px solid #eee5c8;font-family:${BRAND.sans};font-size:12px;line-height:18px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">${label}</td>
                <td class="stack" valign="top" style="padding:8px 0;border-bottom:1px solid #eee5c8;font-family:${BRAND.sans};font-size:15px;line-height:21px;color:${BRAND.ink};">${value}</td>
              </tr>`,
                )
                .join('\n              ')}
            </table>
            <p style="margin:24px 0 8px 0;font-family:${BRAND.sans};font-size:12px;line-height:18px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">Message</p>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
              <tr>
                <td bgcolor="${BRAND.paper}" style="background:${BRAND.paper};border-left:3px solid ${BRAND.red};padding:16px 18px;font-family:${BRAND.sans};font-size:15px;line-height:23px;color:${BRAND.ink};">${escMultiline(message)}</td>
              </tr>
            </table>
            <p style="margin:22px 0 0 0;font-family:${BRAND.sans};font-size:13px;line-height:20px;color:${BRAND.muted};">Reply to this email to answer ${esc(name)} directly.</p>
            <p style="margin:14px 0 0 0;font-family:${BRAND.sans};font-size:11px;line-height:16px;color:#9aa5ad;">adilicious-enquiry:${esc(category)} &middot; ${esc(reference)}</p>
          </td>
        </tr>`;

  const html = documentShell({ title: subject, preheader: `${categoryLabel(category)} from ${name}`, body });

  const text = [
    `${prefix} | Adilicious`,
    '',
    `Reference:      ${reference}`,
    `Category:       ${categoryLabel(category)}`,
    `Name:           ${name}`,
    `Email:          ${email}`,
    `Received:       ${received} (${receivedAt})`,
    `Follow-up form: ${followUp}`,
    '',
    'Message:',
    message,
    '',
    `Reply to this email to answer ${name} directly.`,
    '',
    `adilicious-enquiry:${category} · ${reference}`,
  ].join('\n');

  return { subject, html, text };
}

function formatIST(iso) {
  return (
    new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }) + ' IST'
  );
}