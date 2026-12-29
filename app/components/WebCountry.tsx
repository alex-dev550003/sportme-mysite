"use client";
import { useRouter } from "next/navigation";
import { webMarkets } from "../../lib/public-pricing";
import { useI18n } from "../app/i18n";

const label: Record<string,string> = {
  RO:"Țara de facturare", EN:"Billing country", FR:"Pays de facturation", DE:"Rechnungsland",
  IT:"Paese di fatturazione", ES:"País de facturación", PT:"País de faturação", PL:"Kraj rozliczenia",
  HU:"Számlázási ország", CS:"Fakturační země", TR:"Fatura ülkesi", DA:"Faktureringsland",
  SV:"Faktureringsland", NO:"Faktureringsland", IS:"Reikningsland"
};

export function WebCountry() {
  const {language, locale, visitorCountry} = useI18n();
  const router = useRouter();
  const names = new Intl.DisplayNames([locale], { type:"region" });
  const selected = visitorCountry && webMarkets.includes(visitorCountry) ? visitorCountry : "";
  return (
    <label className="my-2 flex flex-wrap items-center gap-2 text-sm">
      {label[language]}
      <select value={selected} className="min-w-0 max-w-full rounded-lg border border-current bg-transparent px-2 py-1"
        onChange={e=>{
          const country=e.currentTarget.value;
          if (!webMarkets.includes(country)) return;
          document.cookie = "sportmePremiumCountry="+country+"; Path=/; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"");
          router.refresh();
        }}>
        {!selected && <option disabled value="">EU · EUR</option>}
        {webMarkets.map(code=><option key={code} value={code} className="bg-white text-slate-900">{names.of(code)}</option>)}
      </select>
    </label>
  );
}
