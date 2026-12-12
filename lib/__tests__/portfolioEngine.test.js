import test from "node:test";
import assert from "node:assert/strict";
import {
  recalculatePortfolioFromTransactions,
  computeDerivedPortfolioData,
  buildEquitySeries,
  computePeriodReturns,
  serializeTransactionsCsv,
  parseTransactionsCsv,
} from "../portfolioEngine";
import { searchLocalCatalog } from "../assetCatalog";

test("recalculatePortfolioFromTransactions tracks locked IDR cash and average cost", () => {
  const txs = [
    { id: "1", type: "deposit", amount: 10000000, date: 1000 },
    {
      id: "2",
      type: "buy",
      assetId: "stock:BBCA.JK",
      qty: 100,
      pricePerUnit: 0.5,
      cost: 50,
      costIDR: 800000,
      date: 2000,
      symbol: "BBCA.JK",
      name: "Bank Central Asia",
      assetStub: { id: "stock:BBCA.JK", type: "stock", symbol: "BBCA.JK", name: "Bank Central Asia" },
    },
    {
      id: "3",
      type: "sell",
      assetId: "stock:BBCA.JK",
      qty: 40,
      pricePerUnit: 0.6,
      proceeds: 24,
      proceedsIDR: 384000,
      realized: 4,
      date: 3000,
      symbol: "BBCA.JK",
      name: "Bank Central Asia",
    },
  ];

  const { assets, financialSummaries } = recalculatePortfolioFromTransactions(txs, 18400);
  assert.equal(financialSummaries.tradingBalance, 9584000);
  assert.equal(financialSummaries.realizedUSD, 4);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].shares, 60);
  assert.equal(assets[0].investedUSD, 30);

  const derived = computeDerivedPortfolioData({
    assets,
    financialSummaries,
    transactions: txs,
    usdIdr: 18400,
    nowTime: 4000,
  });
  assert.equal(derived.tradeStats.trades, 1);
  assert.equal(derived.tradeStats.winRate, 100);

  const series = buildEquitySeries({
    transactions: txs,
    assets,
    usdIdr: 18400,
    totalEquity: derived.totalEquity,
    nowTime: 4000,
  });
  assert.ok(series.length >= 4);
  assert.equal(series[0].v, 0);
  assert.equal(series[series.length - 1].v, derived.totalEquity);
});

test("buildEquitySeries preserves historical price accuracy without retroactively applying future prices", () => {
  const day = 86400000;
  const t0 = Date.UTC(2026, 0, 1);
  const t1 = t0 + day;
  const t2 = t0 + 3 * day;
  const now = t0 + 5 * day;

  const txs = [
    { id: "d1", type: "deposit", amount: 18400000, date: t0 },
    {
      id: "b1",
      type: "buy",
      assetId: "AAPL",
      qty: 10,
      pricePerUnit: 100,
      cost: 1000,
      costIDR: 18400000,
      date: t1,
      symbol: "AAPL",
      name: "Apple Inc.",
      assetStub: { id: "AAPL", type: "stock", symbol: "AAPL", name: "Apple Inc." },
    },
  ];

  // Live price is $200 today, but on t1 it was $100 and on t2 it was $150
  const assets = [{ id: "AAPL", symbol: "AAPL", type: "stock", shares: 10, avgPrice: 100, investedUSD: 1000, lastPriceUSD: 200 }];
  const historicalPrices = {
    fx: [{ t: t0, close: 18400 }],
    assets: {
      AAPL: {
        currency: "USD",
        points: [
          { t: t1, close: 100 },
          { t: t2, close: 150 },
        ],
      },
    },
  };

  const totalEquity = 10 * 200 * 18400; // Rp 36,800,000
  const series = buildEquitySeries({
    transactions: txs,
    assets,
    usdIdr: 18400,
    totalEquity,
    historicalPrices,
    nowTime: now,
  });

  const atBuy = series.find((p) => p.t === t1);
  const atMid = series.find((p) => p.t === t2);
  const atEnd = series[series.length - 1];

  assert.equal(atBuy?.v, 18400000);
  assert.equal(atMid?.v, 27600000);
  assert.equal(atEnd?.v, 36800000);

  const returns = computePeriodReturns(series, "Monthly");
  assert.equal(returns.length, 1);
  // Deposit 18.4M -> End 36.8M => true gain is 18.4M (100%)
  assert.equal(returns[0].pnl, 18400000);
});

test("CSV serialize and parse roundtrip preserves buy/deposit transactions", () => {
  const txs = [
    { id: "d1", type: "deposit", amount: 5000000, date: 1700000000000 },
    {
      id: "b1",
      type: "buy",
      assetId: "crypto:bitcoin",
      qty: 0.1,
      pricePerUnit: 50000,
      cost: 5000,
      costIDR: 80000000,
      date: 1700000005000,
      symbol: "BTC",
      name: "Bitcoin",
      assetStub: { id: "bitcoin", type: "crypto", symbol: "BTC", name: "Bitcoin", coingeckoId: "bitcoin" },
    },
  ];

  const csv = serializeTransactionsCsv(txs);
  const parsed = parseTransactionsCsv(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].type, "deposit");
  assert.equal(parsed[0].amount, 5000000);
  assert.equal(parsed[1].type, "buy");
  assert.equal(parsed[1].assetStub.coingeckoId, "bitcoin");
});

test("searchLocalCatalog instantly returns IDX, US, and Crypto matches", () => {
  const idx = searchLocalCatalog("bbca", "all");
  assert.equal(idx[0]?.symbol, "BBCA.JK");

  const us = searchLocalCatalog("nvda", "stock");
  assert.equal(us[0]?.symbol, "NVDA");

  const crypto = searchLocalCatalog("btc", "crypto");
  assert.equal(crypto[0]?.symbol, "BTC");
});
