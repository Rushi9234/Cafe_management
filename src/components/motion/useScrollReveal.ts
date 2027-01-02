'use client';

import { useEffect } from 'react';

/**
 * Lightweight IntersectionObserver hook that marks elements with `[data-reveal]`
 * as `[data-revealed="true"]` as they scroll into view so they animate in smoothly.
 * Base CSS keeps `[data-reveal]` visible (`opacity: 1`), so cards can never get
 * stuck invisible on slow devices, incognito, or fast scrolling.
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

    const reveal = (el: Element) => {
      el.setAttribute('data-revealed', 'true');
    };

    const vh = window.innerHeight || 800;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.01, rootMargin: '80px 0px 80px 0px' }
    );

    for (const el of nodes) {
      if (el.getAttribute('data-revealed') === 'true') continue;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 1.1 && rect.bottom > -80) {
        reveal(el);
      } else {
        observer.observe(el);
      }
    }

    const onScroll = () => {
      const h = window.innerHeight || 800;
      for (const el of nodes) {
        if (el.getAttribute('data-revealed') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (rect.top < h * 1.1 && rect.bottom > -80) {
          reveal(el);
          observer.unobserve(el);
        }
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [depsKey]);
}
