'use client';

import { useEffect } from 'react';

/**
 * Marks an element with `data-offscreen` while it is outside the viewport, so CSS can pause
 * its endless animations there (see "paused while off screen" in globals.css). Off-screen
 * loops still make the compositor produce frames and burn battery even though nobody sees them.
 *
 * `margin` starts them again a little before they scroll into view.
 */
export default function usePauseOffscreen(ref, margin = '200px') {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.removeAttribute('data-offscreen');
        else el.setAttribute('data-offscreen', '');
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
}
