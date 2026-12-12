// app/api/coingecko/price/route.js
import { NextResponse } from "next/server";

const cache = new Map();
const TTL = 30 * 1000;

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const ids = searchParams.get("ids");
  const vs_currencies = searchParams.get("vs_currencies") || "usd";

  if (!ids) {
    return NextResponse.json({ error: "Missing ids param" }, { status: 400 });
  }

  const cacheKey = `${ids}:${vs_currencies}`;
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL) {
    return NextResponse.json(cached.data);
  }

  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=${encodeURIComponent(vs_currencies)}`;
    const res = await fetch(url, { cache: "no-store" });

    if (!res.ok) {
      if (cached) return NextResponse.json(cached.data);
      return NextResponse.json({});
    }

    const data = await res.json();
    if (data && !data.status) {
      cache.set(cacheKey, { ts: now, data });
      return NextResponse.json(data);
    }
    return NextResponse.json(cached ? cached.data : {});
  } catch {
    return NextResponse.json(cached ? cached.data : {});
  }
}
