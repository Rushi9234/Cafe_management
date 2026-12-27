import type { Lang } from './i18n';

export function assertIntegerPaise(paise: number, label = 'amount'): number {
  if (!Number.isInteger(paise) || !Number.isFinite(paise)) {
    throw new RangeError(`${label} must be an integer in paise`);
  }
  return paise;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError('rupees must be a non-negative finite number');
  }
  return Math.round(rupees * 100);
}

export function addPaise(...amounts: number[]): number {
  let total = 0;
  for (const amount of amounts) {
    total += assertIntegerPaise(amount);
  }
  return total;
}

export function multiplyPaise(unitPaise: number, qty: number): number {
  assertIntegerPaise(unitPaise, 'unitPaise');
  if (!Number.isInteger(qty) || qty < 0) {
    throw new RangeError('qty must be a non-negative integer');
  }
  return unitPaise * qty;
}

const LOCALE_BY_LANG: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN-u-nu-latn',
  mr: 'mr-IN-u-nu-latn',
};

export function formatPaise(paise: number, lang: Lang = 'en'): string {
  assertIntegerPaise(paise);
  const rupees = paise / 100;
  const hasFraction = paise % 100 !== 0;
  return new Intl.NumberFormat(LOCALE_BY_LANG[lang], {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(rupees);
}
