import 'server-only';

// ─────────────────────────────────────────────────────────────────────────────
// Enquiry workflow configuration: the ONE place to edit follow-up forms and
// email subjects per category. Labels shown on the website live in categories.js.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Response time promised in confirmation emails. Taken from the website's own copy
 * ("A chef will write back within two working days" on the postcard). Set to '' to remove
 * every response-time promise from the emails.
 */
export const REPLY_WINDOW = 'within two working days';

/**
 * Per category:
 *  internalSubject   Subject prefix of the notification to the Adilicious inbox. Keep these
 *                    stable: Gmail filters and labels match on them.
 *  visitorSubject    Subject of the confirmation email to the visitor.
 *  followUp          Optional Google Form, sent as a button in the confirmation email.
 *    enabled         false = never include the form, even if a URL is set.
 *    url             The form's full ".../viewform" URL. Empty = no button (and no broken link).
 *    cta             Button text.
 *    intro           Sentence shown above the button.
 *    prefill         Google Form entry IDs to pre-fill (see "Google Forms" in the setup notes).
 *                    Leave an ID empty to not pre-fill that field.
 */
export const ENQUIRY_CONFIG = {
  hello: {
    internalSubject: 'New General Enquiry',
    visitorSubject: 'Your postcard arrived | Adilicious',
    followUp: { enabled: false, url: '', cta: '', intro: '', prefill: {} },
  },
  project: {
    internalSubject: 'New Project Enquiry',
    visitorSubject: "We've received your project enquiry | Adilicious",
    followUp: {
      enabled: true,
      url: '', // TODO: https://docs.google.com/forms/d/e/<FORM_ID>/viewform
      cta: 'Tell us more about your project',
      intro:
        'To help us come back with something useful, tell us a little more: what you’re making, who it’s for, and rough timings and budget. It takes about five minutes.',
      prefill: { name: '', email: '', reference: '' },
    },
  },
  process: {
    internalSubject: 'New Engagement Enquiry',
    visitorSubject: 'Thanks for asking how we work | Adilicious',
    followUp: {
      enabled: true,
      url: '',
      cta: 'Share what you need',
      intro: 'A few quick questions will help us come back with an approach and an estimate that actually fit.',
      prefill: { name: '', email: '', reference: '' },
    },
  },
  collab: {
    internalSubject: 'New Collaboration Enquiry',
    visitorSubject: 'Thanks for the introduction | Adilicious',
    followUp: {
      enabled: true,
      url: '',
      cta: 'Tell us about the collaboration',
      intro: 'If you can share a little more about you and what you have in mind, it helps us see where we might fit.',
      prefill: { name: '', email: '', reference: '' },
    },
  },
  careers: {
    internalSubject: 'New Career Enquiry',
    visitorSubject: 'Thanks for wanting to join the kitchen | Adilicious',
    followUp: {
      enabled: true,
      url: '',
      cta: 'Share your portfolio',
      intro: 'The easiest way to show us your work is this short form: your portfolio, a profile link and a few lines about you.',
      prefill: { name: '', email: '', reference: '' },
    },
  },
  press: {
    internalSubject: 'New Press Enquiry',
    visitorSubject: "We've received your press enquiry | Adilicious",
    followUp: {
      enabled: true,
      url: '',
      cta: 'Share the request details',
      intro: 'If you’re working to a deadline, this short form lets you share it with the publication and the details of your request, so we can prioritise.',
      prefill: { name: '', email: '', reference: '' },
    },
  },
  other: {
    internalSubject: 'New Other Enquiry',
    visitorSubject: 'Your postcard arrived | Adilicious',
    followUp: { enabled: false, url: '', cta: '', intro: '', prefill: {} },
  },
};

const FORM_URL = /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/;

/**
 * The follow-up form link for this enquiry, or null when none should be shown.
 * Pre-fills only the visitor's own name and email (they are the only recipient of the link)
 * and the enquiry reference. Nothing secret is ever put in the URL.
 */
export function followUpLink(category, { name, email, reference }) {
  const f = ENQUIRY_CONFIG[category]?.followUp;
  if (!f?.enabled || !f.url || !f.cta) return null;
  if (!FORM_URL.test(f.url)) {
    console.warn(`[enquiry] Ignoring follow-up form for "${category}": URL must be https://docs.google.com/forms/d/e/<id>/viewform`);
    return null;
  }
  const url = new URL(f.url);
  const values = { name, email, reference };
  let prefilled = false;
  for (const [field, entryId] of Object.entries(f.prefill ?? {})) {
    if (/^entry\.\d+$/.test(entryId ?? '') && values[field]) {
      url.searchParams.set(entryId, values[field]);
      prefilled = true;
    }
  }
  if (prefilled) url.searchParams.set('usp', 'pp_url');
  return { url: url.toString(), cta: f.cta, intro: f.intro };
}