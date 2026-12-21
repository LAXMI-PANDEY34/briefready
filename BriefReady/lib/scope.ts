import type { Finding, Kind } from './model';

export type Package = {
  name: string;
  price: number | null;
  days: number | null;
  features: string[];
  demo?: number;
};
export type Scope = {
  kind: Kind;
  brand: string;
  currency: string;
  packages: Package[];
  headline: string;
  about: string;
  contact: string;
  items: { name: string; price: number | null }[];
};

export const currencies = Intl.supportedValuesOf('currency');
export function currencyOf(text: string) {
  const symbol = text.match(/₹|€|£|\brs\.?(?=\s|\d)|\b(?:rupees?|euros?|dollars?|pounds?)\b|\$/i)?.[0];
  const code = text
    .toUpperCase()
    .match(/(?<![A-Z])[A-Z]{3}(?![A-Z])/g)
    ?.find((word) => currencies.includes(word));
  if (code) return code;
  if (!symbol) return undefined;
  if (/₹|^rs|rupee/i.test(symbol)) return 'INR';
  if (/€|euro/i.test(symbol)) return 'EUR';
  if (/£|pound/i.test(symbol)) return 'GBP';
  return 'USD';
}

export function money(value: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}
export function duration(days: number) {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}
export function estimate(scope: Scope, tier: number) {
  const { price, days } = scope.packages[tier];
  return [
    price === null ? '' : `${money(price, scope.currency)} ${scope.currency}`,
    days && duration(days),
  ]
    .filter(Boolean)
    .join(' · ');
}

// Only the proposed package values, not private answers, can become client options.
export function choicesFor(f: Finding, scope?: Scope) {
  if (f.label !== 'Timeline' && f.label !== 'Budget') return f.choices;
  const options = scope?.packages.flatMap(({ price, days }) => {
    if (f.label === 'Timeline') return days ? [duration(days)] : [];
    if (price === null) return [];
    const formatted = money(price, scope.currency);
    return [currencyOf(formatted) === scope.currency ? formatted : `${formatted} ${scope.currency}`];
  });
  const unique = [...new Set(options)];
  return unique.length > 1 ? unique : [];
}

export function budgetBelow(text: string, price: number, currency: string) {
  const unit = currencyOf(text);
  if (unit !== currency || /above|over|at least|\+/i.test(text)) return false;
  const amounts = Array.from(
    text.replaceAll(',', '').matchAll(/(\d+(?:\.\d+)?)\s*(k|lakhs?|m)?\b/gi),
    ([, value, scale]) =>
      Number(value) * (!scale ? 1 : /^k/i.test(scale) ? 1e3 : /^m/i.test(scale) ? 1e6 : 1e5),
  );
  const limit = Math.max(...amounts);
  return amounts.length > 0 && (limit < price || (/under|below/i.test(text) && limit === price));
}
export function windowDays(text: string) {
  const match = text.match(/(\d+)\s*(week|day)s?\b/i);
  return match ? Number(match[1]) * (/week/i.test(match[2]) ? 7 : 1) : null;
}
