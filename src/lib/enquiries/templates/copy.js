import 'server-only';
import { REPLY_WINDOW } from '../config';

// The words of every visitor confirmation email, per category.
// `{name}` is the visitor's first name (or "there"). Paragraphs are plain text; the
// templates escape them. `withForm` / `withoutForm` are used depending on whether a
// follow-up Google Form is configured for the category.

const reply = (sentence) => (REPLY_WINDOW ? sentence.replace('{window}', REPLY_WINDOW) : null);

export const VISITOR_COPY = {
  hello: {
    preheader: 'Thanks for stopping by the kitchen.',
    heading: 'Thanks for saying hello, {name}.',
    intro: [
      'Your postcard just landed on the pass. We read every one ourselves: compliments, questions and half-baked ideas alike.',
    ],
    withForm: [],
    withoutForm: ['There’s nothing else you need to do. If your note calls for a reply, it will come from one of us, not a robot.'],
    outro: [],
  },

  project: {
    preheader: 'Your idea is with us. Here’s what happens next.',
    heading: 'Let’s see what’s cooking, {name}.',
    intro: [
      'Thanks for bringing us your idea. Every project here starts the same way: we read the brief ourselves, ask a few good questions and work out whether we’re the right kitchen for it.',
    ],
    withForm: ['It’s optional: your postcard is already with us, and we’ll reply either way.'],
    withoutForm: ['If you have a deck, references or a rough timeline, just reply to this email and attach them.'],
    outro: [reply('You’ll hear from us {window}.')],
  },

  process: {
    preheader: 'Thanks for asking how we work.',
    heading: 'Glad you’d like to work together, {name}.',
    intro: [
      'Every engagement here is shaped around the work, whether that’s a single film, a run of social content or something always-on. Before we talk process, timings or pricing, we like to understand what you’re trying to achieve.',
    ],
    withForm: ['It’s optional: your postcard is already with us, and we’ll reply either way.'],
    withoutForm: ['Reply to this email with a line on what you need and when, and we’ll take it from there.'],
    outro: [reply('You’ll hear from us {window}.')],
  },

  collab: {
    preheader: 'Thanks for reaching out about working together.',
    heading: 'Thanks for the introduction, {name}.',
    intro: [
      'Some of our favourite work has come from sharing a kitchen with other studios, directors and makers, so we’re always glad to hear from people who’d like to cook something up together.',
    ],
    withForm: [],
    withoutForm: ['If you have a portfolio or references, just reply to this email with the links.'],
    outro: ['We’ll take a proper look and get back to you if there’s a fit worth exploring.'],
  },

  careers: {
    preheader: 'Thanks for your interest in joining Adilicious.',
    heading: 'Thanks for wanting to join the kitchen, {name}.',
    intro: [
      'We love hearing from directors, editors, designers, animators, writers and strategists who care about the craft.',
    ],
    withForm: [],
    withoutForm: ['Reply to this email with a link to your portfolio and a few lines about the work you’d like to do.'],
    outro: ['We may not have an opening right now, but we read every introduction and will get in touch if there’s a fit.'],
  },

  press: {
    preheader: 'Your press enquiry has reached the team.',
    heading: 'Thanks for getting in touch, {name}.',
    intro: ['Your press enquiry has reached the Adilicious team and will be reviewed shortly.'],
    withForm: [],
    withoutForm: ['If you’re working to a deadline, reply to this email with the date, the publication and the details of your request.'],
    outro: ['Thank you for your interest in our work.'],
  },

  other: {
    preheader: 'Your postcard has reached the kitchen.',
    heading: 'Got it, {name}. Thanks for writing.',
    intro: ['Your postcard has reached the kitchen, and a real person will read it.'],
    withForm: [],
    withoutForm: ['If there’s anything to add, simply reply to this email.'],
    outro: ['If your note needs a reply, we’ll be in touch.'],
  },
};