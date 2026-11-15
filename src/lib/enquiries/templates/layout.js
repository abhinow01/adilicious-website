import 'server-only';

// Email-safe building blocks. Email clients (Outlook especially) don't render HTML like
// browsers, so this deliberately uses: nested tables, inline styles, web-safe fonts,
// explicit widths/paddings, no flexbox/grid, no background images, no JavaScript.

export const BRAND = {
  cream: '#f0e3b5',
  paper: '#f7efd7',
  ink: '#0e273b',
  blue: '#1f4d6e',
  red: '#b8332b',
  muted: '#5a6b78',
  line: '#d8c99a',
  sans: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
};

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for HTML. Every value that isn't hand-written markup must go through this. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Plain text with line breaks → escaped HTML. */
export const escMultiline = (value) => esc(value).replace(/\r?\n/g, '<br>');

/** Absolute HTTPS URL of a file in /public, for images in emails. */
export function assetUrl(path) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  return base.startsWith('https://') ? `${base}${path}` : null;
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

/**
 * "Bulletproof" button: the colour sits on the table cell, so Outlook shows a solid block
 * even though it ignores padding and radius on links.
 */
export function button({ href, label }) {
  return `
<table role="presentation" border="0" cellspacing="0" cellpadding="0" style="border-collapse:separate;">
  <tr>
    <td align="center" bgcolor="${BRAND.red}" style="border-radius:999px;background:${BRAND.red};padding:14px 28px;">
      <a href="${esc(href)}" target="_blank" rel="noopener" style="font-family:${BRAND.sans};font-size:14px;line-height:18px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#fff8ea;text-decoration:none;display:inline-block;">${esc(label)} &rarr;</a>
    </td>
  </tr>
</table>`;
}

/**
 * The full document: a 600px centred column that shrinks on phones.
 * The MSO conditional tables give Outlook (Windows) a fixed 600px width, because it ignores max-width.
 */
export function documentShell({ title, preheader = '', body }) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  body, table, td, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
  @media only screen and (max-width:620px) {
    .px { padding-left:22px !important; padding-right:22px !important; }
    .h1 { font-size:30px !important; line-height:34px !important; }
    .stack { display:block !important; width:100% !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.cream};" bgcolor="${BRAND.cream}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${BRAND.cream};opacity:0;">${esc(preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="${BRAND.cream}" style="background:${BRAND.cream};">
  <tr>
    <td align="center" style="padding:28px 12px;">
      <!--[if mso]><table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:600px;">
${body}
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** Logo + wordmark header. Readable with images blocked: the wordmark is real text. */
export function brandHeader() {
  const logo = assetUrl('/assets/logo-dark.png');
  const site = siteUrl();
  const logoCell = logo
    ? `<td width="56" valign="middle" style="padding-right:14px;"><a href="${esc(site)}" target="_blank" rel="noopener"><img src="${esc(logo)}" width="48" height="47" alt="Adilicious" style="display:block;width:48px;height:47px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:14px;color:#0e273b;"></a></td>`
    : '';
  return `
        <tr>
          <td style="padding:0 0 18px 0;">
            <table role="presentation" border="0" cellspacing="0" cellpadding="0">
              <tr>
                ${logoCell}
                <td valign="middle" style="font-family:${BRAND.sans};font-size:13px;line-height:16px;font-weight:bold;letter-spacing:4px;text-transform:uppercase;color:${BRAND.ink};">Adilicious</td>
              </tr>
            </table>
          </td>
        </tr>`;
}

/** Footer identifying Adilicious. `note` is an optional small line (e.g. why they got this email). */
export function brandFooter(note = '') {
  const site = siteUrl();
  const host = site.replace(/^https?:\/\//, '');
  return `
        <tr>
          <td class="px" style="padding:22px 8px 0 8px;font-family:${BRAND.sans};font-size:12px;line-height:18px;color:${BRAND.muted};">
            <strong style="color:${BRAND.ink};">Adilicious</strong> &middot; An ad agency that thinks like a restaurant.${
              site ? `<br><a href="${esc(site)}" target="_blank" rel="noopener" style="color:${BRAND.blue};text-decoration:underline;">${esc(host)}</a>` : ''
            }${note ? `<br><br>${esc(note)}` : ''}
          </td>
        </tr>`;
}