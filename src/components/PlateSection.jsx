'use client';

import { useMemo, useRef, useState } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { useSmootherReady } from './SmoothScroll';
import { renderDisplayText } from '@/sanity/text';
// import { sanityImageUrl } from '@/sanity/image'; // used by the poster marquee (disabled below)

const pad = (n) => String(n).padStart(2, '0');
const wrap = (i, n) => ((i % n) + n) % n;

/**
 * Content comes from the CMS (Home page → Menu): `courses` are the menu courses in plate order.
 * (`posters`, the work on the wall behind the plate, feed the poster marquee, which is switched
 * off for now; see "POSTER MARQUEE" below.)
 *
 * Navigation is by the arrow buttons, the course dots and the ←/→ keys only. The plate never
 * listens to the mouse wheel or touch scrolling, so the page always scrolls past it normally.
 * The menu is circular: "next" on the last course goes to the first, "previous" on the first
 * goes to the last, and the plate keeps turning the same way instead of spinning back.
 */
export default function PlateSection({ eyebrow, title, markerLabel, courses = [] /* , posters: works = [] */ }) {
  const ready = useSmootherReady();
  const MENU = useMemo(
    () => courses.map((c, i) => ({ id: c._id, num: pad(i + 1), name: c.name, label: c.label, desc: c.description })),
    [courses],
  );
  /* POSTER MARQUEE (disabled for now; kept for reuse). To bring it back, restore this block,
     the `posters: works` prop above, the sanityImageUrl import, the `posters` ref, the poster
     transform in render() and the poster markup further down.
  const POSTERS = useMemo(
    () => works.map((w) => ({
      client: w.client,
      background: w.posterImage?.url
        ? `center / cover no-repeat url("${sanityImageUrl(w.posterImage, { width: 480, height: 300 })}")`
        : w.posterArt,
    })),
    [works],
  );
  */
  const N = MENU.length;
  const STEP = 360 / N;

  const root = useRef(null);
  const stage = useRef(null);
  const rig = useRef(null);
  const disc = useRef(null);
  const cloth = useRef(null);
  const sheen = useRef(null);
  // const posters = useRef(null); // POSTER MARQUEE
  const info = useRef(null);
  const labels = useRef([]);
  const api = useRef({ step: () => {}, goTo: () => {} });

  const [active, setActive] = useState(0);

  // ---------------------------------------------------------------- main plate behaviour
  useGSAP(() => {
    if (!ready || N < 2) return;
    const reduce = prefersReducedMotion();
    const stageEl = stage.current;
    // `turn` counts courses turned so far and is not limited to 0..N-1: going from the last
    // course to the first is one more step forward, so the plate keeps rotating the same way.
    const state = { turn: 0 };   // rendered (animated) value
    let target = 0;              // where the plate is heading
    let lastActive = -1;

    // Rotation of the disc; rim numbers counter-rotate so they always read upright.
    const render = () => {
      const angle = -state.turn * STEP;
      disc.current.style.transform = `rotate(${angle}deg)`;
      labels.current.forEach((el, i) => {
        if (el) el.style.transform = `translate(-50%, 0) rotate(${-angle - i * STEP}deg)`;
      });
      // POSTER MARQUEE: the strip was nudged along with the spin.
      // if (posters.current) posters.current.style.transform = `translateX(${(-state.turn / (N - 1) * 320).toFixed(1)}px)`;
      const idx = wrap(Math.round(state.turn), N);
      if (idx !== lastActive) { lastActive = idx; setActive(idx); }
    };
    const toTurn = gsap.quickTo(state, 'turn', { duration: reduce ? 0.01 : 0.7, ease: 'power3.out', onUpdate: render });
    render();

    // Previous / next: one course, wrapping around the menu.
    api.current.step = (dir) => {
      target += dir;
      toTurn(target);
    };
    // A course dot: go there the short way round the plate.
    api.current.goTo = (i) => {
      const from = wrap(Math.round(target), N);
      let delta = wrap(i, N) - from;
      if (delta > N / 2) delta -= N;
      if (delta < -N / 2) delta += N;
      target += delta;
      toTurn(target);
    };

    // ------------------------------------------------ scroll-linked depth (ScrollTrigger scrub)
    // Purely visual: the plate is "set down" on the table as the stage scrolls in and tips away
    // as it leaves. It never stops or slows the page.
    let onMove = null;
    let onLeave = null;
    gsap.set(rig.current, { xPercent: -50, transformOrigin: '50% 50%' });
    gsap.set(cloth.current, { rotationX: 58, transformOrigin: '50% 100%' });
    if (!reduce) {
      // Moving a background repaints the whole (very large) cloth on every frame. The cloth has
      // no background image at the moment, so only animate it when one is set.
      const clothPattern = getComputedStyle(cloth.current).backgroundImage !== 'none';
      const depth = gsap.timeline({
        scrollTrigger: { trigger: stageEl, start: 'top bottom', end: 'bottom top', scrub: true },
        defaults: { ease: 'none' },
      })
        .fromTo(rig.current, { rotationX: 48, yPercent: 22, scale: 0.86 }, { rotationX: 24, yPercent: 0, scale: 1, duration: 0.5 })
        .fromTo(cloth.current, { rotationX: 66 }, { rotationX: 58, duration: 0.5 }, 0)
        .fromTo(info.current, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.2 }, 0.3)
        .to(rig.current, { rotationX: 34, yPercent: -6, duration: 0.5 }, 0.5);
      if (clothPattern) {
        depth
          .fromTo(cloth.current, { backgroundPositionY: '-80px' }, { backgroundPositionY: '0px', duration: 0.5 }, 0)
          .to(cloth.current, { backgroundPositionY: '80px', duration: 0.5 }, 0.5);
      }

      // Pointer parallax: the plate tilts towards the cursor, the light stays put.
      const tiltY = gsap.quickTo(rig.current, 'rotationY', { duration: 0.8, ease: 'power3' });
      const clothX = gsap.quickTo(cloth.current, 'x', { duration: 1.2, ease: 'power3' });
      const sheenX = gsap.quickTo(sheen.current, 'xPercent', { duration: 1, ease: 'power3' });
      onMove = (e) => {
        const r = stageEl.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;   // -0.5 .. 0.5
        tiltY(nx * 10);
        clothX(nx * -30);
        sheenX(nx * -12);
      };
      onLeave = () => { tiltY(0); clothX(0); sheenX(0); };
      stageEl.addEventListener('pointermove', onMove);
      stageEl.addEventListener('pointerleave', onLeave);
    }

    return () => {
      if (onMove) stageEl.removeEventListener('pointermove', onMove);
      if (onLeave) stageEl.removeEventListener('pointerleave', onLeave);
    };
  }, { scope: root, dependencies: [ready, N] });

  // ---------------------------------------------------------------- course card swap
  useGSAP(() => {
    gsap.fromTo(info.current.querySelectorAll('[data-reveal]'),
      { yPercent: 60, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out', overwrite: true });
  }, { dependencies: [active], scope: root });

  const current = MENU[Math.min(active, N - 1)] ?? {};

  // ←/→ change course when the plate has keyboard focus. ↑/↓ are left alone, so they keep
  // scrolling the page.
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); api.current.step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); api.current.step(-1); }
  };

  return (
    <section className="plate-section" id="menu" ref={root} data-theme="light">
      <div
        className="plate-stage"
        ref={stage}
        tabIndex={0}
        onKeyDown={onKeyDown}
        role="region"
        aria-roledescription="carousel"
        aria-label="Tonight's menu — use the previous and next buttons or the left and right arrow keys to change course"
      >
        {/* table */}
        <div className="plate-cloth" ref={cloth} />

        {/* POSTER MARQUEE (disabled for now; kept for reuse): ad posters on the "wall" behind
            the plate, nudged by the spin. Styles: .plate-posters / .poster in globals.css.
        <div className="plate-posters" ref={posters} aria-hidden="true">
          <div className="plate-posters-track">
            {[...POSTERS, ...POSTERS].map((p, i) => (
              <div key={i} className="poster" style={{ '--rot': (((i * 37) % 7) - 3) + 'deg' }}>
                <div className="poster-art" style={{ background: p.background }} />
                <div className="poster-label"><span>{p.client}</span><span>№ {String((i % POSTERS.length) + 1).padStart(2, '0')}</span></div>
              </div>
            ))}
          </div>
        </div>
        */}

        <div className="plate-vignette" aria-hidden="true" />

        {/* the plate — layered in 3D so it has real thickness and a cast shadow */}
        <div className="plate-rig" ref={rig} aria-hidden="true">
          <div className="plate-cast" />
          <div className="plate-body">
            <div className="plate-ridges" />
            <div className="plate-well" />
            <div className="plate-disc" ref={disc}>
              {MENU.map((m, i) => (
                <div key={m.id} className="plate-label" style={{ transform: `rotate(${i * STEP}deg)` }}>
                  <div ref={(el) => { labels.current[i] = el; }} className={'rim-label' + (i === active ? ' active' : '')}>
                    {m.num}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="plate-sheen" ref={sheen} />
        </div>

        <div className="plate-marker" aria-hidden="true"><span>{markerLabel}</span></div>

        <header className="plate-intro">
          <div className="plate-intro-eyebrow">{eyebrow}</div>
          <div className="plate-intro-title">{renderDisplayText(title)}</div>
        </header>

        <div className="plate-info" ref={info} aria-live="polite">
          <div className="plate-info-eyebrow" data-reveal>— Course No. {current.num} —</div>
          <h2 className="plate-info-name" data-reveal>{current.name}</h2>
          <div className="plate-info-sub" data-reveal>{current.label}</div>
          <div className="plate-info-desc" data-reveal>{current.desc}</div>
        </div>

        <div className="plate-progress">
          {MENU.map((m, i) => (
            <button key={m.id}
              className={'plate-progress-dot ' + (i === active ? 'active' : i < active ? 'done' : '')}
              onClick={() => api.current.goTo(i)}
              aria-label={`Go to course ${m.num}: ${m.name}`}>
              <span>{m.num}</span>
            </button>
          ))}
        </div>

        <button className="plate-arrow left" onClick={() => api.current.step(-1)} aria-label="Previous course">‹</button>
        <button className="plate-arrow right" onClick={() => api.current.step(1)} aria-label="Next course">›</button>

        <div className="plate-table-edge" aria-hidden="true" />
      </div>
    </section>
  );
}
