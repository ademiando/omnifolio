import { NextResponse } from "next/server";

const cache = new Map();
const TTL = 15 * 1000;

async function fetchChartFallback(symbol) {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`,
      {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result?.meta?.regularMarketPrice) return null;
    return { symbol, response: [{ meta: result.meta }] };
  } catch {
    return null;
  }
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const symbols = (searchParams.get("symbols") || "").trim();
  if (!symbols) {
    return NextResponse.json({ spark: { result: [] } });
  }

  const cacheKey = symbols;
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL) {
    return NextResponse.json(cached.data);
  }

  try {
    const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(symbols)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "application/json, text/plain, */*",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(2800),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.spark?.result?.length) {
        cache.set(cacheKey, { ts: now, data });
        return NextResponse.json(data);
      }
    }
  } catch {}

  // Fallback: parallel chart v8 calls per symbol
  const list = symbols
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const fallbackRows = (await Promise.all(list.map(fetchChartFallback))).filter(Boolean);
  if (fallbackRows.length > 0) {
    const payload = { spark: { result: fallbackRows } };
    cache.set(cacheKey, { ts: now, data: payload });
    return NextResponse.json(payload);
  }

  return NextResponse.json(cached ? cached.data : { spark: { result: [] } });
}
