'use client';

import { ScrollSmoother, ScrollTrigger, prefersReducedMotion } from '@/lib/gsap';

// How long a programmatic jump is considered "in flight" (covers ScrollSmoother catching up).
const JUMP_MS = 1600;
let jumpUntil = 0;

/** True while scrollToSection() is moving the page, so sections don't hold or hijack it. */
export const isJumping = () => typeof performance !== 'undefined' && performance.now() < jumpUntil;

/**
 * Bring a section into view: `scrollToSection('#work')`.
 *
 * A section can say where a visitor should land by registering a ScrollTrigger whose `id` is the
 * section's id (without '#'). The page then scrolls to the END of that trigger. SayHello does
 * this, so "Say hello" lands on the finished postcard, not on the start of its animation.
 *
 * Returns false when the target doesn't exist (the caller then lets the link behave normally).
 */
export function scrollToSection(hash) {
  const target = hash && document.querySelector(hash);
  if (!target) return false;
  const landing = ScrollTrigger.getById(hash.slice(1));
  const smoother = ScrollSmoother.get();
  jumpUntil = performance.now() + JUMP_MS;
  if (smoother) {
    if (landing) smoother.scrollTo(landing.end, true);
    else smoother.scrollTo(target, true, 'top top');
    return true;
  }
  const y = landing ? landing.end : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  return true;
}
