"use client";

import { useMemo, useState } from "react";
import { TrashIcon } from "@/components/ui/Icons";
import { PWAInstallButton } from "@/components/ui/PWAComponents";
import { formatCurrency, formatCurrencyShort, formatQty } from "@/lib/formatters";
import { computePeriodReturns } from "@/lib/portfolioEngine";
import { AreaChart } from "./Charts";

export function EquityGrowthView({ equitySeries, displaySymbol, usdIdr, totalEquity }) {
  const [chartRange, setChartRange] = useState("All");
  const [returnPeriod, setReturnPeriod] = useState("Monthly");

  const equityReturnData = useMemo(
    () => computePeriodReturns(equitySeries, returnPeriod),
    [equitySeries, returnPeriod]
  );

  return (
    <div className="p-1 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-400">Total Equity</p>
          <p className="text-2xl sm:text-3xl font-bold text-white mt-0.5 tabular-nums">
            {formatCurrency(totalEquity, false, displaySymbol, usdIdr)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-gray-400 tabular-nums">
            {displaySymbol === "Rp"
              ? formatCurrency(totalEquity, false, "$", usdIdr)
              : formatCurrency(totalEquity, false, "Rp", usdIdr)}
          </p>
          <p className="text-[11px] text-gray-500 tabular-nums">
            1 USD = Rp {Math.round(usdIdr).toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      <AreaChart
        data={equitySeries}
        displaySymbol={displaySymbol}
        usdIdr={usdIdr}
        range={chartRange}
        setRange={setChartRange}
      />

      <div className="pt-2 max-h-64 overflow-y-auto border-t border-white/10">
        <div className="flex justify-between items-center mb-3 sticky top-0 bg-zinc-900/95 backdrop-blur-sm py-2">
          <h3 className="text-sm sm:text-base font-semibold text-white">Total Equity Return</h3>
          <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-white/10 rounded-lg">
            {["Daily", "Monthly", "Yearly"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReturnPeriod(p)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                  returnPeriod === p ? "bg-zinc-800 text-white" : "text-gray-400 hover:text-gray-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <table className="w-full text-xs sm:text-sm">
          <thead className="text-left text-gray-500 text-xs">
            <tr>
              <th className="p-2 font-normal">Period</th>
              <th className="p-2 font-normal text-right">End Equity</th>
              <th className="p-2 font-normal text-right">Net Flow</th>
              <th className="p-2 font-normal text-right">Return</th>
            </tr>
          </thead>
          <tbody>
            {equityReturnData.map((row) => (
              <tr key={row.key || row.date} className="border-t border-white/10">
                <td className="p-2 text-gray-300">{row.date}</td>
                <td className="p-2 text-right font-medium text-white tabular-nums">
                  {formatCurrencyShort(row.equity, false, displaySymbol, usdIdr)}
                </td>
                <td className="p-2 text-right text-gray-400 tabular-nums">
                  {row.netFlow === 0
                    ? "-"
                    : `${row.netFlow > 0 ? "+" : ""}${formatCurrencyShort(row.netFlow, false, displaySymbol, usdIdr)}`}
                </td>
                <td
                  className={`p-2 text-right font-semibold tabular-nums ${
                    row.pnl >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {row.pnl >= 0 ? "+" : ""}
                  {formatCurrencyShort(row.pnl, false, displaySymbol, usdIdr)} ({row.pnlPct.toFixed(2)}%)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HistoryView({ transactions, usdIdr, displaySymbol, onDeleteTransaction }) {
  return (
    <div className="p-1 max-h-[70vh] overflow-y-auto">
      <table className="w-full text-[10px] sm:text-sm">
        <thead className="text-left text-gray-500 text-xs sticky top-0 bg-zinc-900/80 backdrop-blur-sm z-10">
          <tr>
            <th className="p-2 sm:p-3">Time</th>
            <th className="p-2 sm:p-3">Type</th>
            <th className="p-2 sm:p-3">Detail</th>
            <th className="p-2 sm:p-3 text-right">Nominal</th>
            <th className="p-2 sm:p-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {[...transactions]
            .sort((a, b) => b.date - a.date)
            .map((tx) => (
              <tr key={tx.id} className="border-t border-white/10 hover:bg-white/5 transition-colors">
                <td className="p-2 sm:p-3 text-gray-400 text-[9px] sm:text-xs">
                  {new Date(tx.date).toLocaleDateString()}
                  <br />
                  {new Date(tx.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </td>
                <td className="p-2 sm:p-3 capitalize font-semibold">{tx.type}</td>
                <td className="p-2 sm:p-3 text-[9px] sm:text-xs truncate max-w-[80px] sm:max-w-[150px]">
                  {tx.type === "buy" || tx.type === "sell" || tx.type === "delete" ? (
                    <>
                      <div>
                        <strong className="truncate block">{tx.symbol}</strong>
                      </div>
                      <div className="truncate tabular-nums">
                        {formatQty(tx.qty)} @ {formatCurrencyShort(tx.pricePerUnit, true, displaySymbol, usdIdr)}
                      </div>
                    </>
                  ) : (
                    <span>-</span>
                  )}
                </td>
                <td className="p-2 sm:p-3 text-right tabular-nums whitespace-nowrap">
                  {formatCurrencyShort(
                    tx.type === "deposit" || tx.type === "withdraw" ? tx.amount : (tx.cost || tx.proceeds || 0) * usdIdr,
                    false,
                    "Rp",
                    usdIdr
                  )}
                </td>
                <td className="p-2 sm:p-3 text-right align-middle">
                  <button
                    type="button"
                    aria-label={`Delete ${tx.type} transaction`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTransaction(tx.id);
                    }}
                    className="text-red-500 hover:text-red-400 bg-red-500/10 hover:bg-red-500/20 p-1.5 sm:p-2 rounded-md inline-flex items-center justify-center cursor-pointer relative z-20"
                  >
                    <TrashIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </td>
              </tr>
            ))}
          {transactions.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-gray-500">
                No history
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function BalanceManager({ onConfirm, displaySymbol }) {
  const [amount, setAmount] = useState("");
  const currencyName = displaySymbol === "$" ? "USD" : "IDR";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(amount);
      }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="balance-amount-input" className="block text-sm font-medium mb-1 text-gray-400">
          Amount (in {currencyName})
        </label>
        <input
          id="balance-amount-input"
          type="number"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          className="w-full bg-zinc-800 px-3 py-2 rounded border border-zinc-700 text-white tabular-nums"
          placeholder={`e.g. ${displaySymbol === "$" ? "1000" : "1000000"}`}
        />
      </div>
      <button type="submit" className="w-full py-2.5 rounded font-semibold bg-emerald-600 text-white hover:bg-emerald-500">
        Confirm
      </button>
    </form>
  );
}

export function ManagePortfolioSheet({ onAddBalance, onWithdraw, onClearAll, onExport, onImport, onGoogleSheets }) {
  return (
    <div className="p-4 text-white text-sm">
      <h3 className="text-base font-semibold mb-4 px-2">Manage Portfolio</h3>
      <div className="space-y-1">
        <button type="button" onClick={onAddBalance} className="w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-gray-300">
          Add Balance
        </button>
        <button type="button" onClick={onWithdraw} className="w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-gray-300">
          Withdraw
        </button>
        <div className="border-t border-zinc-700 my-2" />
        <button type="button" onClick={onGoogleSheets} className="w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-emerald-400 font-medium">
          Sync with Google Sheets
        </button>
        <button type="button" onClick={onExport} className="w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-gray-300">
          Export as CSV
        </button>
        <button type="button" onClick={onImport} className="w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-gray-300">
          Import from CSV/TSV
        </button>
        <PWAInstallButton variant="menu" />
        <div className="border-t border-zinc-700 my-2" />
        <button type="button" onClick={onClearAll} className="w-full text-left p-2.5 rounded hover:bg-red-700/20 text-red-400">
          Erase all data
        </button>
      </div>
    </div>
  );
}

export function AssetOptionsPanel({ sortBy, setSortBy, displayAs, setDisplayAs, onClose }) {
  return (
    <div className="space-y-6 text-gray-300">
      <div>
        <h3 className="font-semibold text-white mb-3">Sort Assets By</h3>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="radio" name="sort" value="default" checked={sortBy === "default"} onChange={(e) => setSortBy(e.target.value)} className="accent-emerald-500" />
            Default
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="radio" name="sort" value="allocation" checked={sortBy === "allocation"} onChange={(e) => setSortBy(e.target.value)} className="accent-emerald-500" />
            Allocation (High to Low)
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="radio" name="sort" value="purchaseDate" checked={sortBy === "purchaseDate"} onChange={(e) => setSortBy(e.target.value)} className="accent-emerald-500" />
            Purchase Date (Oldest First)
          </label>
        </div>
      </div>
      <div>
        <h3 className="font-semibold text-white mb-3">Display As</h3>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="radio" name="display" value="card" checked={displayAs === "card"} onChange={(e) => setDisplayAs(e.target.value)} className="accent-emerald-500" />
            Cards
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="radio" name="display" value="table" checked={displayAs === "table"} onChange={(e) => setDisplayAs(e.target.value)} className="accent-emerald-500" />
            Table
          </label>
        </div>
      </div>
      <div className="pt-4 border-t border-white/10 flex justify-end">
        <button type="button" onClick={onClose} className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded font-semibold text-sm">
          Done
        </button>
      </div>
    </div>
  );
}

export function AssetTableView({ rows, displaySymbol, usdIdr, onRowClick }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="text-[10px] sm:text-xs text-gray-400 font-normal">
          <tr>
            <th scope="col" className="px-2 sm:px-4 py-2 sm:py-3">
              <div>Code</div>
              <div className="text-[9px] sm:text-[10px] font-normal mt-0.5">Qty</div>
            </th>
            <th scope="col" className="px-2 sm:px-4 py-2 sm:py-3 text-right">
              <div>Invested</div>
              <div className="text-[9px] sm:text-[10px] font-normal mt-0.5">Avg Price</div>
            </th>
            <th scope="col" className="px-2 sm:px-4 py-2 sm:py-3 text-right">
              <div>Market</div>
              <div className="text-[9px] sm:text-[10px] font-normal mt-0.5">Current</div>
            </th>
            <th scope="col" className="px-2 sm:px-4 py-2 sm:py-3 text-right">
              <div>Gain P&L</div>
              <div className="text-[9px] sm:text-[10px] font-normal mt-0.5">%</div>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pnlColor = r.pnlUSD >= 0 ? "text-emerald-400" : "text-red-400";
            const pnlPrefix = r.pnlUSD > 0 ? "+" : "";
            return (
              <tr
                key={r.id}
                onClick={() => onRowClick(r)}
                className="border-b border-zinc-800 hover:bg-zinc-800/50 cursor-pointer"
              >
                <td className="px-2 sm:px-4 py-3 align-top min-w-0 max-w-[80px] sm:max-w-none">
                  <div className="font-medium text-white truncate w-full text-[11px] sm:text-sm">{r.symbol}</div>
                  <div className="text-[10px] sm:text-xs text-gray-400 truncate tabular-nums">{formatQty(r.shares)}</div>
                </td>
                <td className="px-2 sm:px-4 py-3 text-right align-top tabular-nums whitespace-nowrap">
                  <div className="font-medium text-white text-[10px] sm:text-xs">
                    {formatCurrencyShort(r.investedUSD, true, displaySymbol, usdIdr)}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-gray-400">
                    {formatCurrencyShort(r.avgPrice, true, displaySymbol, usdIdr)}
                  </div>
                </td>
                <td className="px-2 sm:px-4 py-3 text-right align-top tabular-nums whitespace-nowrap">
                  <div className="font-medium text-white text-[10px] sm:text-xs">
                    {formatCurrencyShort(r.marketValueUSD, true, displaySymbol, usdIdr)}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-gray-400">
                    {r.type === "nonliquid" ? "-" : formatCurrencyShort(r.lastPriceUSD, true, displaySymbol, usdIdr)}
                  </div>
                </td>
                <td className="px-2 sm:px-4 py-3 text-right align-top tabular-nums whitespace-nowrap">
                  <div className={`font-medium ${pnlColor} text-[10px] sm:text-xs`}>
                    {pnlPrefix}
                    {formatCurrencyShort(r.pnlUSD, true, displaySymbol, usdIdr)}
                  </div>
                  <div className={`text-[9px] sm:text-[10px] ${pnlColor}`}>
                    {pnlPrefix}
                    {r.pnlPct.toFixed(2)}%
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
