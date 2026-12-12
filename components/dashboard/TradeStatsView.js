"use client";

import { useMemo, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, AvgLossIcon, AvgProfitIcon } from "@/components/ui/Icons";
import { formatCurrency, formatCurrencyShort } from "@/lib/formatters";
import { AreaChart } from "./Charts";

export function TradeStatsView({ stats, transactions, displaySymbol, usdIdr, assets }) {
  const [chartRange, setChartRange] = useState("All");
  const sells = useMemo(() => transactions.filter((tx) => tx.type === "sell" || tx.type === "delete"), [transactions]);

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const winPct = stats?.winRate || 0;
  const dashOffset = (winPct / 100) * circumference;

  const { maxProfitPct, maxLossPct } = useMemo(() => {
    const wins = sells.filter((tx) => tx.realized > 0);
    const losses = sells.filter((tx) => tx.realized < 0);
    const maxP = wins.reduce((max, tx) => (tx.realized > max.realized ? tx : max), { realized: 0, costOfSold: 0 });
    const maxL = losses.reduce((min, tx) => (tx.realized < min.realized ? tx : min), { realized: 0, costOfSold: 0 });
    return {
      maxProfitPct: maxP.costOfSold > 0 ? (maxP.realized / maxP.costOfSold) * 100 : 0,
      maxLossPct: maxL.costOfSold > 0 ? (maxL.realized / maxL.costOfSold) * 100 : 0,
    };
  }, [sells]);

  const realizedGainSeries = useMemo(() => {
    if (sells.length === 0) {
      return [
        { t: Date.now() - 86400000, v: 0 },
        { t: Date.now(), v: 0 },
      ];
    }
    const sorted = [...sells].sort((a, b) => a.date - b.date);
    let cumulative = 0;
    const points = sorted.map((tx) => {
      cumulative += tx.realized * (displaySymbol === "Rp" ? usdIdr : 1);
      return { t: tx.date, v: cumulative };
    });
    return [{ t: points[0].t - 86400000, v: 0 }, ...points];
  }, [sells, displaySymbol, usdIdr]);

  const { topGainers, topLosers } = useMemo(() => {
    const gainers = {};
    sells.forEach((tx) => {
      if (!gainers[tx.symbol]) gainers[tx.symbol] = { trades: 0, pnl: 0, cost: 0, image: tx.image };
      gainers[tx.symbol].trades++;
      gainers[tx.symbol].pnl += tx.realized;
      gainers[tx.symbol].cost += tx.costOfSold || 0;
      if (tx.image) gainers[tx.symbol].image = tx.image;
    });

    const arr = Object.entries(gainers).map(([symbol, data]) => ({
      symbol,
      ...data,
      pnlPct: data.cost > 0 ? (data.pnl / data.cost) * 100 : 0,
    }));

    return {
      topGainers: arr.filter((g) => g.pnl > 0).sort((a, b) => b.pnl - a.pnl).slice(0, 3),
      topLosers: arr.filter((g) => g.pnl < 0).sort((a, b) => a.pnl - b.pnl).slice(0, 3),
    };
  }, [sells]);

  if (!stats || stats.trades === 0) {
    return <div className="p-8 text-center text-gray-500">No trade data available yet. Start trading to see your performance.</div>;
  }

  return (
    <div className="p-2 sm:p-4 text-gray-300 space-y-6">
      <div className="flex flex-col md:flex-row gap-6 items-center border-b border-white/10 pb-6">
        <div className="flex-shrink-0 relative w-32 h-32 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90">
            <circle cx="50%" cy="50%" r={`${radius}%`} stroke="#EF4444" strokeWidth="8" fill="transparent" />
            <circle
              cx="50%"
              cy="50%"
              r={`${radius}%`}
              stroke="#10B981"
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={`${dashOffset} ${circumference}`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="text-xl font-bold text-white leading-tight tabular-nums">{stats.winRate.toFixed(1)}%</div>
            <div className="text-[9px] text-gray-400 mt-0.5">Win Rate</div>
            <div className="text-[10px] mt-1 space-x-1 font-medium tabular-nums">
              <span className="text-emerald-400" title={`${stats.wins} Winning Trades`}>
                {stats.wins}W
              </span>
              <span className="text-gray-500">/</span>
              <span className="text-red-400" title={`${stats.losses} Losing Trades`}>
                {stats.losses}L
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
          <div className="flex flex-col justify-between glass-card p-3 min-w-0">
            <span className="text-[10px] sm:text-xs text-gray-400 mb-1 flex items-center gap-1">
              <AvgProfitIcon className="w-3.5 h-3.5" /> Avg Profit
            </span>
            <span className="text-base sm:text-lg font-semibold text-emerald-400 truncate tabular-nums">
              +{formatCurrency(stats.avgProfit, true, displaySymbol, usdIdr)}
            </span>
          </div>
          <div className="flex flex-col justify-between glass-card p-3 min-w-0">
            <span className="text-[10px] sm:text-xs text-gray-400 mb-1 flex items-center gap-1">
              <ArrowUpIcon className="text-emerald-400" /> Max Profit
            </span>
            <div>
              <span className="text-base sm:text-lg font-semibold text-emerald-400 truncate block tabular-nums">
                +{formatCurrency(stats.maxProfit, true, displaySymbol, usdIdr)}
              </span>
              <span className="text-[9px] sm:text-[10px] text-emerald-400/80 tabular-nums">+{maxProfitPct.toFixed(2)}%</span>
            </div>
          </div>
          <div className="flex flex-col justify-between glass-card p-3 min-w-0">
            <span className="text-[10px] sm:text-xs text-gray-400 mb-1 flex items-center gap-1">
              <AvgLossIcon className="w-3.5 h-3.5" /> Avg Loss
            </span>
            <span className="text-base sm:text-lg font-semibold text-red-400 truncate tabular-nums">
              {formatCurrency(stats.avgLoss, true, displaySymbol, usdIdr)}
            </span>
          </div>
          <div className="flex flex-col justify-between glass-card p-3 min-w-0">
            <span className="text-[10px] sm:text-xs text-gray-400 mb-1 flex items-center gap-1">
              <ArrowDownIcon className="text-red-400" /> Max Loss
            </span>
            <div>
              <span className="text-base sm:text-lg font-semibold text-red-400 truncate block tabular-nums">
                {formatCurrency(stats.maxLoss, true, displaySymbol, usdIdr)}
              </span>
              <span className="text-[9px] sm:text-[10px] text-red-400/80 tabular-nums">{maxLossPct.toFixed(2)}%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-white/10 pb-6">
        <div className="flex justify-between items-end mb-4">
          <div>
            <h3 className="text-sm text-gray-500 font-medium">Total Realized Gain</h3>
            <div className={`text-3xl font-bold mt-1 tabular-nums ${stats.totalRealizedGain >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              {stats.totalRealizedGain >= 0 ? "+" : ""}
              {formatCurrency(stats.totalRealizedGain, true, displaySymbol, usdIdr)}
            </div>
          </div>
        </div>
        <div className="h-48">
          <AreaChart data={realizedGainSeries} displaySymbol={displaySymbol} range={chartRange} setRange={setChartRange} showTimeframes={false} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm text-gray-500 font-medium mb-3">Top Gainers</h3>
          <div className="space-y-1">
            {topGainers.map((g) => {
              const assetMatch = assets.find((a) => a.symbol === g.symbol);
              const imgSrc =
                assetMatch?.image ||
                g.image ||
                `https://ui-avatars.com/api/?name=${g.symbol}&background=random&color=fff&rounded=true&bold=true`;

              return (
                <div key={g.symbol} className="flex justify-between items-center group hover:bg-white/5 p-2 -mx-2 rounded-lg transition-colors">
                  <div className="flex items-center gap-3">
                    <img
                      src={imgSrc}
                      alt={g.symbol}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center object-cover shrink-0 border border-white/5"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = `https://ui-avatars.com/api/?name=${g.symbol}&background=random&color=fff&rounded=true&bold=true`;
                      }}
                    />
                    <div>
                      <div className="font-semibold text-white text-sm">{g.symbol}</div>
                      <div className="text-[10px] text-gray-500">{g.trades} trades</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-semibold text-sm text-emerald-400">+{formatCurrencyShort(g.pnl, true, displaySymbol, usdIdr)}</div>
                    <div className="text-[10px] font-medium text-emerald-500/80">+{g.pnlPct.toFixed(2)}%</div>
                  </div>
                </div>
              );
            })}
            {topGainers.length === 0 && <div className="text-gray-500 text-sm italic py-2">No winning trades yet</div>}
          </div>
        </div>

        <div>
          <h3 className="text-sm text-gray-500 font-medium mb-3">Top Losers</h3>
          <div className="space-y-1">
            {topLosers.map((g) => {
              const assetMatch = assets.find((a) => a.symbol === g.symbol);
              const imgSrc =
                assetMatch?.image ||
                g.image ||
                `https://ui-avatars.com/api/?name=${g.symbol}&background=random&color=fff&rounded=true&bold=true`;

              return (
                <div key={g.symbol} className="flex justify-between items-center group hover:bg-white/5 p-2 -mx-2 rounded-lg transition-colors">
                  <div className="flex items-center gap-3">
                    <img
                      src={imgSrc}
                      alt={g.symbol}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center object-cover shrink-0 border border-white/5"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = `https://ui-avatars.com/api/?name=${g.symbol}&background=random&color=fff&rounded=true&bold=true`;
                      }}
                    />
                    <div>
                      <div className="font-semibold text-white text-sm">{g.symbol}</div>
                      <div className="text-[10px] text-gray-500">{g.trades} trades</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-semibold text-sm text-red-400">{formatCurrencyShort(g.pnl, true, displaySymbol, usdIdr)}</div>
                    <div className="text-[10px] font-medium text-red-500/80">{g.pnlPct.toFixed(2)}%</div>
                  </div>
                </div>
              );
            })}
            {topLosers.length === 0 && <div className="text-gray-500 text-sm italic py-2">No losing trades yet</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
