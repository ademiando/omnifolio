"use client";

import { useMemo, useState } from "react";
import { TrashIcon } from "@/components/ui/Icons";
import { formatPlainNumber, sanitizeDecimalInput } from "@/lib/formatters";
import { calculateAveragingPlan } from "@/lib/labMath";

const INITIAL_ENTRIES = [
  { price: "", qty: "" },
  { price: "", qty: "" },
];

export function AveragingCalculator() {
  const [unitMode, setUnitMode] = useState("lot");
  const [feeBuyPct, setFeeBuyPct] = useState("0.15");
  const [feeSellPct, setFeeSellPct] = useState("0.25");
  const [entries, setEntries] = useState(INITIAL_ENTRIES);
  const [targetAvg, setTargetAvg] = useState("");
  const [nextBuyPrice, setNextBuyPrice] = useState("");

  const handleEntryChange = (index, field, value) => {
    const cleanValue = sanitizeDecimalInput(value);
    setEntries((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: cleanValue } : item)));
  };

  const addEntry = () => setEntries((prev) => [...prev, { price: "", qty: "" }]);

  const removeEntry = (index) => {
    setEntries((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const resetAll = () => {
    setEntries(INITIAL_ENTRIES);
    setTargetAvg("");
    setNextBuyPrice("");
  };

  const switchUnitMode = (mode) => {
    setUnitMode(mode);
    if (mode === "lot") {
      setFeeBuyPct("0.15");
      setFeeSellPct("0.25");
    } else {
      setFeeBuyPct("0");
      setFeeSellPct("0");
    }
  };

  const plan = useMemo(
    () =>
      calculateAveragingPlan({
        entries,
        unitMode,
        feeBuyPct,
        feeSellPct,
        targetAvg,
        nextBuyPrice,
      }),
    [entries, unitMode, feeBuyPct, feeSellPct, targetAvg, nextBuyPrice]
  );

  const qtyLabel = unitMode === "lot" ? "Lot (×100)" : "Shares / Unit";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Controls & Entries */}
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

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-gray-400">
              <span>Buy Fee %</span>
              <input
                type="text"
                inputMode="decimal"
                value={feeBuyPct}
                onChange={(e) => setFeeBuyPct(sanitizeDecimalInput(e.target.value))}
                className="w-16 bg-zinc-900 border border-white/10 rounded-md px-2 py-1.5 text-right text-white font-mono tabular-nums outline-none focus:border-emerald-500/60"
              />
            </label>
            <button
              type="button"
              onClick={resetAll}
              className="px-3 py-1.5 text-xs font-medium text-gray-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-md transition-colors whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {entries.map((entry, i) => {
            const row = plan.rows[i];
            return (
              <div key={i} className="glass-card p-3.5 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span className="font-medium text-gray-300">Entry {i + 1}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span>{formatPlainNumber(row?.cost || 0, 2) || "0"}</span>
                    <span>·</span>
                    <span>{(row?.weightPct || 0).toFixed(1)}% weight</span>
                  </div>
                </div>

                <div className="flex gap-2 items-stretch">
                  <div className="flex-1 bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2 focus-within:border-emerald-500/60 transition-colors">
                    <label htmlFor={`avg-price-${i}`} className="text-[11px] font-medium text-gray-400 block">
                      Price
                    </label>
                    <input
                      id={`avg-price-${i}`}
                      type="text"
                      inputMode="decimal"
                      value={entry.price}
                      onChange={(e) => handleEntryChange(i, "price", e.target.value)}
                      className="w-full bg-transparent text-white outline-none font-medium text-base sm:text-lg mt-0.5 tabular-nums font-mono"
                      placeholder="0"
                    />
                  </div>
                  <div className="w-28 sm:w-32 bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2 focus-within:border-emerald-500/60 transition-colors">
                    <label htmlFor={`avg-qty-${i}`} className="text-[11px] font-medium text-gray-400 block">
                      {qtyLabel}
                    </label>
                    <input
                      id={`avg-qty-${i}`}
                      type="text"
                      inputMode="decimal"
                      value={entry.qty}
                      onChange={(e) => handleEntryChange(i, "qty", e.target.value)}
                      className="w-full bg-transparent text-white outline-none font-medium text-base sm:text-lg mt-0.5 tabular-nums font-mono"
                      placeholder="0"
                    />
                  </div>
                  {entries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeEntry(i)}
                      aria-label={`Remove Entry ${i + 1}`}
                      className="px-3 text-red-400 bg-zinc-900/70 border border-white/10 rounded-lg hover:bg-red-500/15 hover:border-red-500/30 transition-colors flex items-center justify-center min-w-[44px]"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={addEntry}
          className="w-full min-h-[44px] py-3 glass-card border-dashed border-white/20 text-gray-300 text-sm font-medium hover:border-emerald-500/50 hover:text-emerald-400 hover:bg-emerald-500/5 transition-all"
        >
          + Add Another Entry
        </button>
      </div>

      {/* Right: Summary & Target Average Simulator */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="glass-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-teal-500 opacity-70" />
          <p className="text-gray-400 text-xs font-medium mb-1">Average Price (incl. Buy Fee)</p>
          <p className="text-3xl sm:text-4xl font-bold text-white tracking-tight tabular-nums font-mono break-all">
            {formatPlainNumber(plan.averagePriceNet, 2) || "0"}
          </p>
          {plan.totalFee > 0 && (
            <p className="text-xs text-gray-400 mt-1 tabular-nums">
              Gross Avg: {formatPlainNumber(plan.averagePriceGross, 2) || "0"} · Break-even ({feeSellPct}% sell):{" "}
              <span className="text-emerald-400 font-medium">{formatPlainNumber(plan.breakEvenPrice, 2) || "0"}</span>
            </p>
          )}

          <div className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-white/10 text-sm">
            <div>
              <span className="text-xs text-gray-400 block">Total Capital (+Fee)</span>
              <span className="text-white font-semibold tabular-nums font-mono mt-0.5 block">
                {formatPlainNumber(plan.totalCost, 2) || "0"}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-400 block">Total Volume</span>
              <span className="text-white font-semibold tabular-nums font-mono mt-0.5 block">
                {formatPlainNumber(plan.totalShares, 2) || "0"} sh
                {unitMode === "lot" ? ` (${formatPlainNumber(plan.totalLots, 2) || "0"} lot)` : ""}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Target Average Simulator</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Estimate how many {unitMode === "lot" ? "lots" : "units"} to buy next to reach your target average.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2 focus-within:border-emerald-500/60">
              <label htmlFor="target-avg-input" className="text-[11px] font-medium text-gray-400 block">
                Target Avg Price
              </label>
              <input
                id="target-avg-input"
                type="text"
                inputMode="decimal"
                value={targetAvg}
                onChange={(e) => setTargetAvg(sanitizeDecimalInput(e.target.value))}
                placeholder="0"
                className="w-full bg-transparent text-white outline-none font-medium text-base mt-0.5 tabular-nums font-mono"
              />
            </div>
            <div className="bg-zinc-900/70 border border-white/10 rounded-lg px-3 py-2 focus-within:border-emerald-500/60">
              <label htmlFor="next-buy-input" className="text-[11px] font-medium text-gray-400 block">
                Next Buy Price
              </label>
              <input
                id="next-buy-input"
                type="text"
                inputMode="decimal"
                value={nextBuyPrice}
                onChange={(e) => setNextBuyPrice(sanitizeDecimalInput(e.target.value))}
                placeholder="0"
                className="w-full bg-transparent text-white outline-none font-medium text-base mt-0.5 tabular-nums font-mono"
              />
            </div>
          </div>

          {plan.targetSimulation && (
            <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs">
              {plan.targetSimulation.reachable ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Required {unitMode === "lot" ? "Lots" : "Units"}</span>
                    <span className="text-emerald-400 font-semibold tabular-nums font-mono">
                      {formatPlainNumber(plan.targetSimulation.neededQty, 2)} {unitMode === "lot" ? "lot" : "sh"} (
                      {formatPlainNumber(plan.targetSimulation.neededShares, 2)} sh)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Additional Capital</span>
                    <span className="text-white font-semibold tabular-nums font-mono">
                      {formatPlainNumber(plan.targetSimulation.neededCost, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Resulting Avg Price</span>
                    <span className="text-gray-200 font-medium tabular-nums font-mono">
                      {formatPlainNumber(plan.targetSimulation.resultingAvg, 2)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-amber-300">{plan.targetSimulation.reason}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
