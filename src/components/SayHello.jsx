'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { useSmootherReady } from './SmoothScroll';
import { DEFAULT_CATEGORY, ENQUIRY_CATEGORIES, LIMITS } from '@/lib/enquiries/categories';
/**
 * Finale: slides over the reservation section, then (pinned) scrubs:
 *   1. "come say" drifts in, small
 *   2. "hello" rises letter by letter, huge — the loudest word on the page
 *   3. "hello" lifts to the top and a postcard slides up over the section
 * The postcard is a real form that posts to /api/postcard.
 * All copy comes from the CMS (Home page → Say hello).
 */
export default function SayHello({ smallWords = '', bigWord = '', subline, postcard = {}, thanks = {} }) {
  const ready = useSmootherReady();
  const root = useRef(null);
  const pin = useRef(null);

  useGSAP(() => {
    if (!ready) return;
    const reduce = prefersReducedMotion();
    const mm = gsap.matchMedia();

    mm.add({ isMobile: '(max-width: 767px)', isDesktop: '(min-width: 768px)' }, (ctx) => {
      const { isMobile } = ctx.conditions;
      if (reduce) return;

      // Where "come say hello" ends up once the postcard is in: centred in the band between the
      // top of the screen and the top of the postcard, and scaled down just enough to fit there
      // (never larger than the designed size). Measured from the real layout, so it works on any
      // screen; recalculated whenever ScrollTrigger refreshes (resize, fonts, content).
      const MARGIN = 14;      // px kept clear above the heading and above the postcard
      const finalPose = () => {
        const stage = root.current.querySelector('.hello-stage');
        const line = root.current.querySelector('.hello-line');
        const word = root.current.querySelector('.hello-word');
        const wrap = root.current.querySelector('.postcard-wrap');
        const H = stage.offsetHeight;
        const top = line.offsetTop;
        const bottom = word.offsetTop + word.offsetHeight;
        const band = Math.max(0, wrap.offsetTop - 2 * MARGIN);
        const scale = Math.min(isMobile ? 0.6 : 0.46, band / Math.max(1, bottom - top));
        const centre = MARGIN + band / 2;
        // transform-origin is the stage centre: a point p lands at H/2 + (p - H/2) * scale + y
        const y = centre - H / 2 - ((top + bottom) / 2 - H / 2) * scale;
        return { y, scale };
      };
      let pose = finalPose();

      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
        scrollTrigger: {
          // "Say hello" links land at the end of this trigger: the finished postcard
          // (see scrollToSection in src/lib/scroll.js).
          id: 'hello',
          trigger: pin.current,
          start: 'top top',
          end: '+=320%',
          pin: true,
          scrub: true, // ScrollSmoother already smooths the scroll; extra scrub lag only adds delay
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefreshInit: () => { pose = finalPose(); },
        },
      });

      tl.from('.hello-small', { yPercent: 120, opacity: 0, stagger: 0.12, duration: 0.5 })
        .from('.hello-letter', { yPercent: 115, rotate: 6, stagger: 0.07, duration: 0.6, ease: 'power3.out' }, 0.25)
        .from('.hello-word', { scale: 0.88, duration: 1, ease: 'none' }, 0.25)
        .from('.hello-sub', { opacity: 0, y: 24, duration: 0.4 }, 0.9)
        .to({}, { duration: 0.35 })                                             // hold the moment
        // postcard comes in; "hello" makes room but stays the loudest thing on screen
        .to('.hello-sub', { opacity: 0, duration: 0.25 }, 'card')
        .to('.hello-stage', {
          y: () => pose.y,
          scale: () => pose.scale,
          // on very short screens (a phone held sideways) there is no room: let the card speak
          autoAlpha: () => (pose.scale < 0.16 ? 0 : 1),
          duration: 1,
          ease: 'power2.inOut',
        }, 'card')
        .fromTo('.postcard-wrap',
          { yPercent: 110, rotate: 0 },
          { yPercent: 0, rotate: 0, duration: 1, ease: 'power3.out' }, 'card+=0.15')
        .fromTo('.postcard-wrap', { rotationX: 0 }, { rotationX: 0, duration: 0.8, ease: 'power2.out' }, 'card+=0.25')
        .from('.pc-stamp', { scale: 1.6, opacity: 0, rotate: 0, duration: 0.3, ease: 'back.out(2)' }, '>-0.15')
        .to({}, { duration: 0.6 });                                              // rest on the finished card
    });

    return () => mm.revert();
  }, { scope: root, dependencies: [ready, smallWords, bigWord] });

  return (
    <section id="hello" className="hello slide-card" ref={root}>
      <div className="hello-pin" ref={pin}>
        <div className="hello-stage">
          <p className="hello-line" aria-hidden="true">
            {smallWords.split(/\s+/).filter(Boolean).map((w, i) => (
              <span key={i} className="hello-mask"><span className="hello-small">{w}</span></span>
            ))}
          </p>
          <h2 className="hello-word" aria-label={`${smallWords} ${bigWord}`.trim()}>
            {bigWord.split('').map((ch, i) => (
              <span key={i} className="hello-mask" aria-hidden="true">
                <span className="hello-letter">{ch}</span>
              </span>
            ))}
          </h2>
          <p className="hello-sub">{subline}</p>
        </div>

        <div className="postcard-wrap">
          <Postcard copy={postcard} thanks={thanks} />
        </div>
      </div>
    </section>
  );
}

const noopSubscribe = () => () => {};
const todayLabel = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

// Messages for screen readers when a submission fails (the button shows the CMS error label).
const ERROR_MESSAGES = {
  invalid: 'Please check your name, email address and message.',
  rejected: 'Our spam filter stopped this postcard. Please remove links and try again.',
  rate_limited: 'Too many postcards from this connection. Please wait a few minutes and try again.',
  default: 'Your postcard didn’t go through. Please try again in a moment.',
};

// crypto.randomUUID only exists on HTTPS/localhost; fall back to getRandomValues elsewhere.
const newKey = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16),
  );

function Postcard({ copy, thanks }) {
  const card = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [name, setName] = useState('');
  const [receipt, setReceipt] = useState(null); // { reference, confirmation }
  const [errorText, setErrorText] = useState('');
  // The postmark shows the visitor's date: empty in the prerendered HTML, filled in the browser.
  const today = useSyncExternalStore(noopSubscribe, todayLabel, () => '');

  // One key per postcard. Retries after an error reuse it, so the server recognises a retry
  // of an enquiry that was in fact recorded and doesn't count or email it twice.
  const attemptKey = useRef(null);
  const sending = useRef(false);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending.current) return; // double-click / double-submit guard
    const form = e.currentTarget;

    // Whitespace-only fields pass `required`; clear them so the browser flags them.
    for (const field of ['message', 'name', 'email']) {
      const el = form.elements.namedItem(field);
      if (el && !el.value.trim()) el.value = '';
    }
    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form));
    attemptKey.current ??= newKey();
    sending.current = true;
    setName(String(data.name || '').trim().split(' ')[0]);
    setErrorText('');
    setStatus('sending');
    try {
      const res = await fetch('/api/postcard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          message: data.message,
          category: data.category,
          company: data.company,
          idempotencyKey: attemptKey.current,
          elapsedMs: Date.now() - shownAt.current,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw Object.assign(new Error('failed'), { code: out.error });
      setReceipt({ reference: out.reference, confirmation: out.confirmation });
      attemptKey.current = null; // the next postcard is a new enquiry
      // postmark lands, card is "posted"
      await gsap.timeline()
        .fromTo(card.current.querySelector('.pc-postmark-sent'), { scale: 2.4, opacity: 0, rotate: -24 }, { scale: 1, opacity: 1, rotate: -12, duration: 0.35, ease: 'power4.in' })
        .to(card.current, { y: -12, duration: 0.08, yoyo: true, repeat: 1 })
        .to(card.current, { rotationY: 180, duration: 0.9, ease: 'power3.inOut' }, '+=0.5');
      setStatus('sent');
    } catch (err) {
      setErrorText(ERROR_MESSAGES[err.code] || ERROR_MESSAGES.default);
      setStatus('error');
    } finally {
      sending.current = false;
    }
  };

  const reset = () => {
    setReceipt(null);
    gsap.to(card.current, { rotationY: 0, duration: 0.8, ease: 'power3.inOut', onComplete: () => setStatus('idle') });
    gsap.set(card.current.querySelector('.pc-postmark-sent'), { opacity: 0 });
    card.current.querySelector('form')?.reset();
  };

  return (
    <div className="postcard" ref={card}>
      {/* FRONT — the writing side */}
      <form className="postcard-face postcard-front" onSubmit={onSubmit}>
        <div className="pc-left">
          <div className="pc-greeting">{copy.greeting}</div>
          <label className="sr-only" htmlFor="pc-message">Your message</label>
          <textarea id="pc-message" name="message" className="pc-message" required maxLength={LIMITS.message}
            placeholder={copy.messagePlaceholder} />
          <div className="pc-sign">
            <span>{copy.signOff}</span>
            <label className="sr-only" htmlFor="pc-name">Your name</label>
            <input id="pc-name" name="name" required maxLength={LIMITS.name} placeholder={copy.namePlaceholder} autoComplete="name" />
          </div>
        </div>

        <div className="pc-divider" aria-hidden="true" />

        <div className="pc-right">
          <div className="pc-top">
            <div className="pc-postmark" aria-hidden="true">
              <span>{copy.postmarkTop}</span><strong>{today}</strong><span>{copy.postmarkBottom}</span>
            </div>
            <div className="pc-stamp" aria-hidden="true">
              {/* 545×534 source shown ~70px wide: served resized and in a modern format */}
              <Image src="/assets/logo-dark.png" alt="" width={545} height={534} sizes="80px" />
              <span>{copy.stampText}</span>
            </div>
          </div>

          <div className="pc-address">
            <div className="pc-line"><span>{copy.toLabel}</span><strong>{copy.toName}</strong></div>
            {/* <div className="pc-line"><span>{copy.addressLine}</span></div> */}
            <div className="pc-line">
              <label htmlFor="pc-email">{copy.replyToLabel}</label>
              <input id="pc-email" type="email" name="email" required maxLength={LIMITS.email} placeholder={copy.emailPlaceholder} autoComplete="email" />
            </div>
            <div className="pc-line">
              <label htmlFor="pc-topic">{copy.topicLabel}</label>
              <select id="pc-topic" name="category" defaultValue={DEFAULT_CATEGORY} required>
                {ENQUIRY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* honeypot for bots */}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" className="pc-hp" aria-hidden="true" />

          <button className="pc-send" type="submit" disabled={status === 'sending'} aria-describedby="pc-status" data-steam data-steam-tone="warm">
            {status === 'sending' ? copy.sendingLabel : status === 'error' ? copy.errorLabel : copy.sendLabel}
          </button>
          <p id="pc-status" className="sr-only" role="status">{status === 'error' ? errorText : ''}</p>
        </div>

        <div className="pc-postmark-sent" aria-hidden="true">SENT</div>
      </form>

      {/* BACK — what you see after posting */}
      <div className="postcard-face postcard-back" aria-live="polite">
        {status === 'sent' && (
          <>
            <div className="pc-back-eyebrow">{thanks.eyebrow}</div>
            <div className="pc-back-title">{thanks.title}{name ? `, ${name}` : ''}.</div>
            <p className="pc-back-copy">{thanks.text}</p>
            {receipt?.reference && (
              <p className="pc-back-ref">
                {receipt.confirmation === 'failed' && thanks.noConfirmationNote ? `${thanks.noConfirmationNote} · ` : ''}
                {thanks.referenceLabel || 'Ref'} {receipt.reference}
              </p>
            )}
            <button className="pc-again" type="button" onClick={reset}>{thanks.againLabel}</button>
          </>
        )}
      </div>
    </div>
  );
}