import { NextResponse } from "next/server";

const cache = new Map();
const TTL_MS = 5 * 60 * 1000;

async function fetchYahooDailyHistory(symbol, range = "2y") {
  if (!symbol) return null;
  const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
  for (const host of hosts) {
    try {
      const res = await fetch(
        `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${encodeURIComponent(range)}&interval=1d`,
        {
          headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(3500),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      const timestamps = result?.timestamp;
      const closes = result?.indicators?.quote?.[0]?.close;
      const currency = result?.meta?.currency || (symbol.endsWith(".JK") ? "IDR" : "USD");
      if (!Array.isArray(timestamps) || !Array.isArray(closes)) continue;

      const points = [];
      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const close = closes[i];
        if (Number.isFinite(ts) && Number.isFinite(close) && close > 0) {
          points.push({ t: ts * 1000, close });
        }
      }
      if (points.length > 0) {
        return { currency, points };
      }
    } catch {}
  }
  return null;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const items = Array.isArray(body?.assets) ? body.assets : [];
    const range = body?.range || "2y";

    if (items.length === 0) {
      return NextResponse.json({ fx: [], assets: {} });
    }

    const now = Date.now();
    const cacheKey = `${range}:${items.map((i) => `${i.id}:${i.yahooSymbol || i.symbol}`).sort().join("|")}`;
    const cached = cache.get(cacheKey);
    if (cached && now - cached.ts < TTL_MS) {
      return NextResponse.json(cached.data);
    }

    // Fetch USDIDR=X daily series alongside all liquid asset symbols
    const fxPromise = fetchYahooDailyHistory("USDIDR=X", range);
    const assetPromises = items
      .filter((a) => a && a.type !== "nonliquid")
      .map(async (a) => {
        const ySym =
          a.yahooSymbol ||
          (a.type === "crypto" ? `${String(a.symbol || "").toUpperCase()}-USD` : a.symbol);
        const series = await fetchYahooDailyHistory(ySym, range);
        return { id: a.id, series };
      });

    const [fxRes, ...assetResults] = await Promise.all([fxPromise, ...assetPromises]);

    const assetsMap = {};
    for (const entry of assetResults) {
      if (entry?.series?.points?.length) {
        assetsMap[entry.id] = entry.series;
      }
    }

    const payload = {
      fx: fxRes?.points || [],
      assets: assetsMap,
    };

    cache.set(cacheKey, { ts: now, data: payload });
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ fx: [], assets: {} });
  }
}
