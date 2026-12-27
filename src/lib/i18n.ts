import messages from '../../messages/messages.json';

export const LANGS = ['en', 'hi', 'mr'] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_COOKIE = 'alandi_lang';

type MessageDict = Record<string, string>;
const CATALOG: Record<Lang, MessageDict> = messages;

export function normalizeLang(value?: string | null): Lang {
  if (value === 'hi' || value === 'mr' || value === 'en') {
    return value;
  }
  return 'en';
}

export function getMessages(lang: Lang): MessageDict {
  return CATALOG[lang] ?? CATALOG.en;
}

export function t(
  lang: Lang,
  key: string,
  vars?: Record<string, string | number>
): string {
  const dict = CATALOG[lang] ?? CATALOG.en;
  let text = dict[key] ?? CATALOG.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}
