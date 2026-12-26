import { unstable_cache } from "next/cache";
import { getExchangeRateCycle, isRecentRateDate, parseEcbRates } from "../../../lib/public-exchange-rates";

const ECB_DAILY_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

async function loadExchangeRates() {
  const response = await fetch(ECB_DAILY_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("ECB rate feed unavailable");
  const snapshot = parseEcbRates(await response.text());
  if (!isRecentRateDate(snapshot.date)) throw new Error("ECB reference rates are stale");
  return snapshot;
}

export async function GET() {
  try {
    const getRates = unstable_cache(loadExchangeRates, ["sportme-ecb-eur-rates-v1", getExchangeRateCycle()], { revalidate: 86400 });
    const data = await getRates();
    if (!isRecentRateDate(data.date)) throw new Error("ECB reference rates are stale");
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // The advertised EUR price stays visible even when the exchange feed is unavailable.
    return Response.json({ error: "Exchange rates unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
