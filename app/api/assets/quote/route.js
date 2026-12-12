import { NextResponse } from "next/server";

const cache = new Map();
const TTL_MS = 15 * 1000;

async function fetchYahooQuotePrice(symbol) {
  if (!symbol) return null;
  const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
  for (const host of hosts) {
    try {
      const res = await fetch(
        `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`,
        {
          headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(2500),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      if (Number.isFinite(price) && price > 0) {
        const prev = Number(meta?.previousClose || meta?.chartPreviousClose || price);
        const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0;
        return {
          price,
          currency: meta?.currency || (symbol.endsWith(".JK") ? "IDR" : "USD"),
          changePct,
          source: "yahoo",
        };
      }
    } catch {}
  }
  return null;
}

async function fetchCoinGeckoPrice(coingeckoId) {
  if (!coingeckoId) return null;
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coingeckoId)}&vs_currencies=usd&include_24hr_change=true`,
      { cache: "no-store", signal: AbortSignal.timeout(2200) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const row = data?.[coingeckoId];
    if (row && Number.isFinite(row.usd)) {
      return {
        price: row.usd,
        currency: "USD",
        changePct: Number(row.usd_24h_change || 0),
        source: "coingecko",
      };
    }
  } catch {}
  return null;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") || "").trim();
  const type = searchParams.get("type") || "stock";
  const coingeckoId = (searchParams.get("coingeckoId") || "").trim();
  const yahooSymbol = (searchParams.get("yahooSymbol") || "").trim();

  const cacheKey = `${type}:${symbol}:${coingeckoId}:${yahooSymbol}`;
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL_MS) {
    return NextResponse.json(cached.data);
  }

  let quote = null;
  if (type === "crypto") {
    const ySym = yahooSymbol || `${symbol.toUpperCase()}-USD`;
    const [cg, yf] = await Promise.all([
      coingeckoId ? fetchCoinGeckoPrice(coingeckoId) : Promise.resolve(null),
      fetchYahooQuotePrice(ySym),
    ]);
    quote = cg || yf;
  } else {
    quote = await fetchYahooQuotePrice(yahooSymbol || symbol);
  }

  if (quote) {
    cache.set(cacheKey, { ts: now, data: quote });
    return NextResponse.json(quote);
  }

  return NextResponse.json({ price: null, currency: "USD", changePct: 0 });
}
