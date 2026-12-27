'use client';

import { useEffect, useState } from 'react';

export interface ScrollState {
  scrollY: number;
  progress: number;
  shrunk: boolean;
}

export function useScrollProgress(): ScrollState {
  const [state, setState] = useState<ScrollState>({
    scrollY: 0,
    progress: 0,
    shrunk: false,
  });

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, y / max));

      if (!reduced) {
        document.documentElement.style.setProperty('--sy', String(y));
        document.documentElement.style.setProperty(
          '--rot',
          `${(y * 0.32).toFixed(2)}deg`
        );
      } else {
        document.documentElement.style.setProperty('--sy', '0');
        document.documentElement.style.setProperty('--rot', '0deg');
      }

      setState({
        scrollY: y,
        progress,
        shrunk: y > 60,
      });
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return state;
}
