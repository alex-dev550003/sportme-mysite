type StorePrices = { googlePlay?: string; appStore?: string; note: string };
type Rate = readonly [amount: number, currency: string];
type MarketRates = { googlePlay: Rate; appStore?: Rate };

// November 26 approved monthly storefront grids. Google Play prices are for new
// purchases; Apple prices are saved rates, not a claim of public availability.
const euroMarkets = new Set("AT BE BG CY HR EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES".split(" "));
const euroRates: MarketRates = { googlePlay: [4.8, "EUR"], appStore: [4.79, "EUR"] };
const localRates = new Map<string, MarketRates>([
  ["RO", { googlePlay: [28.8, "RON"], appStore: [28.49, "RON"] }],
  ["CZ", { googlePlay: [116.8, "CZK"], appStore: [115, "CZK"] }],
  ["DK", { googlePlay: [35.8, "DKK"], appStore: [35, "DKK"] }],
  ["CH", { googlePlay: [3.8, "CHF"], appStore: [3.8, "CHF"] }],
  ["IS", { googlePlay: [4.8, "EUR"], appStore: [4.79, "USD"] }],
  ["LI", { googlePlay: [3.8, "CHF"] }],
  ["NO", { googlePlay: [50.8, "NOK"], appStore: [50, "NOK"] }],
  ["PL", { googlePlay: [20.8, "PLN"], appStore: [20.49, "PLN"] }],
  ["GB", { googlePlay: [3.8, "GBP"], appStore: [3.79, "GBP"] }],
  ["SE", { googlePlay: [54.8, "SEK"], appStore: [54, "SEK"] }],
  ["TR", { googlePlay: [268, "TRY"], appStore: [264.99, "TRY"] }],
  ["HU", { googlePlay: [1790, "HUF"], appStore: [1790, "HUF"] }],
]);

function displayRate([amount, currency]: Rate, romanian: boolean) {
  const digits = ["HUF", "TRY", "SEK"].includes(currency) && Number.isInteger(amount) ? 0 : 2;
  const value = new Intl.NumberFormat(romanian ? "ro-RO" : "en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
  const label = currency === "EUR" ? "€" : currency === "RON" && romanian ? "lei" : currency;
  return `${value} ${label}/${romanian ? "lună" : "month"}`;
}

export function getManagerPremiumPrices(language: string, country?: string | null): StorePrices {
  const romanian = language === "RO";
  const market = country?.trim().toUpperCase() ?? "";
  const rates = euroMarkets.has(market) ? euroRates : localRates.get(market);
  const note = romanian
    ? "Prețul final apare în magazin înainte de confirmarea achiziției."
    : "The final price appears in the store before you confirm your purchase.";
  if (!rates) return { note };

  return {
    googlePlay: `${romanian ? "Google Play (achiziții noi)" : "Google Play (new purchases)"}: ${displayRate(rates.googlePlay, romanian)}.`,
    appStore: rates.appStore
      ? `${romanian ? "App Store (tarif salvat)" : "App Store (saved price)"}: ${displayRate(rates.appStore, romanian)}. ${romanian ? "Versiunea iOS este în evaluare la Apple." : "The iOS version is under Apple review."}`
      : undefined,
    note,
  };
}

export function getManagerPremiumFaq(language: string, country?: string | null) {
  const { googlePlay, appStore, note } = getManagerPremiumPrices(language, country);
  return {
    question: language === "RO" ? "Cât costă SportMe Manager Premium?" : "How much does SportMe Manager Premium cost?",
    answer: [googlePlay, appStore, note].filter(Boolean).join(" "),
  };
}
