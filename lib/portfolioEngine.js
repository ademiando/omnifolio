import { toNum } from "./formatters";

export function ensureNumericAsset(a) {
  return {
    ...a,
    id: a.id || `${a.type}:${a.symbol}:${Math.random()}`,
    name: a.name || a.symbol,
    shares: toNum(a.shares || 0),
    avgPrice: toNum(a.avgPrice || 0),
    investedUSD: toNum(a.investedUSD || 0),
    lastPriceUSD: toNum(a.lastPriceUSD || 0),
    change24hUSD: toNum(a.change24hUSD || 0),
    change24hPct: toNum(a.change24hPct || 0),
    createdAt: a.createdAt || Date.now(),
    purchaseDate: a.purchaseDate || a.createdAt || Date.now(),
    nonLiquidYoy: toNum(a.nonLiquidYoy || 0),
    coupon: toNum(a.coupon || 0),
    incomeFrequency: a.incomeFrequency || "None",
    type: a.type || "stock",
    image: a.image || null,
    description: a.description || "",
  };
}

export function patchLegacyTransactions(txs, usdIdr) {
  let needsPatch = false;
  const patchedTxs = txs.map((tx) => {
    const newTx = { ...tx };
    if (newTx.type === "buy" && newTx.costIDR === undefined && newTx.cost !== undefined) {
      newTx.costIDR = newTx.cost * usdIdr;
      needsPatch = true;
    }
    if (
      (newTx.type === "sell" || newTx.type === "delete") &&
      newTx.proceedsIDR === undefined &&
      newTx.proceeds !== undefined
    ) {
      newTx.proceedsIDR = newTx.proceeds * usdIdr;
      needsPatch = true;
    }
    return newTx;
  });
  return { patchedTxs, needsPatch };
}

export function recalculatePortfolioFromTransactions(txs, usdIdr = 18400, existingPrices = {}) {
  const { patchedTxs } = patchLegacyTransactions(txs, usdIdr);
  const newAssets = {};
  let realizedUSD = 0;
  let tradingBalance = 0;
  let totalDeposits = 0;
  let totalWithdrawals = 0;

  const sortedTxs = [...patchedTxs].sort((a, b) => a.date - b.date);

  for (const tx of sortedTxs) {
    if (tx.type === "deposit") {
      tradingBalance += tx.amount;
      totalDeposits += tx.amount;
      continue;
    }
    if (tx.type === "withdraw") {
      tradingBalance -= tx.amount;
      totalWithdrawals += tx.amount;
      continue;
    }

    const assetId = tx.assetId || `${tx.assetStub?.type}:${tx.assetStub?.symbol}`;
    if (!newAssets[assetId]) {
      newAssets[assetId] = ensureNumericAsset({
        ...(tx.assetStub || { symbol: tx.symbol, name: tx.name, type: "stock", image: tx.image }),
        id: assetId,
        shares: 0,
        investedUSD: 0,
        avgPrice: 0,
      });
      newAssets[assetId].purchaseDate = tx.date;
      if (existingPrices[assetId]) {
        newAssets[assetId].lastPriceUSD = existingPrices[assetId].lastPriceUSD || 0;
        newAssets[assetId].change24hUSD = existingPrices[assetId].change24hUSD || 0;
        newAssets[assetId].change24hPct = existingPrices[assetId].change24hPct || 0;
      }
    }

    const asset = newAssets[assetId];
    if (tx.type === "buy") {
      if (tx.date < asset.purchaseDate) {
        asset.purchaseDate = tx.date;
      }
      tradingBalance -= tx.costIDR ?? tx.cost * usdIdr;
      const totalInvested = asset.investedUSD + tx.cost;
      const totalShares = asset.shares + tx.qty;
      asset.investedUSD = totalInvested;
      asset.shares = totalShares;
      asset.avgPrice = totalShares > 0 ? totalInvested / totalShares : 0;
    } else if (tx.type === "sell" || tx.type === "delete") {
      tradingBalance += tx.proceedsIDR ?? tx.proceeds * usdIdr;
      realizedUSD += tx.realized || 0;
      const costOfSold = asset.avgPrice * tx.qty;
      asset.investedUSD -= costOfSold;
      asset.shares -= tx.qty;
    }
  }

  return {
    assets: Object.values(newAssets).filter((a) => a.shares > 0.000001),
    financialSummaries: { realizedUSD, tradingBalance, totalDeposits, totalWithdrawals },
  };
}

function computeNonLiquidValuationAtTime(meta, shares, avgPrice, atTime) {
  const purchaseTime = meta.purchaseDate || meta.createdAt || atTime;
  const exactYearsPassed = Math.max(0, (atTime - purchaseTime) / (1000 * 60 * 60 * 24 * 365.25));
  const initialPrice = avgPrice || 0;
  const currentPrice = initialPrice * (1 + ((meta.nonLiquidYoy || 0) / 100) * exactYearsPassed);
  const capitalValueUSD = shares * currentPrice;

  let accumulatedCouponUSD = 0;
  let nextIncomeDate = null;
  const freq = meta.incomeFrequency || "None";
  let validPeriods = 0;

  if (freq !== "None" && (meta.coupon || 0) > 0 && atTime >= purchaseTime) {
    let monthsPerPeriod = 12;
    if (freq === "Monthly") monthsPerPeriod = 1;
    else if (freq === "Quarterly") monthsPerPeriod = 3;
    else if (freq === "Semi Annual") monthsPerPeriod = 6;

    const tempDate = new Date(purchaseTime);
    while (true) {
      tempDate.setMonth(tempDate.getMonth() + monthsPerPeriod);
      if (tempDate.getTime() <= atTime) {
        validPeriods++;
      } else {
        nextIncomeDate = tempDate.getTime();
        break;
      }
    }
    accumulatedCouponUSD = validPeriods * ((meta.coupon || 0) * shares);
  }

  return {
    currentPrice,
    capitalValueUSD,
    accumulatedCouponUSD,
    marketValueUSD: capitalValueUSD + accumulatedCouponUSD,
    nextIncomeDate,
    exactYearsPassed,
    validPeriods,
  };
}

export function computeDerivedPortfolioData({
  assets,
  financialSummaries,
  transactions,
  usdIdr,
  nowTime = Date.now(),
}) {
  const { tradingBalance, realizedUSD, totalDeposits, totalWithdrawals } = financialSummaries;

  const rows = assets.map((a) => {
    if (a.type === "nonliquid") {
      const val = computeNonLiquidValuationAtTime(a, a.shares, a.avgPrice, nowTime);
      const marketValueUSD = val.marketValueUSD;
      const pnlUSD = marketValueUSD - a.investedUSD;
      const pnlPct = a.investedUSD > 0 ? (pnlUSD / a.investedUSD) * 100 : 0;

      return {
        ...a,
        marketValueUSD,
        pnlUSD,
        pnlPct,
        lastPriceUSD: val.currentPrice,
        accumulatedCouponUSD: val.accumulatedCouponUSD,
        nextIncomeDate: val.nextIncomeDate,
        capitalValueUSD: val.capitalValueUSD,
        exactYearsPassed: val.exactYearsPassed,
        validPeriods: val.validPeriods,
      };
    }

    const currentPrice = a.lastPriceUSD > 0 ? a.lastPriceUSD : a.avgPrice;
    const marketValueUSD = a.shares * currentPrice;
    const pnlUSD = marketValueUSD - a.investedUSD;
    const pnlPct = a.investedUSD > 0 ? (pnlUSD / a.investedUSD) * 100 : 0;
    return { ...a, marketValueUSD, pnlUSD, pnlPct, lastPriceUSD: currentPrice };
  });

  const investedUSD = rows.reduce((s, r) => s + r.investedUSD, 0);
  const marketValueUSD = rows.reduce((s, r) => s + r.marketValueUSD, 0);
  const unrealizedPnlUSD = marketValueUSD - investedUSD;
  const unrealizedPnlPct = investedUSD > 0 ? (unrealizedPnlUSD / investedUSD) * 100 : 0;
  const totalEquity = marketValueUSD * usdIdr + tradingBalance;

  const sells = transactions.filter((tx) => tx.type === "sell" || tx.type === "delete");
  const wins = sells.filter((tx) => tx.realized > 0);
  const losses = sells.filter((tx) => tx.realized < 0);
  const totalTrades = sells.length;

  const tradeStats = {
    trades: totalTrades,
    wins: wins.length,
    losses: losses.length,
    winRate: totalTrades > 0 ? (wins.length / totalTrades) * 100 : 0,
    maxProfit: wins.length ? Math.max(...wins.map((tx) => tx.realized)) : 0,
    maxLoss: losses.length ? Math.min(...losses.map((tx) => tx.realized)) : 0,
    avgProfit: wins.length ? wins.reduce((s, tx) => s + tx.realized, 0) / wins.length : 0,
    avgLoss: losses.length ? losses.reduce((s, tx) => s + tx.realized, 0) / losses.length : 0,
    totalRealizedGain: realizedUSD,
  };

  const netDeposit = totalDeposits - totalWithdrawals;
  const totalPnlUSD = unrealizedPnlUSD + realizedUSD;
  const totalValueForBreakdown = tradingBalance + marketValueUSD * usdIdr;
  const cashPct = totalValueForBreakdown > 0 ? (tradingBalance / totalValueForBreakdown) * 100 : 0;
  const investedPct =
    totalValueForBreakdown > 0 ? ((marketValueUSD * usdIdr) / totalValueForBreakdown) * 100 : 0;

  return {
    rows,
    totals: { investedUSD, marketValueUSD, unrealizedPnlUSD, unrealizedPnlPct },
    totalEquity,
    tradeStats,
    netDeposit,
    totalPnlUSD,
    cashPct,
    investedPct,
  };
}

function findPriceAtOrBefore(points, t) {
  if (!Array.isArray(points) || points.length === 0) return null;
  if (t < points[0].t) return null;
  let lo = 0;
  let hi = points.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= t) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best >= 0 ? points[best].close : null;
}

export function buildEquitySeries({
  transactions,
  assets,
  usdIdr,
  totalEquity,
  historicalPrices = null,
  nowTime = Date.now(),
}) {
  const sortedTx = [...transactions].sort((a, b) => a.date - b.date);
  if (sortedTx.length === 0) {
    return [
      { t: nowTime - 86400000, v: 0, flow: 0 },
      { t: nowTime, v: 0, flow: 0 },
    ];
  }

  const firstTxTime = sortedTx[0].date;
  const DAY_MS = 86400000;

  // Build evaluation timestamps: daily UTC midnights between firstTxTime and nowTime (max ~365 steps) + exact tx timestamps + nowTime
  const totalSpanDays = Math.max(1, Math.ceil((nowTime - firstTxTime) / DAY_MS));
  const stepDays = totalSpanDays > 365 ? Math.ceil(totalSpanDays / 365) : 1;
  const timeSet = new Set();

  for (const tx of sortedTx) {
    if (tx.date <= nowTime) timeSet.add(tx.date);
  }

  // Add daily grid points so multi-day charts smoothly track real market prices
  const startDayUTC = Date.UTC(
    new Date(firstTxTime).getUTCFullYear(),
    new Date(firstTxTime).getUTCMonth(),
    new Date(firstTxTime).getUTCDate() + 1
  );
  for (let ts = startDayUTC; ts < nowTime; ts += stepDays * DAY_MS) {
    timeSet.add(ts);
  }
  timeSet.add(nowTime);

  const evalTimes = Array.from(timeSet).sort((a, b) => a - b);

  // Collect metadata per assetId across transactions + live assets
  const assetMetaById = {};
  for (const a of assets) {
    assetMetaById[a.id] = a;
  }
  for (const tx of sortedTx) {
    const assetId = tx.assetId || `${tx.assetStub?.type}:${tx.assetStub?.symbol}`;
    if (!assetMetaById[assetId] && tx.assetStub) {
      assetMetaById[assetId] = ensureNumericAsset({ ...tx.assetStub, id: assetId });
    }
  }

  const fxSeries = historicalPrices?.fx || [];
  const assetHistMap = historicalPrices?.assets || {};

  let txIdx = 0;
  let currentCash = 0;
  const holdings = {};
  const lastExecPriceUSD = {};

  const points = [];

  for (const t of evalTimes) {
    let periodNetFlow = 0;

    while (txIdx < sortedTx.length && sortedTx[txIdx].date <= t) {
      const tx = sortedTx[txIdx];
      txIdx++;

      if (tx.type === "deposit") {
        currentCash += tx.amount;
        periodNetFlow += tx.amount;
        continue;
      }
      if (tx.type === "withdraw") {
        currentCash -= tx.amount;
        periodNetFlow -= tx.amount;
        continue;
      }

      const assetId = tx.assetId || `${tx.assetStub?.type}:${tx.assetStub?.symbol}`;
      if (!holdings[assetId]) {
        holdings[assetId] = { shares: 0, avgPrice: 0, invested: 0, purchaseDate: tx.date };
      }
      const h = holdings[assetId];
      if (tx.type === "buy") {
        if (tx.date < h.purchaseDate) h.purchaseDate = tx.date;
        currentCash -= tx.costIDR !== undefined ? tx.costIDR : tx.cost * usdIdr;
        h.invested += tx.cost;
        h.shares += tx.qty;
        h.avgPrice = h.shares > 0 ? h.invested / h.shares : 0;
        if (Number.isFinite(tx.pricePerUnit) && tx.pricePerUnit > 0) {
          lastExecPriceUSD[assetId] = tx.pricePerUnit;
        }
      } else if (tx.type === "sell" || tx.type === "delete") {
        currentCash += tx.proceedsIDR !== undefined ? tx.proceedsIDR : tx.proceeds * usdIdr;
        h.invested -= h.avgPrice * tx.qty;
        h.shares -= tx.qty;
        if (h.shares < 0.000001) {
          h.shares = 0;
          h.invested = 0;
        }
        if (Number.isFinite(tx.pricePerUnit) && tx.pricePerUnit > 0) {
          lastExecPriceUSD[assetId] = tx.pricePerUnit;
        }
      }
    }

    if (t === nowTime) {
      points.push({ t, v: totalEquity, flow: periodNetFlow });
      continue;
    }

    const fxAtT = findPriceAtOrBefore(fxSeries, t) || usdIdr;
    let holdingsValueIDR = 0;

    for (const assetId of Object.keys(holdings)) {
      const h = holdings[assetId];
      if (h.shares <= 0.000001) continue;

      const meta = assetMetaById[assetId] || {};
      if (meta.type === "nonliquid") {
        const val = computeNonLiquidValuationAtTime(
          { ...meta, purchaseDate: meta.purchaseDate || h.purchaseDate },
          h.shares,
          h.avgPrice,
          t
        );
        holdingsValueIDR += val.marketValueUSD * usdIdr;
        continue;
      }

      const histEntry = assetHistMap[assetId];
      const histClose = histEntry ? findPriceAtOrBefore(histEntry.points, t) : null;

      if (histClose !== null && histClose > 0) {
        if (histEntry.currency === "IDR" || String(meta.symbol || "").endsWith(".JK")) {
          holdingsValueIDR += h.shares * histClose;
        } else {
          holdingsValueIDR += h.shares * histClose * fxAtT;
        }
      } else {
        // Without historical bars, anchor accurately to execution / cost price at time t (not future live price)
        const anchorPriceUSD = lastExecPriceUSD[assetId] ?? h.avgPrice;
        holdingsValueIDR += h.shares * anchorPriceUSD * usdIdr;
      }
    }

    points.push({ t, v: currentCash + holdingsValueIDR, flow: periodNetFlow });
  }

  // Ensure a zero-equity pre-deposit anchor right before the first transaction
  const anchorTime = Math.max(0, firstTxTime - DAY_MS);
  return [{ t: anchorTime, v: 0, flow: 0 }, ...points];
}

export function computePeriodReturns(equitySeries, periodType = "Monthly") {
  if (!Array.isArray(equitySeries) || equitySeries.length < 2) return [];
  const periodMap = {};

  for (let i = 1; i < equitySeries.length; i++) {
    const pt = equitySeries[i];
    const prevPt = equitySeries[i - 1];
    const d = new Date(pt.t);
    let key;
    if (periodType === "Daily") {
      key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    } else if (periodType === "Monthly") {
      key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    } else {
      key = `${d.getUTCFullYear()}`;
    }

    if (!periodMap[key]) {
      periodMap[key] = {
        key,
        startEquity: prevPt.v,
        endEquity: pt.v,
        netFlow: pt.flow || 0,
        endDate: d,
      };
    } else {
      periodMap[key].endEquity = pt.v;
      periodMap[key].netFlow += pt.flow || 0;
      periodMap[key].endDate = d;
    }
  }

  return Object.values(periodMap)
    .map((item) => {
      // True investment gain = End - Start - Net Cash Flow (or raw change when Start == 0)
      const pnl = item.endEquity - item.startEquity - item.netFlow;
      const base = item.startEquity + Math.max(0, item.netFlow);
      const pnlPct = base > 0 ? (pnl / base) * 100 : 0;

      let dateLabel = item.key;
      if (periodType === "Monthly") {
        dateLabel = item.endDate.toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });
      } else if (periodType === "Daily") {
        dateLabel = item.endDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        });
      }
      return {
        key: item.key,
        date: dateLabel,
        equity: item.endEquity,
        netFlow: item.netFlow,
        pnl,
        pnlPct,
        rawDate: item.endDate.getTime(),
      };
    })
    .sort((a, b) => b.rawDate - a.rawDate);
}

export function serializeTransactionsCsv(transactions) {
  const formatCsvCell = (cellData) => {
    if (cellData === null || cellData === undefined) return "";
    const stringData = String(cellData);
    if (stringData.includes(",") || stringData.includes('"') || stringData.includes("\n")) {
      return `"${stringData.replace(/"/g, '""')}"`;
    }
    return stringData;
  };

  const headers = [
    "id",
    "date",
    "type",
    "symbol",
    "name",
    "qty",
    "pricePerUnit",
    "cost",
    "costIDR",
    "proceeds",
    "proceedsIDR",
    "realized",
    "amount",
    "assetId",
    "note",
    "assetStub_id",
    "assetStub_type",
    "assetStub_symbol",
    "assetStub_name",
    "assetStub_image",
    "assetStub_coingeckoId",
    "assetStub_incomeFrequency",
    "assetStub_coupon",
    "assetStub_purchaseDate",
    "assetStub_nonLiquidYoy",
    "assetStub_description",
  ];

  const headerRow = headers.join(",") + "\n";
  const rows = transactions
    .map((tx) =>
      headers
        .map((header) => {
          let val = header.startsWith("assetStub_")
            ? tx.assetStub
              ? tx.assetStub[header.replace("assetStub_", "")]
              : ""
            : tx[header];
          if ((header === "date" || header === "assetStub_purchaseDate") && val && typeof val === "number") {
            val = new Date(val).toISOString();
          }
          return formatCsvCell(val);
        })
        .join(",")
    )
    .join("\n");

  return headerRow + rows;
}

export function parseTransactionsCsv(text) {
  const lines = String(text || "")
    .split(/\r\n|\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error("File is empty or data format is invalid.");
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes("\t") ? "\t" : ",";
  const headers = firstLine.split(delimiter).map((h) => h.trim().replace(/^"|"$/g, ""));

  return lines.slice(1).map((line, lineIdx) => {
    const values =
      delimiter === ","
        ? line
            .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
            .map((val) => val.trim().replace(/^"|"$/g, "").replace(/""/g, '"'))
        : line.split("\t").map((val) => val.trim().replace(/^"|"$/g, ""));

    const tx = {};
    headers.forEach((header, idx) => {
      if (values[idx] !== undefined && values[idx] !== "") {
        tx[header] = values[idx];
      }
    });

    ["date", "assetStub_purchaseDate"].forEach((dateField) => {
      if (tx[dateField]) {
        tx[dateField] =
          typeof tx[dateField] === "string" && tx[dateField].includes("T")
            ? new Date(tx[dateField]).getTime()
            : toNum(tx[dateField]);
      }
    });

    if (tx.type === "buy" && tx.assetStub_symbol) {
      tx.assetStub = {
        id: tx.assetStub_id || `${tx.assetStub_type || "stock"}:${tx.assetStub_symbol}`,
        type: tx.assetStub_type || "stock",
        symbol: tx.assetStub_symbol,
        name: tx.assetStub_name || tx.assetStub_symbol,
        image: tx.assetStub_image || null,
        coingeckoId: tx.assetStub_coingeckoId || undefined,
        incomeFrequency: tx.assetStub_incomeFrequency || "None",
        coupon: toNum(tx.assetStub_coupon || 0),
        purchaseDate: tx.assetStub_purchaseDate || tx.date || Date.now(),
        nonLiquidYoy: toNum(tx.assetStub_nonLiquidYoy || 0),
        description: tx.assetStub_description || "",
      };
    }

    Object.keys(tx).forEach((key) => {
      if (key.startsWith("assetStub_")) delete tx[key];
    });

    ["qty", "pricePerUnit", "cost", "costIDR", "proceeds", "proceedsIDR", "realized", "amount"].forEach(
      (field) => {
        if (tx[field] !== undefined) tx[field] = toNum(tx[field]);
      }
    );

    if (!tx.id) tx.id = `import:${Date.now()}:${lineIdx}`;
    if (!tx.date) tx.date = Date.now();
    if (!tx.type) tx.type = "deposit";

    return tx;
  });
}
