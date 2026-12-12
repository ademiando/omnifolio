import { NextResponse } from "next/server";
import { searchLocalCatalog } from "@/lib/assetCatalog";

const cache = new Map();
const inFlight = new Map();
const TTL_MS = 120 * 1000;

const ALLOWED_STOCK_TYPES = new Set(["EQUITY", "ETF", "MUTUALFUND", "INDEX", "FUTURE"]);

function mapYahooQuote(it) {
  const sym = it.symbol || "";
  const isCrypto = it.quoteType === "CRYPTOCURRENCY";
  const isIndo = sym.endsWith(".JK");
  const cleanSymbol = sym.replace(".JK", "").replace(/-USD$/i, "");

  if (isCrypto) {
    return {
      id: cleanSymbol.toLowerCase(),
      symbol: cleanSymbol.toUpperCase(),
      name: it.shortname || it.longname || cleanSymbol.toUpperCase(),
      display: `${it.shortname || it.longname || cleanSymbol.toUpperCase()} (${cleanSymbol.toUpperCase()})`,
      exchange: "Crypto",
      market: "CRYPTO",
      type: "crypto",
      yahooSymbol: sym,
      image: `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanSymbol)}&background=18181b&color=10b981&rounded=true&bold=true`,
      source: "yahoo",
    };
  }

  const imgUrl = isIndo
    ? `https://assets.stockbit.com/logos/companies/${cleanSymbol}.png`
    : sym.includes(".")
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanSymbol)}&background=27272a&color=fff&rounded=true&bold=true`
    : `https://assets.parqet.com/logos/symbol/${encodeURIComponent(sym)}?format=png`;

  return {
    id: sym,
    symbol: sym,
    shortSymbol: cleanSymbol,
    name: it.shortname || it.longname || sym,
    display: `${it.shortname || it.longname || sym} (${sym})`,
    exchange: isIndo ? "IDX" : it.exchDisp || it.exchange || "US",
    market: isIndo ? "IDX" : "US",
    type: "stock",
    yahooSymbol: sym,
    image: imgUrl,
    source: "yahoo",
  };
}

async function fetchYahooSearch(q) {
  const hosts = ["query2.finance.yahoo.com", "query1.finance.yahoo.com"];
  for (const host of hosts) {
    try {
      const res = await fetch(
        `https://${host}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0&enableFuzzyQuery=false`,
        {
          headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(2500),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      if (Array.isArray(json?.quotes)) return json.quotes;
    } catch {}
  }
  return [];
}

async function fetchIdxExactFallback(ticker) {
  const clean = ticker.toUpperCase().replace(".JK", "");
  if (!/^[A-Z]{4}$/.test(clean)) return null;
  const sym = `${clean}.JK`;
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1d`,
      {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(2200),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta?.symbol || !meta?.regularMarketPrice) return null;
    const name = meta.longName || meta.shortName || clean;
    return {
      id: sym,
      symbol: sym,
      shortSymbol: clean,
      name,
      display: `${name} (${sym})`,
      exchange: "IDX",
      market: "IDX",
      type: "stock",
      yahooSymbol: sym,
      image: `https://assets.stockbit.com/logos/companies/${clean}.png`,
      source: "yahoo_idx",
      livePrice: meta.regularMarketPrice,
      currency: meta.currency || "IDR",
    };
  } catch {
    return null;
  }
}

async function fetchCoinGeckoSearch(q) {
  try {
    const res = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2200),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.coins || []).slice(0, 10).map((c) => ({
      id: c.id,
      symbol: (c.symbol || "").toUpperCase(),
      name: c.name,
      display: `${c.name} (${(c.symbol || "").toUpperCase()})`,
      exchange: c.market_cap_rank ? `Crypto #${c.market_cap_rank}` : "Crypto",
      market: "CRYPTO",
      type: "crypto",
      coingeckoId: c.id,
      yahooSymbol: `${(c.symbol || "").toUpperCase()}-USD`,
      image: c.thumb || c.large,
      source: "coingecko",
    }));
  } catch {
    return [];
  }
}

async function fetchCoinPaprikaSearch(q) {
  try {
    const res = await fetch(
      `https://api.coinpaprika.com/v1/search?q=${encodeURIComponent(q)}&c=currencies&limit=10`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.currencies || []).slice(0, 10).map((c) => ({
      id: c.name.toLowerCase().replace(/\s+/g, "-"),
      symbol: (c.symbol || "").toUpperCase(),
      name: c.name,
      display: `${c.name} (${(c.symbol || "").toUpperCase()})`,
      exchange: c.rank ? `Crypto #${c.rank}` : "Crypto",
      market: "CRYPTO",
      type: "crypto",
      yahooSymbol: `${(c.symbol || "").toUpperCase()}-USD`,
      image: `https://static.coinpaprika.com/coin/${c.id}/logo.png`,
      source: "coinpaprika",
    }));
  } catch {
    return [];
  }
}

function mergeAndRank(query, items, mode) {
  const raw = query.trim().toLowerCase();
  const clean = raw.replace(/\.jk$/i, "").replace(/-usd$/i, "");
  const dedup = new Map();

  for (const item of items) {
    if (!item || !item.symbol) continue;
    if (mode === "stock" && item.type !== "stock") continue;
    if (mode === "crypto" && item.type !== "crypto") continue;

    const key =
      item.type === "crypto"
        ? `crypto:${item.symbol.toUpperCase()}`
        : `stock:${item.symbol.toUpperCase()}`;

    const existing = dedup.get(key);
    if (!existing) {
      dedup.set(key, item);
    } else {
      // Prefer catalog or CoinGecko entries that carry official icons & coingeckoId
      if (!existing.coingeckoId && item.coingeckoId) {
        dedup.set(key, { ...existing, ...item, image: item.image || existing.image });
      } else if (existing.source === "yahoo" && item.source === "catalog") {
        dedup.set(key, { ...item, livePrice: existing.livePrice ?? item.livePrice });
      }
    }
  }

  const scoreItem = (item) => {
    const sym = (item.symbol || "").toLowerCase();
    const shortSym = sym.replace(".jk", "").replace("-usd", "");
    const name = (item.name || "").toLowerCase();
    let score = 0;

    if (sym === raw || shortSym === clean) score += 1000;
    else if (shortSym.startsWith(clean)) score += 600 - shortSym.length;
    else if (sym.startsWith(raw)) score += 550 - sym.length;
    else if (name.startsWith(clean)) score += 400;
    else if (name.includes(clean)) score += 200;

    if (item.source === "catalog") score += 120;
    if (item.source === "coingecko") score += 60;
    if (item.market === "IDX") score += 40;
    if (item.market === "US" && !sym.includes(".")) score += 30;
    return score;
  };

  return Array.from(dedup.values())
    .sort((a, b) => scoreItem(b) - scoreItem(a))
    .slice(0, 15);
}

async function performSearch(q, mode) {
  const localMatches = searchLocalCatalog(q, mode, 12);
  const clean = q.trim();
  const isFourLetterTicker = /^[a-zA-Z]{4}$/.test(clean);

  const tasks = [];

  if (mode === "stock" || mode === "all") {
    tasks.push(
      fetchYahooSearch(clean).then((quotes) =>
        quotes
          .filter((it) => ALLOWED_STOCK_TYPES.has(it.quoteType) || (mode === "all" && it.quoteType === "CRYPTOCURRENCY"))
          .map(mapYahooQuote)
      )
    );
    if (isFourLetterTicker) {
      tasks.push(fetchIdxExactFallback(clean).then((r) => (r ? [r] : [])));
    }
  }

  if (mode === "crypto" || mode === "all") {
    tasks.push(
      fetchCoinGeckoSearch(clean).then((cg) => {
        if (cg.length > 0) return cg;
        return fetchCoinPaprikaSearch(clean);
      })
    );
    if (mode === "crypto") {
      tasks.push(
        fetchYahooSearch(`${clean}-USD`).then((quotes) =>
          quotes.filter((it) => it.quoteType === "CRYPTOCURRENCY").map(mapYahooQuote)
        )
      );
    }
  }

  const settled = await Promise.all(tasks);
  const combined = [...localMatches, ...settled.flat()];
  return mergeAndRank(clean, combined, mode);
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const mode = searchParams.get("mode") || "all";

  if (!q) {
    return NextResponse.json({ results: searchLocalCatalog("", mode, 10) });
  }

  const cacheKey = `${mode}:${q.toLowerCase()}`;
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL_MS) {
    return NextResponse.json({ results: cached.results });
  }

  if (inFlight.has(cacheKey)) {
    const results = await inFlight.get(cacheKey);
    return NextResponse.json({ results });
  }

  const promise = performSearch(q, mode).finally(() => {
    inFlight.delete(cacheKey);
  });
  inFlight.set(cacheKey, promise);

  try {
    const results = await promise;
    cache.set(cacheKey, { ts: now, results });
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ results: searchLocalCatalog(q, mode, 12) });
  }
}
