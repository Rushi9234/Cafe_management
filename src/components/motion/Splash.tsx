'use client';

import { useEffect, useState } from 'react';
import type { CafeTheme } from '@/themes/types';

export interface SplashProps {
  theme: CafeTheme;
  skipLabel: string;
}

export function Splash({ theme, skipLabel }: SplashProps) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const key = `alandi_splash_${theme.slug}`;
    try {
      if (window.sessionStorage.getItem(key) === '1') return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Ignore storage errors in private browsing.
    }

    const showTimer = window.setTimeout(() => setVisible(true), 0);
    const fadeTimer = window.setTimeout(() => setFading(true), theme.splashDurationMs);
    const hideTimer = window.setTimeout(
      () => setVisible(false),
      theme.splashDurationMs + 450
    );

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [theme.slug, theme.splashDurationMs]);

  if (!visible) return null;

  const dismiss = () => {
    setFading(true);
    window.setTimeout(() => setVisible(false), 300);
  };

  return (
    <div
      id="splash"
      role="dialog"
      aria-label={theme.name}
      data-cafe={theme.slug}
      className={`fixed inset-0 z-50 grid place-items-center overflow-hidden text-center transition-all duration-500 ${
        fading ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          theme.slug === 'bombay'
            ? 'radial-gradient(circle at 50% 60%, #4a1606, #0b0807 65%)'
            : '#fff6f0',
        color: theme.slug === 'bombay' ? '#ffffff' : '#fff6f0',
      }}
    >
      {theme.splashVariant === 'pour' ? (
        <svg
          className="splash-pour pointer-events-none absolute inset-0 h-[112%] w-full"
          viewBox="0 0 400 800"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 0h400v730q-45 55-90 0t-90 0-90 0-130 0z"
            fill="#4a1f12"
          />
        </svg>
      ) : null}

      <div className="relative z-10 px-4">
        <h2
          className="font-[family-name:var(--disp)] text-[clamp(58px,17vw,150px)] leading-none tracking-wide"
          style={{ fontFamily: theme.displayFontVar }}
        >
          {Array.from(theme.heroTitleTop).map((ch, idx) => (
            <span
              key={`${ch}-${idx}`}
              className={`splash-letter inline-block opacity-0 ${
                theme.slug === 'bombay'
                  ? 'bg-gradient-to-b from-[#ffe25a] via-[#ff8a1c] to-[#f04a12] bg-clip-text text-transparent'
                  : 'text-[#fff6f0]'
              }`}
              style={{ animationDelay: `${idx * 70}ms` }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </h2>

        {theme.splashVariant === 'drop' ? (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {theme.stripLabels.map((lbl, idx) => (
              <span
                key={lbl}
                className="splash-label -skew-x-8 px-3 py-1.5 text-lg font-normal text-white opacity-0"
                style={{
                  fontFamily: theme.displayFontVar,
                  backgroundColor: idx === 1 ? '#ffc21a' : '#c8231b',
                  color: idx === 1 ? '#1a1009' : '#ffffff',
                  animationDelay: `${750 + idx * 120}ms`,
                }}
              >
                {lbl}
              </span>
            ))}
          </div>
        ) : (
          <p
            className="splash-sub mt-3 text-xl tracking-wide text-[#ffb27d] opacity-0"
            style={{ fontFamily: theme.displayFontVar }}
          >
            {theme.heroTitleAccent}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="absolute bottom-6 right-4 z-20 min-h-[44px] rounded-xl bg-black/35 px-4 text-sm font-semibold text-white backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
      >
        {skipLabel}
      </button>
    </div>
  );
}
