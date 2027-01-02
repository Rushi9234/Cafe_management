import type { CSSProperties } from 'react';
import { bombayTheme } from '@/themes/bombay';
import { mauliTheme } from '@/themes/mauli';
import type { CafeSlug } from '@/themes/types';

export type DemoThemeMode = 'dark' | 'light';

export const DEMO_THEME_KEY = 'alandi_demo_theme_v1';
export const DEMO_THEME_CHANNEL = 'alandi_demo_theme_channel_v1';

export const DEMO_THEME_CAFE_META: Record<
  DemoThemeMode,
  {
    cafeSlug: CafeSlug;
    cafeName: string;
    heroPhoto: string;
    discAlt: string;
    badgeKey: string;
  }
> = {
  dark: {
    cafeSlug: 'bombay',
    cafeName: bombayTheme.name,
    heroPhoto: bombayTheme.discPhoto,
    discAlt: bombayTheme.discAlt,
    badgeKey: 'BOMBAY Dark',
  },
  light: {
    cafeSlug: 'mauli',
    cafeName: mauliTheme.name,
    heroPhoto: mauliTheme.discPhoto,
    discAlt: mauliTheme.discAlt,
    badgeKey: 'Mauli Light',
  },
};

export const DEMO_THEME_VARS: Record<DemoThemeMode, CSSProperties> = {
  dark: {
    ['--bg' as string]: bombayTheme.colors.bg,
    ['--card' as string]: bombayTheme.colors.card,
    ['--ink' as string]: bombayTheme.colors.ink,
    ['--mut' as string]: bombayTheme.colors.mut,
    ['--line' as string]: bombayTheme.colors.line,
    ['--soft2' as string]: bombayTheme.colors.soft2,
    ['--main' as string]: bombayTheme.colors.main,
    ['--onmain' as string]: bombayTheme.colors.onMain,
    ['--acc' as string]: bombayTheme.colors.acc,
    ['--onacc' as string]: bombayTheme.colors.onAcc,
    ['--btn' as string]: bombayTheme.colors.btn,
    ['--onbtn' as string]: bombayTheme.colors.onBtn,
    ['--night' as string]: bombayTheme.colors.night,
    ['--redbg' as string]: '#4b1e16',
    ['--red' as string]: '#fca5a5',
  },
  light: {
    ['--bg' as string]: mauliTheme.colors.bg,
    ['--card' as string]: mauliTheme.colors.card,
    ['--ink' as string]: mauliTheme.colors.ink,
    ['--mut' as string]: mauliTheme.colors.mut,
    ['--line' as string]: mauliTheme.colors.line,
    ['--soft2' as string]: mauliTheme.colors.soft2,
    ['--main' as string]: mauliTheme.colors.main,
    ['--onmain' as string]: mauliTheme.colors.onMain,
    ['--acc' as string]: mauliTheme.colors.acc,
    ['--onacc' as string]: mauliTheme.colors.onAcc,
    ['--btn' as string]: mauliTheme.colors.btn,
    ['--onbtn' as string]: mauliTheme.colors.onBtn,
    ['--night' as string]: mauliTheme.colors.night,
    ['--redbg' as string]: '#fee2e2',
    ['--red' as string]: '#991b1b',
  },
};

export function loadDemoTheme(): DemoThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = window.localStorage.getItem(DEMO_THEME_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveDemoTheme(mode: DemoThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_THEME_KEY, mode);
  } catch {
    // ignore storage errors
  }
  try {
    const ch = new BroadcastChannel(DEMO_THEME_CHANNEL);
    ch.postMessage({ mode });
    ch.close();
  } catch {
    // BroadcastChannel unsupported
  }
}

export function subscribeDemoTheme(cb: (mode: DemoThemeMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(DEMO_THEME_CHANNEL);
    ch.onmessage = () => cb(loadDemoTheme());
  } catch {
    ch = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === DEMO_THEME_KEY) cb(loadDemoTheme());
  };
  window.addEventListener('storage', onStorage);
  return () => {
    ch?.close();
    window.removeEventListener('storage', onStorage);
  };
}
