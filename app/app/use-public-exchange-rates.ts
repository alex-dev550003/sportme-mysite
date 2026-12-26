"use client";

import { useEffect, useState } from "react";
import { getCountryCurrency, getExchangeRateCycle, isRecentRateDate, type ExchangeRates } from "../../lib/public-exchange-rates";

let cached: { cycle: string; data: ExchangeRates } | undefined;
let pending: { cycle: string; promise: Promise<ExchangeRates | null> } | undefined;

function requestRates(): Promise<ExchangeRates | null> {
  const cycle = getExchangeRateCycle();
  if (cached?.cycle === cycle && isRecentRateDate(cached.data.date)) return Promise.resolve(cached.data);
  if (pending?.cycle === cycle) return pending.promise;

  const promise: Promise<ExchangeRates | null> = fetch("/api/public-exchange-rates", { cache: "no-store" })
    .then(async response => {
      if (!response.ok) return null;
      const data = await response.json() as ExchangeRates;
      if (!data || !isRecentRateDate(data.date) || !data.rates || typeof data.rates !== "object") return null;
      // Do not save an earlier day's response over a newer daily cache window.
      if (getExchangeRateCycle() === cycle) cached = { cycle, data };
      return data;
    })
    .catch(() => null)
    .finally(() => {
      if (pending?.promise === promise) pending = undefined;
    });
  pending = { cycle, promise };
  return promise;
}

export function usePublicExchangeRates(country?: string | null) {
  const [snapshot, setSnapshot] = useState<ExchangeRates | null>(null);
  const currency = getCountryCurrency(country);

  useEffect(() => {
    if (!currency) return;
    let active = true;
    const refresh = () => {
      void requestRates().then(data => { if (active) setSnapshot(data); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60 * 60 * 1000);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [currency]);

  return currency ? snapshot : null;
}
