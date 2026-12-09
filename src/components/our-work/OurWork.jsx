'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { useSmootherReady } from '../SmoothScroll';
import { LAYOUTS, WORK_TILES, imageSizes } from './workData';
import styles from './OurWork.module.css';

const MQ = {
  desktop: `(min-width: ${LAYOUTS.desktop.minWidth}px)`,
  tablet: `(min-width: ${LAYOUTS.tablet.minWidth}px) and (max-width: ${LAYOUTS.desktop.minWidth - 0.02}px)`,
  mobile: `(max-width: ${LAYOUTS.tablet.minWidth - 0.02}px)`,
};

// The JavaScript finds elements through data-work-* attributes (class names are hashed by CSS Modules).
const visibleTiles = (grid) => [...grid.querySelectorAll('[data-work-tile]')].filter((t) => t.offsetParent !== null);

/**
 * "Our Work": a golden-ratio modular grid (see workData.js) whose tiles assemble into the
 * final composition as the section scrolls in.
 */
export default function OurWork() {
  const ready = useSmootherReady();
  const root = useRef(null);
  const grid = useRef(null);
  // Set when a layout's timeline is torn down at a breakpoint: was that layout fully assembled?
  const assembledAtSwitch = useRef(false);

  // ── Scroll-driven assembly ────────────────────────────────────────────────
  // One timeline per layout (gsap.matchMedia), because each layout shows different tiles in
  // different places. Every tile starts slightly pushed out from the composition's centre,
  // smaller and transparent, and is scrubbed into place: largest first, spiralling down to the
  // smallest, so the pieces read as one picture coming together. Once the scroll passes the
  // end, everything sits at its natural position with no transforms left over.
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      const reduce = prefersReducedMotion();

      Object.values(MQ).forEach((query) => {
        mm.add(query, () => {
          const tiles = visibleTiles(grid.current);
          if (reduce || !tiles.length) return;

          // Offsets are measured from the layout each time ScrollTrigger refreshes (resize).
          const offset = (tile, axis) => {
            const g = grid.current.getBoundingClientRect();
            const r = tile.getBoundingClientRect();
            const d = axis === 'x' ? r.left + r.width / 2 - (g.left + g.width / 2) : r.top + r.height / 2 - (g.top + g.height / 2);
            return d * 0.22;
          };

          let progress = 0;
          const tl = gsap.timeline({
            defaults: { ease: 'power3.out' },
            scrollTrigger: {
              trigger: grid.current,
              start: 'top 88%',
              end: () => (window.innerWidth < LAYOUTS.tablet.minWidth ? 'top 15%' : 'top 25%'),
              scrub: 0.9,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                progress = self.progress;
              },
            },
          });

          tl.fromTo(
            root.current.querySelectorAll('[data-work-reveal]'),
            { y: 40, opacity: 0 },
            { y: 0, opacity: 1, stagger: 0.08, duration: 0.5 },
            0,
          );
          tiles.forEach((tile, i) => {
            const at = 0.15 + i * 0.12;
            tl.fromTo(
              tile,
              { x: () => offset(tile, 'x'), y: () => offset(tile, 'y') + 60, scale: 0.86, opacity: 0, rotation: i % 2 ? 1.5 : -1.5 },
              { x: 0, y: 0, scale: 1, opacity: 1, rotation: 0, duration: 0.9 },
              at,
            ).fromTo(tile.querySelector('[data-work-media]'), { scale: 1.18 }, { scale: 1, duration: 1.1, ease: 'power2.out' }, at);
          });

          // Runs when this layout's media query stops matching (before the new layout's
          // timeline is built), so the breakpoint transition below knows whether to animate.
          return () => {
            assembledAtSwitch.current = progress > 0.999;
          };
        });
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  // ── Smooth re-arrangement when the window crosses a breakpoint ────────────
  // The grid swaps layouts in pure CSS. To make the swap glide instead of jump, every resize
  // records where each tile's <figure> sits *relative to the grid* (the page reflows on
  // resize, so viewport positions would be meaningless). When the layout changes, each figure
  // is animated from its old box into its new one, and tiles that appear fade in. The figure
  // is moved rather than the <li> so this never fights the scroll timeline. It only runs if
  // the section had fully assembled, and never with reduced motion.
  useEffect(() => {
    const el = grid.current;
    if (!el || prefersReducedMotion() || typeof ResizeObserver === 'undefined') return;
    const figures = () => [...el.querySelectorAll('[data-work-tile] > figure')];
    const layoutNow = () => getComputedStyle(el).getPropertyValue('--layout').trim();
    const measure = () => {
      const g = el.getBoundingClientRect();
      const boxes = new Map();
      for (const f of figures()) {
        if (!f.offsetParent) continue; // tile hidden in this layout
        const r = f.getBoundingClientRect();
        boxes.set(f, { x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height });
      }
      return boxes;
    };

    let layout = layoutNow();
    let boxes = measure();

    const ro = new ResizeObserver(() => {
      const next = layoutNow();
      if (next !== layout && assembledAtSwitch.current) {
        assembledAtSwitch.current = false;
        const figs = figures();
        gsap.killTweensOf(figs);
        gsap.set(figs, { clearProps: 'transform,opacity' });
        for (const [f, to] of measure()) {
          const from = boxes.get(f);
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
      }
      layout = next;
      boxes = measure();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      gsap.killTweensOf(figures());
    };
  }, []);

  return (
    <section className={styles.section} id="work" ref={root} aria-labelledby="our-work-title">
      <header className={styles.head}>
        <div className={styles.eyebrow} data-work-reveal>— From the kitchen —</div>
        <h2 className={styles.title} id="our-work-title" data-work-reveal>
          Our <em>work</em>
        </h2>
        <p className={styles.sub} data-work-reveal>
          Advertisements for brands we love, spec work we couldn&apos;t resist, and a few slides from
          the latest <em>Talk Is Cheap</em> campaign.
        </p>
      </header>

      <div className={styles.frame}>
        <ul className={styles.grid} ref={grid}>
          {WORK_TILES.map((tile) => (
            <WorkTile key={tile.id} tile={tile} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function WorkTile({ tile }) {
  const { place } = tile;
  // Each layout's placement becomes CSS custom properties; the stylesheet picks the right set
  // per breakpoint and hides the tile where it has none.
  const style = {};
  const data = {};
  for (const layout of Object.keys(LAYOUTS)) {
    const p = place[layout];
    if (!p) continue;
    style[`--${layout[0]}-col`] = `${p[0]} / span ${p[1]}`;
    style[`--${layout[0]}-row`] = `${p[2]} / span ${p[3]}`;
    data[`data-${layout}`] = '';
  }

  const className = [
    styles.tile,
    tile.kind === 'slide' && styles.tileSlide,
    tile.slide?.tone === 'cream' && styles.slideOnCream,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className={className} style={style} data-work-tile {...data}>
      <figure className={styles.figure}>
        <div className={styles.media} data-work-media>
          {tile.kind === 'image' && (
            <Image src={tile.media.src} alt={tile.media.alt} fill sizes={imageSizes(place)} />
          )}
          {tile.kind === 'video' && <WorkVideo tile={tile} />}
          {tile.kind === 'slide' && <Slide {...tile.slide} />}
        </div>
        <figcaption className={styles.caption}>
          <span className={styles.captionMeta}>{tile.client} · {tile.category}</span>
          <span className={styles.captionTitle}>{tile.title}</span>
        </figcaption>
      </figure>
    </li>
  );
}

/**
 * Muted looping video that only loads and plays while it's on screen. With reduced motion
 * it stays on its poster frame.
 */
function WorkVideo({ tile }) {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || prefersReducedMotion()) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={tile.media.poster}
      aria-label={`${tile.title} for ${tile.client}, video loop`}
    >
      <source src={tile.media.src} type="video/mp4" />
    </video>
  );
}

/** A campaign slide set in type (stands in for exported slide images). */
function Slide({ eyebrow, number, text, tone }) {
  return (
    <div className={`${styles.slide} ${tone === 'cream' ? styles.slideCream : styles.slideRed}`}>
      <span className={styles.slideEyebrow}>
        {eyebrow} <span aria-hidden="true">—</span> {number}
      </span>
      <span className={styles.slideText}>{text}</span>
    </div>
  );
}