import { describe, expect, it } from 'vitest';
import { getMessages, LANGS, normalizeLang, t } from '@/lib/i18n';

describe('i18n helpers', () => {
  it('has matching keys in en, hi, and mr including new labels', () => {
    const enKeys = Object.keys(getMessages('en')).sort();
    for (const lang of LANGS) {
      expect(Object.keys(getMessages(lang)).sort()).toEqual(enKeys);
    }
    for (const key of ['Last 30 days', 'Jain', 'Egg', 'Nuts', 'Milk', 'Jain option', 'Contains egg', 'Contains nuts', 'Contains milk', 'Ask the cafe']) {
      for (const lang of LANGS) {
        expect(getMessages(lang)[key]).toBeTruthy();
      }
    }
  });

  it('interpolates variables and handles keys with dots', () => {
    expect(t('en', 'Order {n} sent to the kitchen', { n: 48 })).toBe('Order 48 sent to the kitchen');
    expect(t('en', 'The cafe is not taking orders right now.')).toBe('The cafe is not taking orders right now.');
    expect(t('hi', 'Add to order, {p}', { p: '₹224' })).toBe('ऑर्डर में जोड़ें, ₹224');
    expect(t('mr', 'Table {n}', { n: 4 })).toBe('टेबल 4');
  });

  it('normalizes unknown languages to en', () => {
    expect(normalizeLang('fr')).toBe('en');
    expect(normalizeLang(null)).toBe('en');
    expect(normalizeLang('mr')).toBe('mr');
  });
});
