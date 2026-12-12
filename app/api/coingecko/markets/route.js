import { NextResponse } from "next/server";

const cache = new Map();
const TTL = 25 * 1000;

const COINGECKO_TO_SYMBOL = {
  bitcoin: { symbol: "BTC-USD", name: "Bitcoin", short: "btc" },
  ethereum: { symbol: "ETH-USD", name: "Ethereum", short: "eth" },
  solana: { symbol: "SOL-USD", name: "Solana", short: "sol" },
  binancecoin: { symbol: "BNB-USD", name: "BNB", short: "bnb" },
  ripple: { symbol: "XRP-USD", name: "XRP", short: "xrp" },
  dogecoin: { symbol: "DOGE-USD", name: "Dogecoin", short: "doge" },
  cardano: { symbol: "ADA-USD", name: "Cardano", short: "ada" },
  "avalanche-2": { symbol: "AVAX-USD", name: "Avalanche", short: "avax" },
  "the-open-network": { symbol: "TON-USD", name: "Toncoin", short: "ton" },
  chainlink: { symbol: "LINK-USD", name: "Chainlink", short: "link" },
  polkadot: { symbol: "DOT-USD", name: "Polkadot", short: "dot" },
  "matic-network": { symbol: "POL-USD", name: "Polygon", short: "pol" },
  sui: { symbol: "SUI-USD", name: "Sui", short: "sui" },
  arbitrum: { symbol: "ARB-USD", name: "Arbitrum", short: "arb" },
  optimism: { symbol: "OP-USD", name: "Optimism", short: "op" },
  near: { symbol: "NEAR-USD", name: "NEAR Protocol", short: "near" },
  aptos: { symbol: "APT-USD", name: "Aptos", short: "apt" },
  uniswap: { symbol: "UNI-USD", name: "Uniswap", short: "uni" },
  aave: { symbol: "AAVE-USD", name: "Aave", short: "aave" },
  litecoin: { symbol: "LTC-USD", name: "Litecoin", short: "ltc" },
  "bitcoin-cash": { symbol: "BCH-USD", name: "Bitcoin Cash", short: "bch" },
  cosmos: { symbol: "ATOM-USD", name: "Cosmos", short: "atom" },
  filecoin: { symbol: "FIL-USD", name: "Filecoin", short: "fil" },
  pepe: { symbol: "PEPE-USD", name: "Pepe", short: "pepe" },
  "shiba-inu": { symbol: "SHIB-USD", name: "Shiba Inu", short: "shib" },
  tron: { symbol: "TRX-USD", name: "TRON", short: "trx" },
  stellar: { symbol: "XLM-USD", name: "Stellar", short: "xlm" },
  "hedera-hashgraph": { symbol: "HBAR-USD", name: "Hedera", short: "hbar" },
  tether: { symbol: "USDT-USD", name: "Tether", short: "usdt" },
  "usd-coin": { symbol: "USDC-USD", name: "USDC", short: "usdc" },
};

async function fetchYahooFallback(idsList, symbolHints = {}) {
  const mapped = idsList
    .map((id) => {
      if (COINGECKO_TO_SYMBOL[id]) return { id, info: COINGECKO_TO_SYMBOL[id] };
      const hint = symbolHints[id];
      if (hint) {
        const clean = hint.toUpperCase().replace(/-USD$/, "");
        return { id, info: { symbol: `${clean}-USD`, name: clean, short: clean.toLowerCase() } };
      }
      return { id, info: { symbol: `${id.toUpperCase()}-USD`, name: id, short: id.toLowerCase() } };
    })
    .filter((entry) => entry.info);

  if (mapped.length === 0) return [];

  const yahooSymbols = mapped.map((m) => m.info.symbol).join(",");
  const url = `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${encodeURIComponent(yahooSymbols)}&range=1d&interval=5m`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) return [];

  const json = await res.json();
  const result = json?.spark?.result || [];
  const items = [];

  for (const row of result) {
    const match = mapped.find((m) => m.info.symbol === row.symbol);
    const meta = row.response?.[0]?.meta;
    if (!match || !meta?.regularMarketPrice) continue;
    const price = meta.regularMarketPrice;
    const prev = meta.previousClose || price;
    const change24h = price - prev;
    const pct24h = prev ? (change24h / prev) * 100 : 0;
    items.push({
      id: match.id,
      symbol: match.info.short,
      name: match.info.name,
      current_price: price,
      price_change_24h: change24h,
      price_change_percentage_24h: pct24h,
    });
  }

  return items;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const ids = searchParams.get("ids");
  const symbolsParam = searchParams.get("symbols") || "";
  if (!ids) {
    return NextResponse.json([]);
  }

  const idsList = ids
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const symbolHints = {};
  if (symbolsParam) {
    const syms = symbolsParam.split(",");
    idsList.forEach((id, i) => {
      if (syms[i]) symbolHints[id] = syms[i].trim();
    });
  }

  const cacheKey = `${ids}:${symbolsParam}`;
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL) {
    return NextResponse.json(cached.data);
  }

  try {
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids)}&price_change_percentage=24h`;
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(2500) });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        cache.set(cacheKey, { ts: now, data });
        return NextResponse.json(data);
      }
    }

    const fallback = await fetchYahooFallback(idsList, symbolHints);
    if (fallback.length > 0) {
      cache.set(cacheKey, { ts: now, data: fallback });
      return NextResponse.json(fallback);
    }

    return NextResponse.json(cached ? cached.data : []);
  } catch {
    try {
      const fallback = await fetchYahooFallback(idsList, symbolHints);
      if (fallback.length > 0) {
        cache.set(cacheKey, { ts: now, data: fallback });
        return NextResponse.json(fallback);
      }
    } catch {}
    return NextResponse.json(cached ? cached.data : []);
  }
}
