export type CountryCode =
  | 'IN'
  | 'US'
  | 'GB'
  | 'EU'
  | 'AE'
  | 'CA'
  | 'AU'
  | 'SG'
  | 'JP'
  | 'SA'
  | 'MY'
  | 'BD';

export interface CountryCurrency {
  code: CountryCode;
  country: string;
  currency: string;
  symbol: string;
  flag: string;
  locale: string;
  decimals: number;
}

export const COUNTRIES: CountryCurrency[] = [
  { code: 'IN', country: 'India', currency: 'INR', symbol: '₹', flag: '🇮🇳', locale: 'en-IN', decimals: 0 },
  { code: 'US', country: 'United States', currency: 'USD', symbol: '$', flag: '🇺🇸', locale: 'en-US', decimals: 2 },
  { code: 'GB', country: 'United Kingdom', currency: 'GBP', symbol: '£', flag: '🇬🇧', locale: 'en-GB', decimals: 2 },
  { code: 'EU', country: 'Europe', currency: 'EUR', symbol: '€', flag: '🇪🇺', locale: 'de-DE', decimals: 2 },
  { code: 'AE', country: 'UAE', currency: 'AED', symbol: 'AED ', flag: '🇦🇪', locale: 'en-AE', decimals: 2 },
  { code: 'CA', country: 'Canada', currency: 'CAD', symbol: 'CA$', flag: '🇨🇦', locale: 'en-CA', decimals: 2 },
  { code: 'AU', country: 'Australia', currency: 'AUD', symbol: 'A$', flag: '🇦🇺', locale: 'en-AU', decimals: 2 },
  { code: 'SG', country: 'Singapore', currency: 'SGD', symbol: 'S$', flag: '🇸🇬', locale: 'en-SG', decimals: 2 },
  { code: 'JP', country: 'Japan', currency: 'JPY', symbol: '¥', flag: '🇯🇵', locale: 'ja-JP', decimals: 0 },
  { code: 'SA', country: 'Saudi Arabia', currency: 'SAR', symbol: 'SAR ', flag: '🇸🇦', locale: 'en-SA', decimals: 2 },
  { code: 'MY', country: 'Malaysia', currency: 'MYR', symbol: 'RM', flag: '🇲🇾', locale: 'en-MY', decimals: 2 },
  { code: 'BD', country: 'Bangladesh', currency: 'BDT', symbol: '৳', flag: '🇧🇩', locale: 'en-BD', decimals: 0 },
];

// Baseline fallback rates (1 INR -> target currency). Overridden by /api/exchange-rates live cache.
export const DEFAULT_INR_RATES: Record<string, number> = {
  INR: 1,
  USD: 0.0119,
  GBP: 0.0094,
  EUR: 0.011,
  AED: 0.0437,
  CAD: 0.0165,
  AUD: 0.0182,
  SGD: 0.016,
  JPY: 1.82,
  SAR: 0.0446,
  MYR: 0.0528,
  BDT: 1.42,
};

export function getCountryByCode(code?: string | null): CountryCurrency {
  const upper = String(code || 'IN').toUpperCase();
  return COUNTRIES.find((c) => c.code === upper) || COUNTRIES[0];
}

export function formatCurrencyAmount(
  amountInr: number,
  countryCode: CountryCode,
  rates?: Record<string, number>,
): string {
  const safeInr = Number.isFinite(Number(amountInr)) ? Number(amountInr) : 0;
  const info = getCountryByCode(countryCode);
  const rate =
    info.currency === 'INR'
      ? 1
      : Number(rates?.[info.currency]) > 0
        ? Number(rates?.[info.currency])
        : DEFAULT_INR_RATES[info.currency] || 1;
  const converted = safeInr * rate;
  const formatted = converted.toLocaleString(info.locale, {
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals,
  });
  return `${info.symbol}${formatted}`;
}
