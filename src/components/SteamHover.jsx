'use client';

import { useEffect } from 'react';
import { prefersReducedMotion } from '@/lib/gsap';

/**
 * Steam rising from the cursor while it's over anything marked `data-steam`, like vapour off
 * a cup of chai.
 *
 *   <button data-steam>…</button>                          normal
 *   <button data-steam="soft">…</button>                   lighter (small icon buttons)
 *   <button data-steam data-steam-tone="warm">…</button>   darker, warm vapour for light
 *                                                          (cream) surroundings
 *
 * How it looks real: steam is not lines, it's haze. Every few milliseconds a small, very faint,
 * soft-edged puff is released at the cursor. Each puff rises, slows, swells and fades, and all
 * puffs sway in one shared, slowly moving current, so neighbouring puffs drift together and
 * read as curling wisps rather than separate dots.
 *
 * Everything is drawn on a single transparent canvas fixed over the page (pointer-events: none),
 * in screen coordinates taken straight from the pointer, so the position is always exact,
 * whatever the scroll position, smooth-scroll transforms or screen size. Nothing is added to
 * the buttons themselves, so their own hover styles are untouched. The canvas only animates
 * while there is steam on screen.
 *
 * Keyboard focus (no cursor): steam rises from the top centre of the focused element.
 * Disabled on touch devices and when the visitor prefers reduced motion.
 */

// rate = puffs per second; height = roughly how far (px) the plume climbs above the cursor.
const SETTINGS = {
  normal: { rate: 60, opacity: 0.075, size: 1, height: 85 },
  soft: { rate: 42, opacity: 0.065, size: 0.8, height: 62 },
};
const TONES = {
  light: [255, 252, 246], // white vapour, for dark surroundings
  warm: [140, 124, 104], // soft taupe haze, for cream / light surroundings
};
const MAX_PUFFS = 260;
const DRAG = 1.6; // how quickly a puff's rise slows (per second)
const Z_INDEX = 1060; // above the fixed nav (1050), below the loader and draft badge

const rand = (min, max) => min + Math.random() * (max - min);

/** A soft round puff, pre-rendered once per colour and stamped for every particle. */
function makeSprite([r, g, b]) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Roughly Gaussian falloff: no visible edge or core, so overlapping puffs melt together.
  [[0, 1], [0.2, 0.82], [0.4, 0.5], [0.6, 0.22], [0.8, 0.06], [1, 0]].forEach(([at, a]) =>
    grad.addColorStop(at, `rgba(${r}, ${g}, ${b}, ${a})`),
  );
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export default function SteamHover() {
  useEffect(() => {
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!canHover || prefersReducedMotion()) return;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: String(Z_INDEX),
      visibility: 'hidden', // shown only while there is steam (see run / frame)
    });
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const sprites = { light: makeSprite(TONES.light), warm: makeSprite(TONES.warm) };
    const puffs = [];
    let source = null; // { el, cfg, tone, x, y, fromPointer }
    let carry = 0; // fractional puffs owed between frames
    let raf = 0;
    let last = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function emit(x, y, cfg, tone) {
      if (puffs.length >= MAX_PUFFS) return;
      const life = rand(1.5, 2.3);
      puffs.push({
        x: x + rand(-2.5, 2.5),
        y: y - 6 + rand(-1.5, 1.5), // just above the pointer tip
        // Initial upward speed chosen so the puff climbs ≈ cfg.height over its life
        // (speed decays exponentially, see `drag` below).
        vy: -(cfg.height * rand(0.7, 1.15) * DRAG) / (1 - Math.exp(-DRAG * life)),
        vx: rand(-9, 9), // slight sideways spread, px/s
        size: rand(8, 12) * cfg.size,
        grow: rand(5, 7.5), // a puff ends 5–7× wider than it starts: steam spreads as it cools
        life,
        age: 0,
        alpha: cfg.opacity * rand(0.6, 1),
        drift: rand(-10, 10), // each puff's own sideways lean, px over its life
        seed: rand(0, Math.PI * 2),
        sprite: sprites[tone],
      });
    }

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;

      // Release new puffs at the current source position.
      if (source) {
        if (!source.fromPointer) {
          const r = source.el.getBoundingClientRect();
          source.x = r.left + r.width / 2;
          source.y = r.top;
        }
        carry += source.cfg.rate * dt;
        while (carry >= 1) {
          carry -= 1;
          emit(source.x, source.y, source.cfg, source.tone);
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        const k = p.age / p.life; // 0 → 1
        if (k >= 1) {
          puffs.splice(i, 1);
          continue;
        }
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.vy *= Math.exp(-DRAG * dt); // drag: rises briskly off the surface, then lingers

        // Shared current: puffs at the same height sway together (so they read as one curling
        // wisp), and the sway grows the higher they get, as real steam breaks up.
        const lift = k * k;
        const sway =
          Math.sin(p.y * 0.03 + t * 1.2) * 16 * lift +
          Math.sin(p.y * 0.075 - t * 1.9 + p.seed * 0.3) * 6 * lift;
        const x = p.x + sway + p.drift * k;
        const size = p.size * (1 + (p.grow - 1) * Math.pow(k, 0.7));
        // Fade in quickly, hold, then dissolve slowly into nothing.
        const env = k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 1.8);

        ctx.globalAlpha = p.alpha * env;
        ctx.drawImage(p.sprite, x - size / 2, p.y - size * 0.55, size, size * 1.1);
      }
      ctx.globalAlpha = 1;

      raf = source || puffs.length ? requestAnimationFrame(frame) : 0;
      // Idle: hide the canvas, so the browser stops compositing a full-screen layer every frame.
      if (!raf) canvas.style.visibility = 'hidden';
    }

    function run() {
      if (raf) return;
      canvas.style.visibility = 'visible';
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function start(el, x, y, fromPointer) {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      source = {
        el,
        cfg: SETTINGS[el.dataset.steam] ?? SETTINGS.normal,
        tone: el.dataset.steamTone === 'warm' ? 'warm' : 'light',
        x,
        y,
        fromPointer,
      };
      run();
    }

    function stop(el) {
      if (source && source.el === el) source = null; // puffs already in the air fade out
    }

    const steamTarget = (node) => (node instanceof Element ? node.closest('[data-steam]') : null);

    const onOver = (e) => {
      const el = steamTarget(e.target);
      if (el && !el.contains(e.relatedTarget)) start(el, e.clientX, e.clientY, true);
    };
    const onMove = (e) => {
      if (source && source.fromPointer) {
        source.x = e.clientX;
        source.y = e.clientY;
      }
    };
    const onOut = (e) => {
      const el = steamTarget(e.target);
      if (el && !el.contains(e.relatedTarget)) stop(el);
    };
    const onFocusIn = (e) => {
      const el = steamTarget(e.target);
      if (el && el.matches(':focus-visible')) start(el, 0, 0, false);
    };
    const onFocusOut = (e) => {
      const el = steamTarget(e.target);
      if (el && !source?.fromPointer) stop(el);
    };
    // A click on a disabled-after-submit button, a scroll away, etc.: re-check the source.
    const onPointerDown = () => {
      if (source && (source.el.disabled || !source.el.isConnected)) source = null;
    };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('resize', resize);

    return () => {
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
      canvas.remove();
    };
  }, []);

  return null;
}