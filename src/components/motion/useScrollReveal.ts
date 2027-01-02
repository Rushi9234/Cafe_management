'use client';

import { useEffect } from 'react';

/**
 * Lightweight IntersectionObserver hook that marks elements with `[data-reveal]`
 * as `[data-revealed="true"]` as they scroll into view.
 * Elements already in or above the viewport are revealed immediately,
 * and `prefers-reduced-motion: reduce` reveals everything at once.
 */
export function useScrollReveal(depsKey?: string | number) {
  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal]')
    );
    if (nodes.length === 0) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      for (const el of nodes) el.setAttribute('data-revealed', 'true');
      return;
    }

    const vh = window.innerHeight || 800;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.setAttribute('data-revealed', 'true');
      } else {
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [depsKey]);
}
