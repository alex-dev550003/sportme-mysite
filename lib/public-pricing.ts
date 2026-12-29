// Standard monthly prices for new subscriptions, selected by visitor country.
// Countries without a specific tariff (including unknown locations) use EUR.
type MonthlyPrice = readonly [value: number, currency: string];
const defaultPrice: MonthlyPrice = [6.90, "EUR"];
const countryPrices = new Map<string, MonthlyPrice>([
  ["CH", [5, "CHF"]],
  ["LI", [5, "CHF"]],
  ["CZ", [149, "CZK"]],
  ["DK", [49, "DKK"]],
  ["GB", [5.90, "GBP"]],
  ["HU", [2490, "HUF"]],
  ["IS", [6.90, "USD"]],
  ["NO", [79, "NOK"]],
  ["PL", [24.99, "PLN"]],
  ["RO", [36.49, "RON"]],
  ["SE", [79, "SEK"]],
  ["TR", [399.99, "TRY"]],
]);

const pricingCopy = {
  RO: ["ro-RO", "lună", "Cât costă SportMe Manager Premium?"],
  EN: ["en-GB", "month", "How much does SportMe Manager Premium cost?"],
  FR: ["fr-FR", "mois", "Combien coûte SportMe Manager Premium ?"],
  DE: ["de-DE", "Monat", "Wie viel kostet SportMe Manager Premium?"],
  IT: ["it-IT", "mese", "Quanto costa SportMe Manager Premium?"],
  ES: ["es-ES", "mes", "¿Cuánto cuesta SportMe Manager Premium?"],
  PT: ["pt-PT", "mês", "Quanto custa o SportMe Manager Premium?"],
  PL: ["pl-PL", "miesiąc", "Ile kosztuje SportMe Manager Premium?"],
  HU: ["hu-HU", "hó", "Mennyibe kerül a SportMe Manager Premium?"],
  CS: ["cs-CZ", "měsíc", "Kolik stojí SportMe Manager Premium?"],
  DA: ["da-DK", "måned", "Hvad koster SportMe Manager Premium?"],
  SV: ["sv-SE", "månad", "Vad kostar SportMe Manager Premium?"],
  NO: ["nb-NO", "måned", "Hva koster SportMe Manager Premium?"],
  IS: ["is-IS", "mánuður", "Hvað kostar SportMe Manager Premium?"],
  TR: ["tr-TR", "ay", "SportMe Manager Premium ne kadar?"],
} as const;

function getPricingCopy(language: string) {
  return Object.prototype.hasOwnProperty.call(pricingCopy, language)
    ? pricingCopy[language as keyof typeof pricingCopy]
    : pricingCopy.EN;
}

export function getManagerPremiumPrices(language: string, country?: string | null) {
  const [locale, period] = getPricingCopy(language);
  const [value, currency] = countryPrices.get(country?.trim().toUpperCase() ?? "") ?? defaultPrice;
  const digits = Number.isInteger(value) ? 0 : 2;
  const format = { minimumFractionDigits: digits, maximumFractionDigits: digits };

  // Keep the site's established € and lei labels. Localize other currencies
  // with their standard symbol or currency code for the selected language.
  let amount: string;
  if (currency === "EUR" || currency === "RON") {
    const unit = currency === "EUR" ? "€" : language === "RO" ? "lei" : "RON";
    amount = `${new Intl.NumberFormat(locale, format).format(value)} ${unit}`;
  } else {
    amount = new Intl.NumberFormat(locale, { ...format, style: "currency", currency }).format(value);
  }

  return { price: `${amount}/${period}`, amount, period };
}

export function getManagerPremiumFaq(language: string, country?: string | null) {
  return {
    question: getPricingCopy(language)[2],
    answer: getManagerPremiumPrices(language, country).price,
  };
}
