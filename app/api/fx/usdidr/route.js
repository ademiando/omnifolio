import { NextResponse } from "next/server";

let cachedRate = null;
const TTL_MS = 15 * 1000;

async function fetchYahooSpotFx() {
  const endpoints = [
    "https://query1.finance.yahoo.com/v8/finance/chart/USDIDR=X?range=1d&interval=1m",
    "https://query2.finance.yahoo.com/v8/finance/chart/USDIDR=X?range=1d&interval=1m",
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      if (Number.isFinite(price) && price > 5000 && price < 50000) {
        const prev = Number(meta?.previousClose || meta?.chartPreviousClose || price);
        const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0;
        return {
          rate: price,
          previousClose: prev,
          changePct,
          source: "yahoo_fx",
          marketTime: meta?.regularMarketTime ? meta.regularMarketTime * 1000 : Date.now(),
        };
      }
    } catch {}
  }
  return null;
}

async function fetchFrankfurterFx() {
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=USD&to=IDR", {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const rate = Number(json?.rates?.IDR);
    if (Number.isFinite(rate) && rate > 5000) {
      return { rate, previousClose: rate, changePct: 0, source: "frankfurter", marketTime: Date.now() };
    }
  } catch {}
  return null;
}

async function fetchErApiFx() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const rate = Number(json?.rates?.IDR);
    if (Number.isFinite(rate) && rate > 5000) {
      return { rate, previousClose: rate, changePct: 0, source: "er_api", marketTime: Date.now() };
    }
  } catch {}
  return null;
}

async function fetchCurrencyCdnFx() {
  try {
    const res = await fetch(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
      { cache: "no-store", signal: AbortSignal.timeout(2500) }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const rate = Number(json?.usd?.idr);
    if (Number.isFinite(rate) && rate > 5000) {
      return { rate, previousClose: rate, changePct: 0, source: "currency_api", marketTime: Date.now() };
    }
  } catch {}
  return null;
}

export async function GET() {
  const now = Date.now();
  if (cachedRate && now - cachedRate.fetchedAt < TTL_MS) {
    return NextResponse.json(cachedRate.payload);
  }

  // Try real-time Yahoo spot FX first; race fast fallbacks if it fails
  let live = await fetchYahooSpotFx();
  if (!live) {
    const fallbacks = await Promise.all([fetchFrankfurterFx(), fetchCurrencyCdnFx(), fetchErApiFx()]);
    live = fallbacks.find(Boolean) || null;
  }

  if (live) {
    const payload = {
      ...live,
      updatedAt: now,
    };
    cachedRate = { fetchedAt: now, payload };
    return NextResponse.json(payload);
  }

  if (cachedRate) {
    return NextResponse.json(cachedRate.payload);
  }

  return NextResponse.json(
    { rate: 18400, previousClose: 18400, changePct: 0, source: "fallback", updatedAt: now },
    { status: 200 }
  );
}
