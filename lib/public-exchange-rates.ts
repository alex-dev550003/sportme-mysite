export type ExchangeRates = { date: string; rates: Record<string, number> };

// Countries and territories with currencies covered by the ECB daily EUR feed.
// EUR markets and unlisted currencies intentionally have no secondary price.
const countryCurrencies: Record<string, string> = {
  RO: "RON", CZ: "CZK", DK: "DKK", FO: "DKK", GL: "DKK", HU: "HUF",
  PL: "PLN", SE: "SEK", NO: "NOK", SJ: "NOK", IS: "ISK",
  GB: "GBP", GG: "GBP", JE: "GBP", IM: "GBP", CH: "CHF", LI: "CHF", TR: "TRY",
  US: "USD", PR: "USD", GU: "USD", VI: "USD", AS: "USD", MP: "USD",
  EC: "USD", SV: "USD", TL: "USD", CA: "CAD", AU: "AUD", NZ: "NZD",
  JP: "JPY", CN: "CNY", HK: "HKD", SG: "SGD", KR: "KRW",
  IN: "INR", ID: "IDR", MY: "MYR", PH: "PHP", TH: "THB",
  MX: "MXN", BR: "BRL", ZA: "ZAR", IL: "ILS",
};

export function getCountryCurrency(country?: string | null): string | undefined {
  const code = country?.trim().toUpperCase() ?? "";
  return Object.prototype.hasOwnProperty.call(countryCurrencies, code) ? countryCurrencies[code] : undefined;
}

export function parseEcbRates(xml: string): ExchangeRates {
  const date = xml.match(/<Cube\b[^>]*\btime\s*=\s*['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  if (!date) throw new Error("Missing ECB rate date");
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error("Invalid ECB rate date");
  }

  const rates: Record<string, number> = {};
  for (const match of xml.matchAll(/<Cube\b[^>]*>/g)) {
    const currency = match[0].match(/\bcurrency\s*=\s*['"]([A-Z]{3})['"]/)?.[1];
    const rawRate = match[0].match(/\brate\s*=\s*['"](\d+(?:\.\d+)?)['"]/)?.[1];
    const rate = Number(rawRate);
    if (currency && Number.isFinite(rate) && rate > 0) rates[currency] = rate;
  }
  if (!Object.keys(rates).length) throw new Error("No valid ECB rates");
  return { date, rates };
}

// Start a new daily cache window at 17:00 Central European local time,
// after the ECB's usual 16:00 publication, including daylight-saving changes.
export function getExchangeRateCycle(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find(value => value.type === type)?.value);
  const date = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  if (part("hour") < 17) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function isRecentRateDate(date: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const published = Date.parse(`${date}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const ageDays = (today - published) / 86_400_000;
  return Number.isFinite(ageDays) && new Date(published).toISOString().slice(0, 10) === date && ageDays >= 0 && ageDays <= 7;
}

export function getLocalEquivalent(amountEUR: number, language: string, locale: string, country?: string | null, snapshot?: ExchangeRates | null): string | undefined {
  const currency = getCountryCurrency(country);
  const rate = currency && snapshot && isRecentRateDate(snapshot.date) ? snapshot.rates[currency] : undefined;
  if (!currency || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return undefined;
  const converted = amountEUR * rate;
  if (!Number.isFinite(converted)) return undefined;
  const digits = ["HUF", "ISK", "JPY", "KRW", "IDR"].includes(currency) ? 0 : 2;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(converted);
  return `≈ ${formatted} ${currency === "RON" && language === "RO" ? "lei" : currency}`;
}
