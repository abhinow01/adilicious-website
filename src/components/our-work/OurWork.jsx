'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { gsap, ScrollSmoother, ScrollTrigger, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { useSmootherReady } from '../SmoothScroll';
import SectionCta from '../SectionCta';
import { isJumping } from '@/lib/scroll';
import { SLIDES } from './workData';
import { gridSize, imageSizes, pole, spiralOffset, tileRects } from './spiral';
import styles from './OurWork.module.css';

const ORIENTS = ['landscape', 'portrait', 'compact'];
const QUARTER = Math.PI / 2;
const DEG = Math.PI / 180;
const INTRO_TURN = 135 * DEG; // how far round the spiral each tile travels on the first assembly
const SWITCH_TURN = 110 * DEG; // …when a new slide arrives
const LEAVE_TURN = 90 * DEG; // …when a slide leaves (it is drawn into the spiral's eye)
const PIN_SCREENS = 0.6; // the section holds still for this much scrolling (× screen height)
const HOLD_AT = 0.75; // past this share of the pin, an unfinished first assembly holds the page
const HOLD_MAX = 2500; // ms — safety net: the page is never held longer than this
const clamp01 = gsap.utils.clamp(0, 1);
const pad = (n) => String(n).padStart(2, '0');

/**
 * "Our Work": a carousel of golden-ratio compositions (see spiral.js and workData.js).
 *
 * 1. The section is exactly one screen tall, and each composition is sized from the space
 *    actually available (width AND height), so the whole thing is always in view.
 * 2. First encounter: the section pins for a short scroll while the first slide's tiles
 *    spiral into place around the golden spiral's eye. It plays by itself once the section
 *    is (almost) fully in view; scrolling only speeds it up. If someone scrolls so fast that
 *    they reach the end of the pin before it's finished, the page holds still for the moment
 *    it takes to finish (under a second, once), so nobody sees half an assembly.
 * 3. Then it's a carousel: arrows, the slide list, swipe, or ←/→ keys. Leaving tiles are
 *    drawn into the spiral's eye; the next slide's tiles spiral out of it.
 * Reduced motion: no pin and no spiral; slides crossfade.
 */
export default function OurWork() {
  const ready = useSmootherReady();
  const root = useRef(null);
  const stage = useRef(null);
  const controls = useRef(null);
  const swipe = useRef(null);
  const [active, setActive] = useState(0);
  const [assembled, setAssembled] = useState(false);
  // The same values for the animation code, which runs outside React's render cycle.
  const state = useRef({ active: 0, assembled: false, busy: false });
  const metricsCache = useRef(new Map());

  // ── Geometry helpers ───────────────────────────────────────────────────────
  // The JavaScript finds elements through data-work-* attributes (class names are hashed by
  // CSS Modules).
  const comps = () => [...stage.current.querySelectorAll('[data-work-comp]')];
  const tilesOf = (comp) => [...comp.querySelectorAll('[data-work-tile]')].filter((t) => getComputedStyle(t).display !== 'none');

  /** Orientation and each tile's offset (px) from the spiral's eye, for one composition. */
  const metrics = (comp) => {
    let m = metricsCache.current.get(comp);
    if (m) return m;
    const cs = getComputedStyle(comp);
    const orient = cs.getPropertyValue('--orient').trim() || 'landscape';
    const [cols] = gridSize(orient);
    const gap = parseFloat(cs.columnGap) || 0;
    const pitch = (comp.offsetWidth + gap) / cols; // one unit + one gap, in px
    const slide = SLIDES[Number(comp.dataset.workComp)];
    const [px, py] = pole(slide.layout, orient);
    const vectors = tileRects(slide.items.length, slide.layout, orient).map(
      (r) => r && [(r[0] + r[2] / 2 - px) * pitch, (r[1] + r[3] / 2 - py) * pitch],
    );
    m = { orient, vectors };
    metricsCache.current.set(comp, m);
    return m;
  };

  // ── Poses along the spiral ─────────────────────────────────────────────────
  const pose = (tile, comp, { angle, grow, scale, opacity, zoom }) => {
    const v = metrics(comp).vectors[Number(tile.dataset.workTile)];
    if (!v) return;
    const [x, y] = spiralOffset(v[0], v[1], angle, grow);
    gsap.set(tile, { x, y, rotation: (angle / DEG) * 0.35, scale, opacity });
    if (zoom !== undefined) gsap.set(tile.querySelector('[data-work-media]'), { scale: zoom });
  };
  // p: 0 = far out on the spiral, 1 = in place. The tile travels inward along a golden spiral
  // (radius shrinking by φ every quarter turn) while it turns, grows and fades in.
  const arrive = (tile, comp, p, dir, turn) => {
    const rem = 1 - p;
    pose(tile, comp, {
      angle: dir * turn * rem,
      grow: (turn * rem) / QUARTER,
      scale: 0.55 + 0.45 * p,
      opacity: clamp01(p * 2.2),
      zoom: 1 + 0.18 * rem,
    });
  };
  // q: 0 = in place, 1 = gone into the spiral's eye.
  const depart = (tile, comp, q, dir) =>
    pose(tile, comp, { angle: dir * LEAVE_TURN * q, grow: -2.2 * q, scale: 1 - 0.6 * q, opacity: Math.pow(1 - q, 1.4) });
  const settle = (tiles) => {
    gsap.set(tiles, { clearProps: 'transform,opacity' });
    gsap.set(tiles.map((t) => t.querySelector('[data-work-media]')), { clearProps: 'transform' });
  };

  const markAssembled = () => {
    state.current.assembled = true;
    setAssembled(true);
  };

  // ── First encounter: pin + spiral assembly ─────────────────────────────────
  useGSAP(
    () => {
      if (!ready) return;
      const section = root.current;

      if (prefersReducedMotion()) {
        markAssembled();
        return;
      }

      // The section holds still while the visitor scrolls PIN_SCREENS of a screen.
      let scrolled = 0;
      let finished = false;
      let holdTimer = 0;
      const release = () => {
        clearTimeout(holdTimer);
        const smoother = ScrollSmoother.get();
        if (smoother?.paused()) smoother.paused(false);
      };
      const hold = () => {
        // A nav link or CTA is carrying the visitor past this section: never stop that.
        if (isJumping()) return;
        const smoother = ScrollSmoother.get();
        if (!smoother || smoother.paused()) return;
        smoother.paused(true); // also drops any scroll that was still "in flight"
        scrolled = 1; // the visitor wants to move on: finish briskly
        holdTimer = setTimeout(release, HOLD_MAX);
      };
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: () => '+=' + Math.round(window.innerHeight * PIN_SCREENS),
        pin: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (self.direction <= 0 || finished) return;
          scrolled = Math.max(scrolled, self.progress);
          if (self.progress > HOLD_AT) hold();
        },
      });

      gsap.from(section.querySelectorAll('[data-work-reveal]'), {
        y: 28,
        autoAlpha: 0,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: section, start: 'top 75%', toggleActions: 'play none none none' },
      });

      const comp = comps()[0];
      const tiles = tilesOf(comp);
      tiles.forEach((t) => arrive(t, comp, 0, 1, INTRO_TURN));
      gsap.set(controls.current, { autoAlpha: 0 });

      // Largest tile first, spiralling down to the smallest, like the spiral itself.
      const intro = gsap.timeline({ paused: true });
      tiles.forEach((tile, i) => {
        const proxy = { p: 0 };
        intro.to(
          proxy,
          { p: 1, duration: 1.5, ease: 'power3.out', onUpdate: () => arrive(tile, comp, proxy.p, 1, INTRO_TURN) },
          i * 0.22,
        );
      });
      intro.to(controls.current, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, '-=0.6');

      // Driver: once the section is (almost) fully on screen the assembly plays on its own;
      // scrolling through the pin can push it ahead, never back. It only ever runs once.
      let started = false;
      let auto = 0;
      let shown = 0;
      const tick = (_time, deltaMs) => {
        if (!started && !scrolled) return;
        const dt = deltaMs / 1000;
        if (started) auto = Math.min(1, auto + dt / intro.duration());
        let next = Math.max(shown, auto);
        if (scrolled > next) next += (scrolled - next) * Math.min(1, dt * 6);
        shown = next;
        if (shown >= 0.995) {
          finished = true;
          gsap.ticker.remove(tick);
          intro.progress(1);
          settle(tiles);
          release();
          markAssembled();
        } else {
          intro.progress(shown);
        }
      };
      gsap.ticker.add(tick);
      ScrollTrigger.create({
        trigger: section,
        start: 'top 15%',
        end: 'bottom top',
        onToggle: (self) => {
          if (self.isActive) started = true;
        },
      });

      return () => {
        gsap.ticker.remove(tick);
        release();
      };
    },
    { scope: root, dependencies: [ready] },
  );

  // ── Carousel ───────────────────────────────────────────────────────────────
  const goTo = (target, dirHint) => {
    const s = state.current;
    const n = SLIDES.length;
    const next = (target + n) % n;
    if (!s.assembled || s.busy || next === s.active) return;
    const dir = dirHint ?? (next > s.active ? 1 : -1);
    const all = comps();
    const from = all[s.active];
    const to = all[next];
    s.busy = true;
    s.active = next;
    setActive(next);
    const done = () => {
      s.busy = false;
    };

    if (prefersReducedMotion()) {
      gsap.to(from, { autoAlpha: 0, duration: 0.25 });
      gsap.fromTo(to, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, onComplete: done });
      return;
    }

    const leaving = tilesOf(from);
    const arriving = tilesOf(to);
    arriving.forEach((t) => arrive(t, to, 0, dir, SWITCH_TURN));
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(from, { autoAlpha: 0 });
        settle(leaving);
        settle(arriving);
        done();
      },
    });
    leaving.forEach((tile, i) => {
      const proxy = { q: 0 };
      tl.to(proxy, { q: 1, duration: 0.55, ease: 'power2.in', onUpdate: () => depart(tile, from, proxy.q, dir) }, i * 0.04);
    });
    // The new slide starts once the old one has all but vanished: never more than one
    // composition (≤ 5 tiles) visible at once.
    tl.set(to, { autoAlpha: 1 }, 0.5);
    arriving.forEach((tile, i) => {
      const proxy = { p: 0 };
      tl.to(
        proxy,
        { p: 1, duration: 1, ease: 'power3.out', onUpdate: () => arrive(tile, to, proxy.p, dir, SWITCH_TURN) },
        0.5 + i * 0.08,
      );
    });
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') goTo(state.current.active + 1, 1);
    else if (e.key === 'ArrowLeft') goTo(state.current.active - 1, -1);
  };
  // Touch swipe. The stage has touch-action: pan-y, so vertical swipes still scroll the page.
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      const dir = dx < 0 ? 1 : -1;
      goTo(state.current.active + dir, dir);
    }
  };

  // ── Resizing ───────────────────────────────────────────────────────────────
  // The compositions re-fit themselves in CSS. Here: forget measured geometry, and if the
  // stage flips between landscape and portrait (a tablet rotating, a window being resized)
  // glide each tile of the visible slide from its old box to its new one.
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const reduce = prefersReducedMotion();
    const figuresOf = (comp) => [...comp.querySelectorAll('[data-work-tile] > figure')];
    const orientOf = (comp) => getComputedStyle(comp).getPropertyValue('--orient').trim();
    const measure = () => {
      const comp = comps()[state.current.active];
      const s = el.getBoundingClientRect();
      const boxes = new Map();
      for (const f of figuresOf(comp)) {
        if (getComputedStyle(f.parentElement).display === 'none') continue;
        const r = f.getBoundingClientRect();
        boxes.set(f, { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
      }
      return { comp, orient: orientOf(comp), boxes };
    };

    let before = measure();
    const ro = new ResizeObserver(() => {
      metricsCache.current.clear();
      const now = measure();
      const { assembled: isAssembled, busy } = state.current;
      if (!reduce && isAssembled && !busy && now.comp === before.comp && now.orient !== before.orient) {
        const figs = figuresOf(now.comp);
        gsap.killTweensOf(figs);
        gsap.set(figs, { clearProps: 'transform,opacity' });
        const after = measure();
        for (const [f, to] of after.boxes) {
          const from = before.boxes.get(f);
          if (from) {
            gsap.from(f, {
              x: from.x - to.x,
              y: from.y - to.y,
              scaleX: from.w / to.w,
              scaleY: from.h / to.h,
              transformOrigin: '0 0',
              duration: 0.6,
              ease: 'power3.inOut',
              clearProps: 'transform',
            });
          } else {
            gsap.fromTo(f, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out', clearProps: 'transform,opacity' });
          }
        }
        before = after;
        return;
      }
      before = now;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const slide = SLIDES[active];

  return (
    <section className={styles.section} id="work" ref={root} aria-labelledby="our-work-title">
      <div
        className={styles.layout}
        role="region"
        aria-roledescription="carousel"
        aria-label="Our work"
        onKeyDown={onKeyDown}
      >
        <header className={styles.head}>
          <div className={styles.eyebrow} data-work-reveal>— From the kitchen —</div>
          <h2 className={styles.title} id="our-work-title" data-work-reveal>
            Our <em>work</em>
          </h2>
        </header>

        <div className={styles.cta}>
          <SectionCta to="#hello">Start a project</SectionCta>
        </div>

        <div className={styles.meta} data-work-reveal aria-live="polite">
          <div key={slide.id} className={styles.metaInner}>
            <span className={styles.counter}>
              {pad(active + 1)} / {pad(SLIDES.length)}
            </span>
            <h3 className={styles.label}>{slide.label}</h3>
            <p className={styles.blurb}>{slide.blurb}</p>
          </div>
        </div>

        <div
          className={styles.stage}
          ref={stage}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
        >
          {SLIDES.map((s, i) => (
            <Composition key={s.id} slide={s} index={i} active={i === active} />
          ))}
        </div>

        <div className={styles.controls} ref={controls}>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => goTo(active - 1, -1)}
            disabled={!assembled}
            aria-label="Previous slide"
            data-steam="soft"
          >
            ←
          </button>
          <ol className={styles.tabs}>
            {SLIDES.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={styles.tab}
                  onClick={() => goTo(i)}
                  disabled={!assembled}
                  aria-current={i === active ? 'true' : undefined}
                  aria-label={`${s.label}, slide ${i + 1} of ${SLIDES.length}`}
                >
                  <span className={styles.tabNumber}>{pad(i + 1)}</span>
                  <span className={styles.tabLabel}>{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => goTo(active + 1, 1)}
            disabled={!assembled}
            aria-label="Next slide"
            data-steam="soft"
          >
            →
          </button>
        </div>
      </div>
    </section>
  );
}

function Composition({ slide, index, active }) {
  return (
    <div
      className={styles.comp}
      data-work-comp={index}
      // Only the first slide is visible before any animation runs (server HTML, no-JS);
      // after that, the carousel shows and hides slides itself.
      data-initial={index === 0 ? '' : undefined}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${SLIDES.length}: ${slide.label}`}
      aria-hidden={!active}
      inert={!active}
    >
      {slide.items.map((item, i) => (
        <WorkTile key={item.id} item={item} index={i} slide={slide} active={active} />
      ))}
    </div>
  );
}

function WorkTile({ item, index, slide, active }) {
  // Placement per orientation becomes CSS custom properties; the stylesheet picks the set
  // that matches the stage's shape and hides the tile where it has no place.
  const count = slide.items.length;
  const style = {};
  const data = {};
  for (const orient of ORIENTS) {
    const r = tileRects(count, slide.layout, orient)[index];
    const k = orient[0];
    if (!r) {
      data[`data-hide-${k}`] = '';
      continue;
    }
    style[`--${k}-col`] = `${r[0] + 1} / span ${r[2]}`;
    style[`--${k}-row`] = `${r[1] + 1} / span ${r[3]}`;
  }
  const className = item.kind === 'slide' ? `${styles.tile} ${styles.tileSlide}` : styles.tile;

  return (
    <div className={className} style={style} data-work-tile={index} {...data}>
      <figure className={styles.figure}>
        <div className={styles.media} data-work-media>
          {item.kind === 'image' && (
            <Image src={item.media.src} alt={item.media.alt} fill sizes={imageSizes(count, index, slide.layout)} />
          )}
          {item.kind === 'video' && <WorkVideo item={item} active={active} />}
          {item.kind === 'slide' && <Slide {...item.slide} />}
        </div>
        <figcaption className={styles.caption}>
          <span className={styles.captionMeta}>
            {item.client} · {item.category}
          </span>
          <span className={styles.captionTitle}>{item.title}</span>
        </figcaption>
      </figure>
    </div>
  );
}

/**
 * Muted looping video that only loads and plays while its slide is showing and it's on
 * screen. With reduced motion it stays on its poster frame.
 */
function WorkVideo({ item, active }) {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!active || prefersReducedMotion()) {
      video.pause();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [active]);

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={item.media.poster}
      aria-label={`${item.title} for ${item.client}, video loop`}
    >
      <source src={item.media.src} type="video/mp4" />
    </video>
  );
}

/** A campaign slide set in type (stands in for exported slide images). */
function Slide({ eyebrow, number, text, tone }) {
  const toneClass = { red: styles.slideRed, cream: styles.slideCream, blue: styles.slideBlue }[tone] ?? styles.slideRed;
  return (
    <div className={`${styles.slide} ${toneClass}`}>
      <span className={styles.slideEyebrow}>
        {eyebrow} <span aria-hidden="true">—</span> {number}
      </span>
      <span className={styles.slideText}>{text}</span>
    </div>
  );
}