export const webMarkets = "RO AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT SK SI ES SE".split(" ");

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
  const domestic = country?.trim().toUpperCase() === "RO";
  const unit = domestic ? (language === "RO" ? "lei" : "RON") : "€";
  const number = new Intl.NumberFormat(locale, {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const amount = number.format(domestic ? 36.49 : 6.9) + " " + unit;
  return { price: `${amount}/${period}`, amount, period };
}

export function getManagerPremiumFaq(language: string, country?: string | null) {
  return {
    question: getPricingCopy(language)[2],
    answer: getManagerPremiumPrices(language, country).price,
  };
}
