'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { preconnect, preload } from 'react-dom';
import { renderDisplayText } from '@/sanity/text';
import { sanityImageUrl } from '@/sanity/image';
import SectionCta from './SectionCta';

const SLIDE_MS = 7000;      // how long each slide shows, counted from when its video starts playing
const FADE_MS = 600;        // crossfade between two slides (matches .hero-video in globals.css)
const READY_WAIT_MS = 4000; // longest we wait for the next video before switching anyway

const noopSubscribe = () => () => {};
// true in the browser after hydration, false in the server HTML
const useMounted = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

/**
 * @param {{ slides: Array, reelLabel?: string, active: boolean }} props
 * `active` turns on once the intro loader has finished: playback and the slide timer start then.
 * The first video starts DOWNLOADING straight away, while the loader is still on screen, so it
 * is ready to play the moment the loader lifts.
 *
 * How the videos stay seamless:
 * - every slide has its own <video>, kept mounted and stacked; only the active one is visible
 *   (they crossfade), so switching never tears a video down and starts a new download.
 * - the current slide's video loads first, on its own. Once it has buffered enough to play
 *   through, the next slide's video starts loading in the background. The others stay at
 *   preload="none" until they are next, so nothing else is fetched up front.
 * - a slide only switches once the next video can actually play (or after READY_WAIT_MS, when
 *   its poster frame covers it), so there is never a blank gap.
 * - each slide's timer, and its progress bar, start when its video is really playing.
 */
export default function HeroCarousel({ slides, reelLabel, active }) {
  const mounted = useMounted();
  const [idx, setIdx] = useState(0);
  const [runningIdx, setRunningIdx] = useState(-1); // slide whose video is playing (timer runs)
  const [bufferedIdx, setBufferedIdx] = useState(-1); // slide whose video can play through
  const total = slides.length;
  const next = total ? (idx + 1) % total : 0;
  const timerRef = useRef(null);
  const videos = useRef([]);
  const sectionRef = useRef(null);
  const overlayRef = useRef(null);
  const visible = useRef(true);
  const slide = slides[idx] ?? {};

  const posterOf = (s) => sanityImageUrl(s?.poster, { width: 1920, quality: 70 });
  // The first poster is what shows the moment the loader lifts: fetch it early, at high priority.
  const firstPoster = posterOf(slides[0]);
  if (firstPoster) preload(firstPoster, { as: 'image', fetchPriority: 'high' });
  // Hero videos and posters come from Sanity's CDN: open that connection (DNS + TLS) while the
  // page is still loading, instead of when the first video is requested.
  preconnect('https://cdn.sanity.io');

  // Slides without a video run their timer straight away.
  const running = active && (runningIdx === idx || !slide.videoSrc);

  // Play the active video; pause the others once the crossfade has finished.
  useEffect(() => {
    if (!mounted) return;
    const current = videos.current[idx];
    if (current && active && visible.current) current.play()?.catch(() => {});
    const t = setTimeout(() => {
      videos.current.forEach((v, i) => {
        if (!v || i === idx) return;
        v.pause();
        if (v.currentTime) v.currentTime = 0; // start from the top next time it shows
      });
    }, FADE_MS);
    return () => clearTimeout(t);
  }, [idx, active, mounted]);

  // The visibility observer below reads these without re-subscribing.
  const idxRef = useRef(idx);
  const activeRef = useRef(active);
  useEffect(() => {
    idxRef.current = idx;
    activeRef.current = active;
  }, [idx, active]);

  // Stop decoding once the hero has scrolled away (it is covered, then gone); resume when back.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      const v = videos.current[idxRef.current];
      if (!v) return;
      if (entry.isIntersecting && activeRef.current) v.play()?.catch(() => {});
      else v.pause();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Fit the slide text to the screen. The title keeps its designed size whenever everything fits
  // between the nav and the progress bars; only when it doesn't (long titles, short or narrow
  // screens) is it scaled down, just enough. Re-checked on slide change, resize and font load.
  useEffect(() => {
    const ov = overlayRef.current;
    if (!ov) return;
    const outer = (el) => {
      const cs = getComputedStyle(el);
      return el.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
    };
    const fit = () => {
      const title = ov.querySelector('.hero-title');
      if (!title) return;
      const cs = getComputedStyle(ov);
      const room = ov.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      let f = 1;
      for (let pass = 0; pass < 3; pass++) { // re-measure: a smaller title can wrap differently
        ov.style.setProperty('--hero-fit', String(f));
        const used = [...ov.children].reduce((h, el) => h + outer(el), 0);
        if (used <= room + 0.5) break;
        const th = title.offsetHeight;
        f = Math.max(0.4, f * Math.min(0.98, (room - (used - th)) / th));
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(ov);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [idx, slides]);

  // Advance after SLIDE_MS of playback, but only once the next video can play.
  useEffect(() => {
    if (!running || total < 2) return;
    let cancelReady = () => {};
    timerRef.current = setTimeout(() => {
      const nextVideo = videos.current[next];
      const go = () => setIdx(next);
      if (!nextVideo || nextVideo.readyState >= 3 /* HAVE_FUTURE_DATA */) return go();
      // Not buffered yet (a very slow connection): make sure it is loading, then wait for it.
      if (nextVideo.preload !== 'auto') {
        nextVideo.preload = 'auto';
        nextVideo.load();
      }
      const done = () => { cleanup(); go(); };
      const cleanup = () => {
        nextVideo.removeEventListener('canplay', done);
        clearTimeout(fallback);
      };
      const fallback = setTimeout(done, READY_WAIT_MS);
      nextVideo.addEventListener('canplay', done, { once: true });
      cancelReady = cleanup;
    }, SLIDE_MS);
    return () => {
      clearTimeout(timerRef.current);
      cancelReady();
    };
  }, [running, idx, next, total]);

  const go = (i) => {
    clearTimeout(timerRef.current);
    setIdx(((i % total) + total) % total);
  };

  return (
    <section className="hero" ref={sectionRef}>
      <div className="hero-stage">
        <div className="hero-slide active">
          <div className="hero-slide-canvas">
            {mounted && slides.map((s, i) => {
              if (!s.videoSrc) return null;
              // current loads now; next loads once the current one can play through
              const load = i === idx || (i === next && bufferedIdx === idx);
              const near = i === idx || i === next; // posters: current + next
              return (
                <video
                  key={s._key ?? i}
                  ref={(el) => { videos.current[i] = el; }}
                  className={'hero-video' + (i === idx ? ' is-active' : '')}
                  muted
                  loop
                  playsInline
                  aria-hidden="true"
                  preload={load ? 'auto' : 'none'}
                  poster={near ? posterOf(s) : undefined}
                  onPlaying={i === idx ? () => setRunningIdx(i) : undefined}
                  onCanPlayThrough={i === idx ? () => setBufferedIdx(i) : undefined}
                >
                  <source src={s.videoSrc} type="video/mp4" />
                </video>
              );
            })}
          </div>
        </div>
      </div>

      <div className="hero-dots">
        {slides.map((s, i) => (
          <button key={s._key ?? i}
            className={"hero-dot " + (i === idx ? 'active' : '')}
            onClick={() => go(i)}
            aria-label={`Show ad ${i + 1}`}></button>
        ))}
      </div>

      <div className="hero-overlay" ref={overlayRef}>
        <div className="hero-tag">{slide.tag}</div>
        <h2 className="hero-title">{renderDisplayText(slide.title)}</h2>
        <div className="hero-ctas">
          <SectionCta to="#work">See our work</SectionCta>
          <SectionCta to="#hello" variant="ghost">Say hello</SectionCta>
        </div>
        <div className="hero-meta">
          <div className="hero-client">
            {slide.client}
            <span>{slide.role}</span>
          </div>
          <div className="hero-client" style={{textAlign: 'right'}}>
            {reelLabel}
            <span style={{opacity: 0.6}}>{String(idx + 1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span>
          </div>
        </div>
      </div>

      <div className="hero-progress">
        {slides.map((s, i) => (
          <div key={i + '-' + idx}
            className={"hero-progress-bar " + (running && i === idx ? 'active' : i < idx ? 'done' : '')}>
            <span></span>
          </div>
        ))}
      </div>
    </section>
  );
}
