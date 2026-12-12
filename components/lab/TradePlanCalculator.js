"use client";

import { useMemo, useState } from "react";
import { formatPlainNumber, sanitizeDecimalInput } from "@/lib/formatters";
import { calculateTradePlan } from "@/lib/labMath";

export function TradePlanCalculator() {
  const [unitMode, setUnitMode] = useState("lot");
  const [tradePlan, setTradePlan] = useState({
    buyPrice: "",
    targetPrice: "",
    stopLoss: "",
    qty: "10",
    feeBuy: "0.15",
    feeSell: "0.25",
  });
  const [accountEquity, setAccountEquity] = useState("");
  const [riskPct, setRiskPct] = useState("1");

  const updateField = (field, raw) => {
    setTradePlan((prev) => ({ ...prev, [field]: sanitizeDecimalInput(raw) }));
  };

  const switchUnitMode = (mode) => {
    setUnitMode(mode);
    if (mode === "lot") {
      setTradePlan((prev) => ({ ...prev, feeBuy: "0.15", feeSell: "0.25" }));
    } else {
      setTradePlan((prev) => ({ ...prev, feeBuy: "0", feeSell: "0" }));
    }
  };

  const applyTargetPercent = (pct) => {
    const bp = parseFloat(tradePlan.buyPrice);
    if (!bp || bp <= 0) return;
    const next = Number((bp * (1 + pct / 100)).toFixed(4));
    updateField("targetPrice", String(next));
  };

  const applyStopPercent = (pct) => {
    const bp = parseFloat(tradePlan.buyPrice);
    if (!bp || bp <= 0) return;
    const next = Number((bp * (1 - pct / 100)).toFixed(4));
    updateField("stopLoss", String(next));
  };

  const calc = useMemo(
    () =>
      calculateTradePlan({
        buyPrice: tradePlan.buyPrice,
        targetPrice: tradePlan.targetPrice,
        stopLoss: tradePlan.stopLoss,
        qty: tradePlan.qty,
        unitMode,
        feeBuyPct: tradePlan.feeBuy,
        feeSellPct: tradePlan.feeSell,
        accountEquity,
        riskPct,
      }),
    [tradePlan, unitMode, accountEquity, riskPct]
  );

  const rrLabel =
    calc.rrRatio >= 2
      ? { text: "Favorable", cls: "text-emerald-400" }
      : calc.rrRatio >= 1
      ? { text: "Balanced", cls: "text-amber-300" }
      : calc.rrRatio > 0
      ? { text: "High Risk", cls: "text-red-400" }
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Plan Inputs & Position Sizer */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-zinc-900/90 p-1 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => switchUnitMode("lot")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                unitMode === "lot" ? "bg-emerald-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              Lot (×100 IDX)
            </button>
            <button
              type="button"
              onClick={() => switchUnitMode("unit")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                unitMode === "unit" ? "bg-emerald-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              Shares / Unit
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTradePlan((prev) => ({ ...prev, feeBuy: "0.15", feeSell: "0.25" }))}
              className="px-2.5 py-1.5 text-xs rounded-md bg-zinc-800 hover:bg-zinc-700 text-gray-300 whitespace-nowrap"
            >
              IDX Fee
            </button>
            <button
              type="button"
              onClick={() => setTradePlan((prev) => ({ ...prev, feeBuy: "0", feeSell: "0" }))}
              className="px-2.5 py-1.5 text-xs rounded-md bg-zinc-800 hover:bg-zinc-700 text-gray-300 whitespace-nowrap"
            >
              0% Fee
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="glass-card p-4 focus-within:border-blue-500/50 transition-all">
            <label htmlFor="tp-buy-price" className="text-xs font-medium text-gray-400 block">
              Buy Price
            </label>
            <input
              id="tp-buy-price"
              type="text"
              inputMode="decimal"
              value={tradePlan.buyPrice}
              onChange={(e) => updateField("buyPrice", e.target.value)}
              className="w-full bg-transparent text-white outline-none font-medium text-xl mt-1 tabular-nums font-mono"
              placeholder="0"
            />
          </div>

          <div className="glass-card p-4 focus-within:border-blue-500/50 transition-all">
            <label htmlFor="tp-qty" className="text-xs font-medium text-gray-400 block">
              {unitMode === "lot" ? "Quantity (Lots ×100)" : "Quantity (Shares / Units)"}
            </label>
            <input
              id="tp-qty"
              type="text"
              inputMode="decimal"
              value={tradePlan.qty}
              onChange={(e) => updateField("qty", e.target.value)}
              className="w-full bg-transparent text-white outline-none font-medium text-xl mt-1 tabular-nums font-mono"
              placeholder="0"
            />
          </div>

          <div className="glass-card p-4 border-emerald-900/40 focus-within:border-emerald-500/70 transition-all">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="tp-target" className="text-xs font-medium text-emerald-400">
                Target Price
              </label>
              <div className="flex gap-1">
                {[5, 10, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyTargetPercent(pct)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 tabular-nums"
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>
            <input
              id="tp-target"
              type="text"
              inputMode="decimal"
              value={tradePlan.targetPrice}
              onChange={(e) => updateField("targetPrice", e.target.value)}
              className="w-full bg-transparent text-emerald-400 outline-none font-medium text-xl mt-1 tabular-nums font-mono"
              placeholder="0"
            />
          </div>

          <div className="glass-card p-4 border-red-900/40 focus-within:border-red-500/70 transition-all">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="tp-stop" className="text-xs font-medium text-red-400">
                Stop Loss
              </label>
              <div className="flex gap-1">
                {[3, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyStopPercent(pct)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 tabular-nums"
                  >
                    -{pct}%
                  </button>
                ))}
              </div>
            </div>
            <input
              id="tp-stop"
              type="text"
              inputMode="decimal"
              value={tradePlan.stopLoss}
              onChange={(e) => updateField("stopLoss", e.target.value)}
              className="w-full bg-transparent text-red-400 outline-none font-medium text-xl mt-1 tabular-nums font-mono"
              placeholder="0"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex justify-between items-center gap-2 glass-card px-3 sm:px-4 py-3 focus-within:border-white/30">
            <label htmlFor="tp-fee-buy" className="text-xs font-medium text-gray-400 whitespace-nowrap shrink-0">
              Buy Fee %
            </label>
            <input
              id="tp-fee-buy"
              type="text"
              inputMode="decimal"
              value={tradePlan.feeBuy}
              onChange={(e) => updateField("feeBuy", e.target.value)}
              className="w-14 sm:w-20 bg-transparent text-right font-medium text-white outline-none tabular-nums font-mono"
            />
          </div>
          <div className="flex justify-between items-center gap-2 glass-card px-3 sm:px-4 py-3 focus-within:border-white/30">
            <label htmlFor="tp-fee-sell" className="text-xs font-medium text-gray-400 whitespace-nowrap shrink-0">
              Sell Fee %
            </label>
            <input
              id="tp-fee-sell"
              type="text"
              inputMode="decimal"
              value={tradePlan.feeSell}
              onChange={(e) => updateField("feeSell", e.target.value)}
              className="w-14 sm:w-20 bg-transparent text-right font-medium text-white outline-none tabular-nums font-mono"
            />
          </div>
        </div>

        {/* Position Sizer */}
        <div className="glass-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Risk-Based Position Sizer</h3>
              <p className="text-xs text-gray-400">Calculate max quantity based on your stop loss distance.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2">
              <label htmlFor="ps-equity" className="text-[11px] font-medium text-gray-400 block">
                Total Capital / Equity
              </label>
              <input
                id="ps-equity"
                type="text"
                inputMode="decimal"
                value={accountEquity}
                onChange={(e) => setAccountEquity(sanitizeDecimalInput(e.target.value))}
                placeholder="e.g. 50000000"
                className="w-full bg-transparent text-white outline-none text-base mt-0.5 tabular-nums font-mono"
              />
            </div>
            <div className="bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2">
              <label htmlFor="ps-risk" className="text-[11px] font-medium text-gray-400 block">
                Max Risk %
              </label>
              <input
                id="ps-risk"
                type="text"
                inputMode="decimal"
                value={riskPct}
                onChange={(e) => setRiskPct(sanitizeDecimalInput(e.target.value))}
                placeholder="1"
                className="w-full bg-transparent text-white outline-none text-base mt-0.5 tabular-nums font-mono"
              />
            </div>
          </div>

          {calc.positionSizing && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-black/40 border border-white/10 text-xs">
              <div className="space-y-0.5 tabular-nums">
                <div className="text-gray-300">
                  Max Risk: <span className="text-white font-semibold">{formatPlainNumber(calc.positionSizing.maxRiskAmount, 2)}</span>
                </div>
                <div className="text-gray-400">
                  Suggested:{" "}
                  <span className="text-emerald-400 font-semibold">
                    {formatPlainNumber(calc.positionSizing.recommendedQty, 2)} {unitMode === "lot" ? "lots" : "units"}
                  </span>{" "}
                  ({formatPlainNumber(calc.positionSizing.recommendedCapital, 2)})
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateField("qty", String(calc.positionSizing.recommendedQty))}
                className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap"
              >
                Apply Qty
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Summary Output */}
      <div className="lg:col-span-5 glass-card p-5 space-y-5 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-500 opacity-70" />

        <div className="flex justify-between items-start pb-4 border-b border-white/10 gap-3">
          <div>
            <p className="text-xs font-medium text-gray-400 mb-1">Risk / Reward Ratio</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums font-mono">
                1 : {calc.rrRatio ? calc.rrRatio.toFixed(2) : "0.00"}
              </p>
              {rrLabel && <span className={`text-xs font-semibold ${rrLabel.cls}`}>{rrLabel.text}</span>}
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-gray-400 mb-1">Break-Even Price</p>
            <p className="text-lg font-semibold text-white tabular-nums font-mono">
              {formatPlainNumber(calc.breakEvenPrice, 2) || "0"}
            </p>
          </div>
        </div>

        <div className="space-y-2 text-sm border-b border-white/10 pb-4">
          <div className="flex justify-between">
            <span className="text-gray-400">Shares Volume</span>
            <span className="text-white font-medium tabular-nums font-mono">
              {formatPlainNumber(calc.shares, 2) || "0"} sh
              {unitMode === "lot" ? ` (${formatPlainNumber(calc.lots, 2) || "0"} lot)` : ""}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Capital (+Buy Fee)</span>
            <span className="text-white font-semibold tabular-nums font-mono">
              {formatPlainNumber(calc.totalCapital, 2) || "0"}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-gray-500">Buy Fee Paid</span>
            <span className="text-gray-400 tabular-nums font-mono">{formatPlainNumber(calc.buyFeeAmt, 2) || "0"}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-400 mb-1">Net Potential Profit</p>
            <p className="text-xl font-bold text-emerald-400 tabular-nums font-mono break-all">
              {calc.profitAmt >= 0 ? "+" : ""}
              {formatPlainNumber(calc.profitAmt, 2) || "0"}
            </p>
            <p className="text-xs font-semibold text-emerald-500/80 mt-1 tabular-nums">
              {calc.profitPct >= 0 ? "+" : ""}
              {calc.profitPct.toFixed(2)}%
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-red-400 mb-1">Net Potential Loss</p>
            <p className="text-xl font-bold text-red-400 tabular-nums font-mono break-all">
              {calc.lossAmt > 0 ? "-" : ""}
              {formatPlainNumber(Math.abs(calc.lossAmt), 2) || "0"}
            </p>
            <p className="text-xs font-semibold text-red-500/80 mt-1 tabular-nums">
              {calc.lossPct > 0 ? "-" : ""}
              {Math.abs(calc.lossPct).toFixed(2)}%
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
