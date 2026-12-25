'use client';

import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { useSmootherReady } from './SmoothScroll';
import { renderDisplayText } from '@/sanity/text';
import { sanityImageUrl } from '@/sanity/image';
import SectionCta from './SectionCta';
import usePauseOffscreen from '@/hooks/usePauseOffscreen';

const pad = (n) => String(n).padStart(2, '0');

const PX_PER_COURSE = 260;   // wheel distance (px) to move one course
const RELEASE_PX = 160;      // extra scrolling at the first/last course before the page takes over
const SNAP_DELAY = 180;      // ms of no input before the plate settles on the nearest course
const GESTURE_GAP = 200;     // ms without wheel events that ends one scroll gesture
const SWIPE_LOCK_PX = 10;    // touch movement before deciding: sideways = plate, up/down = page

// Touch screens spin the plate with a sideways swipe (the hint says so).
const coarseQuery = '(pointer: coarse)';
const subscribeCoarse = (cb) => {
  const mq = window.matchMedia(coarseQuery);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const isCoarse = () => window.matchMedia(coarseQuery).matches;

/**
 * Content comes from the CMS (Home page → Menu): `courses` are the menu courses in plate order,
 * `posters` the work shown on the wall behind the plate.
 */
export default function PlateSection({ eyebrow, title, markerLabel, courses = [], posters: works = [] }) {
  const ready = useSmootherReady();
  const MENU = useMemo(
    () => courses.map((c, i) => ({ id: c._id, num: pad(i + 1), name: c.name, label: c.label, desc: c.description })),
    [courses],
  );
  const POSTERS = useMemo(
    () => works.map((w) => ({
      client: w.client,
      background: w.posterImage?.url
        ? `center / cover no-repeat url("${sanityImageUrl(w.posterImage, { width: 480, height: 300 })}")`
        : w.posterArt,
    })),
    [works],
  );
  const N = MENU.length;
  const STEP = 360 / N;

  const root = useRef(null);
  const stage = useRef(null);
  const rig = useRef(null);
  const disc = useRef(null);
  const cloth = useRef(null);
  const sheen = useRef(null);
  const posters = useRef(null);
  const info = useRef(null);
  const labels = useRef([]);
  const api = useRef({ goTo: () => {} });
  const coarse = useSyncExternalStore(subscribeCoarse, isCoarse, () => false);
  usePauseOffscreen(root); // the poster strip stops looping while the section is off screen

  const [active, setActive] = useState(0);
  const [mode, setMode] = useState('idle'); // idle | spinning | end

  // ---------------------------------------------------------------- main plate behaviour
  useGSAP(() => {
    if (!ready || N < 2) return;
    const reduce = prefersReducedMotion();
    const stageEl = stage.current;
    const state = { p: 0 };        // rendered progress, 0 = course 01, 1 = course 08
    let target = 0;                // where the plate is heading
    let overflow = 0;              // scroll distance pushed against the first/last course
    let lastDir = 0;
    let lastActive = -1;
    let locked = false;
    let snapTimer = 0;
    let idleTimer = 0;

    // Rotation of the disc; rim numbers counter-rotate so they always read upright.
    const render = () => {
      const angle = -state.p * (N - 1) * STEP;
      disc.current.style.transform = `rotate(${angle}deg)`;
      labels.current.forEach((el, i) => {
        if (el) el.style.transform = `translate(-50%, 0) rotate(${-angle - i * STEP}deg)`;
      });
      // A direct transform restyles one element; an inherited custom property (--spin) would
      // restyle every poster inside it on every frame.
      if (posters.current) posters.current.style.transform = `translateX(${(-state.p * 320).toFixed(1)}px)`;
      const idx = Math.round(state.p * (N - 1));
      if (idx !== lastActive) { lastActive = idx; setActive(idx); }
    };
    const toP = gsap.quickTo(state, 'p', { duration: reduce ? 0.01 : 0.7, ease: 'power3.out', onUpdate: render });
    render();

    const updateMode = () => setMode(target >= 1 ? 'end' : locked ? 'spinning' : 'idle');

    // Only take over the scroll when the whole stage is on screen (it is shorter than the viewport).
    const inZone = () => {
      const r = stageEl.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.height > vh) return r.top <= 0 && r.bottom >= vh;
      return r.top >= -24 && r.bottom <= vh + 24;
    };

    // Ease the page so the stage is perfectly centred while the plate spins.
    const centerStage = () => {
      const r = stageEl.getBoundingClientRect();
      const off = r.top + r.height / 2 - window.innerHeight / 2;
      if (Math.abs(off) < 6 || r.height > window.innerHeight) return;
      const smoother = ScrollSmoother.get();
      if (smoother) smoother.scrollTo(smoother.scrollTop() + off, true);
      else window.scrollTo({ top: window.scrollY + off, behavior: reduce ? 'auto' : 'smooth' });
    };

    const scheduleSnap = () => {
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => {
        // Snap in the direction of travel: a single mouse-wheel notch (~120px, less than half a
        // course) must still move to the next course instead of springing back.
        const x = target * (N - 1);
        const snapped = lastDir > 0 ? Math.ceil(x - 0.15) : Math.floor(x + 0.15);
        target = gsap.utils.clamp(0, N - 1, snapped) / (N - 1);
        toP(target);
      }, SNAP_DELAY);
    };

    // Returns true when the plate used the scroll (so the page must not move).
    const consume = (dy) => {
      const dir = Math.sign(dy);
      if (!dir) return false;
      if (dir !== lastDir) { overflow = 0; lastDir = dir; }
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { overflow = 0; locked = false; updateMode(); }, 600);

      const atEdge = (dir > 0 && target >= 1) || (dir < 0 && target <= 0);
      if (atEdge) {
        overflow += Math.abs(dy);
        if (overflow > RELEASE_PX) { locked = false; updateMode(); return false; } // let the page move on
        return true;
      }
      overflow = 0;
      if (!locked) { locked = true; centerStage(); }
      target = gsap.utils.clamp(0, 1, target + dy / (PX_PER_COURSE * (N - 1)));
      toP(target);
      scheduleSnap();
      updateMode();
      return true;
    };

    const normalise = (e) => e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);

    // Who a scroll gesture belongs to is decided when it starts. A gesture that began on the page
    // (a long flick, trackpad momentum) keeps scrolling the page even when the plate arrives
    // under the pointer, so the page never "catches" mid-scroll. A gesture that starts on the
    // plate spins it; when the plate runs out of courses, the rest of that gesture goes to the
    // page, so a flick at the last course carries on down the page.
    let lastWheel = 0;
    let owner = 'page';
    const onAnyWheel = (e) => {
      const now = performance.now();
      if (now - lastWheel > GESTURE_GAP) {
        owner = stageEl.contains(e.target) && inZone() ? 'plate' : 'page';
      }
      lastWheel = now;
    };
    const onWheel = (e) => {
      if (e.ctrlKey) return;                       // pinch-zoom on trackpads
      const dy = normalise(e);
      if (Math.abs(e.deltaX) > Math.abs(dy)) return;
      if (owner !== 'plate' || !inZone()) { locked = false; return; }
      if (consume(dy)) e.preventDefault();
      else owner = 'page';
    };

    // Touch: a sideways swipe spins the plate; up/down always scrolls the page.
    let touch = null; // { x, y, axis: null | 'x' | 'y' }
    const onTouchStart = (e) => { touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, axis: null }; };
    const onTouchMove = (e) => {
      if (!touch) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const dx = touch.x - x;
      if (!touch.axis) {
        if (Math.max(Math.abs(dx), Math.abs(touch.y - y)) < SWIPE_LOCK_PX) return;
        touch.axis = Math.abs(dx) > Math.abs(touch.y - y) ? 'x' : 'y';
      }
      if (touch.axis !== 'x') return;
      touch.x = x;
      consume(dx * 1.3);
      if (e.cancelable) e.preventDefault();
    };
    const onTouchEnd = () => { touch = null; };

    window.addEventListener('wheel', onAnyWheel, { passive: true, capture: true });
    stageEl.addEventListener('wheel', onWheel, { passive: false });
    stageEl.addEventListener('touchstart', onTouchStart, { passive: true });
    stageEl.addEventListener('touchmove', onTouchMove, { passive: false });
    stageEl.addEventListener('touchend', onTouchEnd);

    // Buttons, dots and arrow keys.
    api.current.goTo = (i) => {
      target = gsap.utils.clamp(0, N - 1, i) / (N - 1);
      toP(target);
      updateMode();
    };

    // ------------------------------------------------ scroll-linked depth (ScrollTrigger scrub)
    let onMove = null;
    let onLeave = null;
    // Plate is "set down" on the table as the stage arrives, and tips away as it leaves.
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

    // Leaving the section resets the "locked" state.
    ScrollTrigger.create({ trigger: stageEl, start: 'top bottom', end: 'bottom top', onToggle: (self) => { if (!self.isActive) { locked = false; updateMode(); } } });

    return () => {
      clearTimeout(snapTimer);
      clearTimeout(idleTimer);
      window.removeEventListener('wheel', onAnyWheel, { capture: true });
      if (onMove) stageEl.removeEventListener('pointermove', onMove);
      if (onLeave) stageEl.removeEventListener('pointerleave', onLeave);
      stageEl.removeEventListener('wheel', onWheel);
      stageEl.removeEventListener('touchstart', onTouchStart);
      stageEl.removeEventListener('touchmove', onTouchMove);
      stageEl.removeEventListener('touchend', onTouchEnd);
    };
  }, { scope: root, dependencies: [ready, N] });

  // ---------------------------------------------------------------- course card swap
  useGSAP(() => {
    gsap.fromTo(info.current.querySelectorAll('[data-reveal]'),
      { yPercent: 60, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out', overwrite: true });
  }, { dependencies: [active], scope: root });

  const current = MENU[Math.min(active, N - 1)] ?? {};
  const hint =
    mode === 'end' ? 'That’s the full menu — keep scrolling ↓'
    : mode === 'spinning' ? `Course ${active + 1} of ${N}`
    : coarse ? 'Swipe the plate to spin it'
    : 'Scroll on the plate to spin it';

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); api.current.goTo(active + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); api.current.goTo(active - 1); }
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
        aria-label="Tonight's menu — use the arrow keys or scroll over the plate to change course"
      >
        {/* table */}
        <div className="plate-cloth" ref={cloth} />

        {/* ad posters on the "wall" behind the plate, nudged by the spin */}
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

        <SectionCta to="#hello" variant="ink" className="plate-cta">Order a course</SectionCta>

        <div className={'plate-hint ' + mode} aria-live="polite">{hint}</div>

        <div className="plate-info" ref={info}>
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

        <button className="plate-arrow left" onClick={() => api.current.goTo(active - 1)} aria-label="Previous course">‹</button>
        <button className="plate-arrow right" onClick={() => api.current.goTo(active + 1)} aria-label="Next course">›</button>

        <div className="plate-table-edge" aria-hidden="true" />
      </div>
    </section>
  );
}
