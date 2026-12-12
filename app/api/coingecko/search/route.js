// app/api/coingecko/search/route.js
import { NextResponse } from "next/server";

const cache = new Map();
const TTL = 60 * 1000;

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("query") || "").trim();
  if (!query) {
    return NextResponse.json({ coins: [] });
  }

  const cacheKey = query.toLowerCase();
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < TTL) {
    return NextResponse.json(cached.data);
  }

  try {
    const url = `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`;
    const res = await fetch(url, { cache: "no-store" });

    if (!res.ok) {
      return NextResponse.json(cached ? cached.data : { coins: [] });
    }

    const data = await res.json();
    if (data && Array.isArray(data.coins)) {
      cache.set(cacheKey, { ts: now, data });
      return NextResponse.json(data);
    }
    return NextResponse.json(cached ? cached.data : { coins: [] });
  } catch {
    return NextResponse.json(cached ? cached.data : { coins: [] });
  }
}
