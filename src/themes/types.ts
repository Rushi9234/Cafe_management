export type CafeSlug = 'bombay' | 'mauli';

export interface CafeTheme {
  slug: CafeSlug;
  name: string;
  taglineKey: string;
  heroTitleTop: string;
  heroTitleAccent?: string;
  heroHeadlineKey: string;
  stripLabels: string[];
  marqueeItems: string[];
  discPhoto: string;
  discAlt: string;
  colorScheme: 'dark' | 'light';
  displayFontVar: string;
  splashDurationMs: number;
  splashVariant: 'drop' | 'pour';
  colors: {
    bg: string;
    card: string;
    ink: string;
    mut: string;
    line: string;
    soft2: string;
    main: string;
    onMain: string;
    acc: string;
    onAcc: string;
    btn: string;
    onBtn: string;
    heroBg: string;
    heroInk: string;
    mqBg: string;
    mqInk: string;
    night: string;
  };
}
