"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ExitFullscreenIcon,
  FullscreenIcon,
  StarIcon,
  TrashIcon,
  TrendingUpIcon,
  WalletIcon,
} from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency, toNum } from "@/lib/formatters";

export function AddAssetForm({
  searchMode,
  setSearchMode,
  query,
  setQuery,
  suggestions,
  setSuggestions,
  selectedSuggestion,
  setSelectedSuggestion,
  isSearching,
  setIsSearching,
  addAssetWithInitial,
  addNonLiquidAsset,
  nlName,
  setNlName,
  nlQty,
  setNlQty,
  nlPrice,
  setNlPrice,
  nlPriceCcy,
  setNlPriceCcy,
  nlPurchaseDate,
  setNlPurchaseDate,
  nlCoupon,
  setNlCoupon,
  nlYoy,
  setNlYoy,
  nlDesc,
  setNlDesc,
  nlIncomeFreq,
  setNlIncomeFreq,
  displaySymbol,
  usdIdr,
  handleSetWatchedAsset,
  watchedAssets,
}) {
  const [shares, setShares] = useState("");
  const [price, setPrice] = useState("");
  const [total, setTotal] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFetchingQuote, setIsFetchingQuote] = useState(false);
  const [quoteHint, setQuoteHint] = useState("");

  const handleInputChange = (field, value) => {
    if (field === "shares") {
      setShares(value);
      const num = toNum(price) * toNum(value);
      setTotal(num > 0 ? `${num}` : "");
    } else if (field === "price") {
      setPrice(value);
      const num = toNum(value) * toNum(shares);
      setTotal(num > 0 ? `${num}` : "");
    } else if (field === "total") {
      setTotal(value);
      const nTotal = toNum(value);
      const nShares = toNum(shares);
      if (nShares > 0 && nTotal >= 0) setPrice(String(Number((nTotal / nShares).toFixed(6))));
    }
  };

  const applyPriceToForm = (rawPrice, currency) => {
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) return;
    let displayPrice = rawPrice;
    if (currency === "IDR" && displaySymbol === "$") {
      displayPrice = rawPrice / (usdIdr || 18400);
    } else if (currency !== "IDR" && displaySymbol === "Rp") {
      displayPrice = rawPrice * (usdIdr || 18400);
    }
    const formatted =
      displaySymbol === "Rp" ? String(Math.round(displayPrice)) : String(Number(displayPrice.toFixed(4)));
    setPrice(formatted);
    if (toNum(shares) > 0) {
      setTotal(String(toNum(formatted) * toNum(shares)));
    }
    setQuoteHint(`Live: ${displaySymbol === "Rp" ? `Rp ${Math.round(displayPrice).toLocaleString("id-ID")}` : `$${Number(displayPrice.toFixed(4))}`}`);
  };

  const handleSelectAsset = async (s) => {
    setSelectedSuggestion(s);
    setQuery(s.display);
    setIsDropdownOpen(false);
    setSuggestions([]);
    setQuoteHint("");

    if (s.livePrice) {
      applyPriceToForm(s.livePrice, s.currency || (s.symbol?.endsWith(".JK") ? "IDR" : "USD"));
      return;
    }

    setIsFetchingQuote(true);
    try {
      const params = new URLSearchParams({
        symbol: s.symbol || "",
        type: s.type || "stock",
        coingeckoId: s.coingeckoId || (s.type === "crypto" ? s.id : ""),
        yahooSymbol: s.yahooSymbol || s.symbol || "",
      });
      const res = await fetch(`/api/assets/quote?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.price > 0) {
          applyPriceToForm(data.price, data.currency);
        }
      }
    } catch {} finally {
      setIsFetchingQuote(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex border-b border-white/10 overflow-x-auto">
        {[
          { key: "all", label: "All Markets" },
          { key: "stock", label: "IDX & US Stocks" },
          { key: "crypto", label: "Crypto" },
          { key: "nonliquid", label: "Alternative Assets" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setSearchMode(item.key);
              setQuoteHint("");
            }}
            className={`px-3 py-2 text-sm font-medium whitespace-nowrap shrink-0 ${
              searchMode === item.key ? "text-white border-b-2 border-emerald-400" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {searchMode !== "nonliquid" ? (
        <div className="space-y-4">
          <div className="relative z-50">
            <input
              value={query}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedSuggestion(null);
                setQuoteHint("");
                setIsDropdownOpen(true);
              }}
              placeholder="Search IDX (BBCA, BBRI), US (NVDA, AAPL), or Crypto (BTC, SOL)..."
              aria-label="Search asset by code or name"
              className="w-full rounded-lg bg-zinc-800 px-3 py-2.5 text-sm outline-none border border-zinc-700 focus:border-emerald-500/60 text-white pr-10"
            />
            {isSearching && (
              <div className="absolute right-3 top-3 w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            )}

            {isDropdownOpen && suggestions.length > 0 && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setIsDropdownOpen(false);
                    setIsSearching(false);
                  }}
                />
                <div className="absolute z-50 mt-1.5 w-full bg-zinc-900/95 backdrop-blur-xl rounded-xl max-h-64 overflow-auto shadow-2xl border border-zinc-700">
                  {!query.trim() && (
                    <div className="px-3 py-1.5 text-[11px] font-medium text-gray-400 border-b border-white/5">
                      Popular Picks
                    </div>
                  )}
                  {suggestions.map((s, i) => (
                    <div key={`${s.type}:${s.id || s.symbol}:${i}`} className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-3 border-b border-white/5 last:border-b-0">
                      <button
                        type="button"
                        className="flex-1 flex items-center gap-3 text-left overflow-hidden"
                        onClick={() => handleSelectAsset(s)}
                      >
                        <img
                          src={s.image}
                          alt={s.symbol}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full bg-zinc-800 object-cover shrink-0 border border-white/10"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(s.symbol || "A")}&background=27272a&color=fff&rounded=true&bold=true`;
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-gray-100 truncate text-sm">{s.display}</div>
                          <div className="text-[11px] text-gray-400 flex items-center gap-1.5">
                            <span>{s.exchange || s.market || s.source}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{s.type}</span>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Watch ${s.symbol}`}
                        onClick={() =>
                          handleSetWatchedAsset({
                            id: s.id,
                            symbol: s.symbol,
                            name: s.display,
                            type: s.type,
                            image: s.image,
                          })
                        }
                        className="text-yellow-500 hover:text-yellow-400 p-1.5 shrink-0"
                      >
                        <StarIcon isFilled={watchedAssets.some((w) => w.id === s.id)} />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative z-10">
            <div>
              <label className="text-xs text-gray-400">Qty / Units</label>
              <input
                value={shares}
                onChange={(e) => handleInputChange("shares", e.target.value)}
                className="w-full mt-1 rounded-lg bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 100"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs text-gray-400">Price ({displaySymbol})</label>
                {isFetchingQuote ? (
                  <span className="text-[11px] text-gray-400">Fetching live price...</span>
                ) : quoteHint ? (
                  <span className="text-[11px] text-emerald-400 tabular-nums">{quoteHint}</span>
                ) : null}
              </div>
              <input
                value={price}
                onChange={(e) => handleInputChange("price", e.target.value)}
                className="w-full mt-1 rounded-lg bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
                type="text"
                inputMode="decimal"
                placeholder="Auto-fills on selection"
              />
            </div>
          </div>
          <div className="relative z-10">
            <label className="text-xs text-gray-400">Total Value ({displaySymbol})</label>
            <input
              value={total}
              onChange={(e) => handleInputChange("total", e.target.value)}
              className="w-full mt-1 rounded-lg bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
              type="text"
              inputMode="decimal"
              placeholder="0"
            />
          </div>
          <div className="flex justify-end relative z-10">
            <button
              type="button"
              onClick={() => addAssetWithInitial(shares, price)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg font-semibold text-sm"
            >
              Add Position
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                value={nlName}
                onChange={(e) => setNlName(e.target.value)}
                placeholder="Category (Property, Bond, Dividend, Land)"
                className="rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white"
              />
              <input
                value={nlQty}
                onChange={(e) => setNlQty(e.target.value)}
                placeholder="Qty / Units"
                type="number"
                className="rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
              />
              <div className="flex gap-2">
                <input
                  value={nlPrice}
                  onChange={(e) => setNlPrice(e.target.value)}
                  placeholder="Purchase Price"
                  type="number"
                  className="flex-1 rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
                />
                <select
                  value={nlPriceCcy}
                  onChange={(e) => setNlPriceCcy(e.target.value)}
                  aria-label="Alternative asset currency"
                  className="w-24 rounded bg-zinc-800 px-2 py-2 text-sm border border-zinc-700 text-white"
                >
                  <option value="IDR">IDR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex flex-col justify-center flex-1">
                  <span className="text-[10px] text-gray-500 ml-1 mb-0.5">Purchase Date</span>
                  <input
                    type="date"
                    value={nlPurchaseDate}
                    onChange={(e) => setNlPurchaseDate(e.target.value)}
                    className="rounded bg-zinc-800 px-3 py-1.5 text-sm border border-zinc-700 text-white w-full"
                  />
                </div>
                <div className="flex flex-col justify-center flex-1">
                  <span className="text-[10px] text-gray-500 ml-1 mb-0.5">Income Frequency</span>
                  <select
                    value={nlIncomeFreq}
                    onChange={(e) => setNlIncomeFreq(e.target.value)}
                    className="rounded bg-zinc-800 px-2 py-1.5 text-sm border border-zinc-700 text-white w-full"
                  >
                    <option value="None">None</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Semi Annual">Semi Annual</option>
                    <option value="Annual">Annual</option>
                  </select>
                </div>
              </div>
              <input
                value={nlCoupon}
                onChange={(e) => setNlCoupon(e.target.value)}
                placeholder="Coupon / Income (Nominal)"
                type="number"
                className="rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
              />
              <input
                value={nlYoy}
                onChange={(e) => setNlYoy(e.target.value)}
                placeholder="YoY Gain (%)"
                type="number"
                className="rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white tabular-nums"
              />
            </div>
            <input
              value={nlDesc}
              onChange={(e) => setNlDesc(e.target.value)}
              placeholder="Description (Optional)"
              className="w-full rounded bg-zinc-800 px-3 py-2 text-sm border border-zinc-700 text-white"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={addNonLiquidAsset}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded font-semibold"
            >
              Add Asset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AlternativeAssetDetails({ asset, usdIdr, displaySymbol }) {
  const purchase = new Date(asset.purchaseDate || asset.createdAt);
  const now = new Date();

  let years = now.getFullYear() - purchase.getFullYear();
  let months = now.getMonth() - purchase.getMonth();
  let days = now.getDate() - purchase.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const holdingPeriod = `${years > 0 ? `${years} Yr ` : ""}${months > 0 ? `${months} Mo ` : ""}${days} D`;
  const formatAmt = (val) => formatCurrency(val, true, displaySymbol, usdIdr);

  const exactYearsPassed = asset.exactYearsPassed || 0;
  const validPeriods = asset.validPeriods || 0;

  const freq = asset.incomeFrequency || "None";
  const incomePerPeriod = freq !== "None" ? asset.coupon * asset.shares : 0;

  let periodsPerYear = 1;
  if (freq === "Monthly") periodsPerYear = 12;
  if (freq === "Quarterly") periodsPerYear = 4;
  if (freq === "Semi Annual") periodsPerYear = 2;

  const annualIncome = incomePerPeriod * periodsPerYear;

  return (
    <div className="space-y-4">
      <div className="glass-card p-4 space-y-4 text-sm bg-zinc-900/50">
        <h4 className="font-semibold text-white border-b border-white/10 pb-2">Valuation Details & Logic</h4>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-gray-500 text-[10px] sm:text-xs block">Purchase Date</span>
            <span className="text-gray-200 font-medium">{purchase.toLocaleDateString()}</span>
          </div>
          <div>
            <span className="text-gray-500 text-[10px] sm:text-xs block">Holding Period</span>
            <span className="text-gray-200 font-medium">{holdingPeriod}</span>
          </div>
          <div>
            <span className="text-gray-500 text-[10px] sm:text-xs block">Initial Invested</span>
            <span className="text-gray-200 font-medium tabular-nums">{formatAmt(asset.investedUSD)}</span>
          </div>
          <div>
            <span className="text-gray-500 text-[10px] sm:text-xs block">Avg Price / Unit</span>
            <span className="text-gray-200 font-medium tabular-nums">{formatAmt(asset.avgPrice)}</span>
          </div>
        </div>

        <div className="bg-white/5 rounded-lg p-3 border border-white/5">
          <div className="font-medium text-emerald-400 mb-1 flex items-center gap-2">
            <TrendingUpIcon className="w-4 h-4" /> Capital Growth Calculation
          </div>
          <div className="flex justify-between text-xs text-gray-400 mb-2">
            <span>
              YoY Growth Rate: <strong className="text-white">{asset.nonLiquidYoy || 0}%</strong>
            </span>
            <span>
              Years Passed: <strong className="text-white">{exactYearsPassed.toFixed(2)}</strong>
            </span>
          </div>
          <div className="text-[10px] sm:text-xs text-gray-400 font-mono bg-black/40 p-2 rounded break-all">
            Invested + (Invested × {asset.nonLiquidYoy || 0}% × {exactYearsPassed.toFixed(2)})
          </div>
          <div className="text-right mt-2 text-sm">
            <span className="text-gray-500 mr-2">Est. Capital Value =</span>
            <span className="font-semibold text-white tabular-nums">
              {formatAmt(asset.capitalValueUSD || asset.investedUSD)}
            </span>
          </div>
        </div>

        <div className="bg-white/5 rounded-lg p-3 border border-white/5">
          <div className="font-medium text-sky-400 mb-2 flex items-center gap-2">
            <WalletIcon className="w-4 h-4" /> Income Generation Calculation
          </div>
          <div className="grid grid-cols-2 gap-y-3 gap-x-2 text-[10px] sm:text-xs text-gray-300 mb-3">
            <div>
              <span className="text-gray-500 block">Frequency</span>
              <span className="font-medium">{freq}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Income per Period</span>
              <span className="tabular-nums font-medium text-white">{formatAmt(incomePerPeriod)}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Est. Annual Income</span>
              <span className="tabular-nums font-medium">{formatAmt(annualIncome)}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Periods Passed</span>
              <span className="font-medium">{validPeriods}x</span>
            </div>
          </div>

          {freq !== "None" ? (
            <>
              <div className="text-[10px] sm:text-xs text-gray-400 font-mono bg-black/40 p-2 rounded">
                {formatAmt(incomePerPeriod)} × {validPeriods} periods
              </div>
              <div className="flex justify-between items-center mt-3 pt-2 border-t border-white/5">
                <div className="text-[10px] sm:text-xs">
                  <span className="text-gray-500 block sm:inline">Next Income Date: </span>
                  <span className="text-gray-200 font-medium">
                    {asset.nextIncomeDate ? new Date(asset.nextIncomeDate).toLocaleDateString() : "-"}
                  </span>
                </div>
                <div className="text-right text-sm">
                  <span className="text-gray-500 mr-2">Accumulated =</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatAmt(asset.accumulatedCouponUSD || 0)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-gray-500 italic mt-1 bg-black/20 p-2 rounded text-center">
              No income frequency active.
            </div>
          )}
        </div>

        <div className="flex justify-between items-center p-3 bg-zinc-800/80 rounded-lg border border-white/10 mt-2">
          <span className="text-sm font-semibold text-gray-300">Total Market Value</span>
          <span className="text-lg font-bold text-emerald-400 tabular-nums">{formatAmt(asset.marketValueUSD)}</span>
        </div>
      </div>
    </div>
  );
}

export function TradeForm({ asset, onBuy, onSell, onDelete, usdIdr, displaySymbol }) {
  const [mode, setMode] = useState("buy");
  const [shares, setShares] = useState("");
  const [price, setPrice] = useState("");
  const [total, setTotal] = useState("");

  useEffect(() => {
    if (asset) {
      const priceVal = displaySymbol === "Rp" ? asset.lastPriceUSD * usdIdr : asset.lastPriceUSD;
      setPrice(String(Number.isFinite(priceVal) ? (displaySymbol === "$" ? priceVal.toFixed(8) : Math.round(priceVal)) : ""));
      setShares("");
      setTotal("");
    }
  }, [asset, usdIdr, displaySymbol, mode]);

  const handleInputChange = (field, value) => {
    if (field === "shares") {
      setShares(value);
      const nPrice = toNum(price);
      const nShares = toNum(value);
      setTotal(nPrice >= 0 && nShares >= 0 ? (nPrice * nShares).toString() : "");
    } else if (field === "price") {
      setPrice(value);
      const nPrice = toNum(value);
      const nShares = toNum(shares);
      setTotal(nPrice >= 0 && nShares >= 0 ? (nPrice * nShares).toString() : "");
    } else if (field === "total") {
      setTotal(value);
      const nTotal = toNum(value);
      const nShares = toNum(shares);
      if (nShares > 0 && nTotal >= 0) setPrice(String((nTotal / nShares).toFixed(8)));
    }
  };

  const priceUSD = displaySymbol === "Rp" ? toNum(price) / usdIdr : toNum(price);
  const doSubmit = () => {
    if (mode === "buy") onBuy(asset, shares, priceUSD);
    else if (mode === "sell") onSell(asset, shares, priceUSD);
  };

  return (
    <div className="space-y-3">
      <div className="flex bg-zinc-800 rounded-full p-1">
        <button
          type="button"
          onClick={() => setMode("buy")}
          className={`w-1/2 py-1.5 text-xs font-semibold rounded-full ${
            mode === "buy" ? "bg-emerald-600 text-white" : "text-gray-300"
          }`}
        >
          Buy
        </button>
        <button
          type="button"
          onClick={() => setMode("sell")}
          className={`w-1/2 py-1.5 text-xs font-semibold rounded-full ${
            mode === "sell" ? "bg-red-600 text-white" : "text-gray-300"
          }`}
        >
          Sell
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="text-xs text-gray-400">Qty</label>
          <input
            type="text"
            inputMode="decimal"
            value={shares}
            onChange={(e) => handleInputChange("shares", e.target.value)}
            className="w-full text-sm mt-1 bg-zinc-800 px-2 py-1.5 rounded border border-zinc-700 text-white tabular-nums"
          />
        </div>
        <div>
          <label className="text-xs text-gray-400">Price ({displaySymbol})</label>
          <input
            type="text"
            inputMode="decimal"
            value={price}
            onChange={(e) => handleInputChange("price", e.target.value)}
            className="w-full text-sm mt-1 bg-zinc-800 px-2 py-1.5 rounded border border-zinc-700 text-white tabular-nums"
          />
        </div>
        <div>
          <label className="text-xs text-gray-400">Total ({displaySymbol})</label>
          <input
            type="text"
            inputMode="decimal"
            value={total}
            onChange={(e) => handleInputChange("total", e.target.value)}
            className="w-full text-sm mt-1 bg-zinc-800 px-2 py-1.5 rounded border border-zinc-700 text-white tabular-nums"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={doSubmit}
          className={`flex-1 py-2 rounded font-semibold text-white text-sm ${
            mode === "buy" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
          }`}
        >
          Confirm {mode.charAt(0).toUpperCase() + mode.slice(1)}
        </button>
        <button
          type="button"
          onClick={() => onDelete(asset)}
          aria-label={`Liquidate ${asset.symbol}`}
          title="Delete (liquidate)"
          className="py-2 px-3 rounded bg-zinc-700 hover:bg-zinc-600 text-white flex items-center gap-2"
        >
          <TrashIcon className="w-4 h-4 text-white" />
        </button>
      </div>
    </div>
  );
}

export function TradingViewWidget({ asset, isFullscreen, onToggleFullscreen }) {
  const containerRef = useRef(null);
  const reactId = useId();

  const formatSymbolForTV = (target) => {
    if (!target) return "";
    if (target.type === "crypto") return `BINANCE:${target.symbol.toUpperCase()}USDT`;
    if (target.type === "stock") {
      if (target.symbol.endsWith(".JK")) return `IDX:${target.symbol.replace(".JK", "")}`;
      if (target.id === "SPY" || target.symbol === "S&P 500") return "AMEX:SPY";
      if (target.id === "QQQ" || target.symbol === "NASDAQ") return "NASDAQ:QQQ";
      return target.symbol;
    }
    return target.symbol;
  };

  useEffect(() => {
    if (!asset) return;
    const scriptId = "tradingview-widget-script";
    let script = document.getElementById(scriptId);
    const tvSymbol = formatSymbolForTV(asset);

    const createWidget = () => {
      if (containerRef.current && typeof window.TradingView !== "undefined" && asset) {
        containerRef.current.innerHTML = "";
        new window.TradingView.widget({
          autosize: true,
          symbol: tvSymbol,
          interval: "D",
          timezone: "Asia/Jakarta",
          theme: "dark",
          style: "1",
          locale: "en",
          enable_publishing: false,
          allow_symbol_change: false,
          hide_side_toolbar: true,
          hide_top_toolbar: false,
          container_id: containerRef.current.id,
        });
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://s3.tradingview.com/tv.js";
      script.type = "text/javascript";
      script.async = true;
      script.onload = createWidget;
      document.head.appendChild(script);
    } else {
      createWidget();
    }
  }, [asset]);

  if (!asset) return null;
  const uniqueId = `tradingview-widget-container-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const tvSymbol = formatSymbolForTV(asset);

  return (
    <div
      className={
        isFullscreen
          ? "tradingview-widget-container flex flex-col bg-zinc-950 w-full h-full flex-1 min-h-0"
          : "tradingview-widget-container flex flex-col bg-zinc-950 rounded-xl border border-white/10 overflow-hidden h-[50vh] sm:h-[60vh] w-full min-h-[360px]"
      }
    >
      <div className="flex items-center justify-between px-3 py-2 bg-zinc-900/95 border-b border-white/10 shrink-0">
        <span className="text-xs font-mono text-gray-400 truncate">{tvSymbol}</span>
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? "Minimize chart" : "Fullscreen chart"}
          aria-pressed={isFullscreen}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-gray-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          {isFullscreen ? (
            <>
              <ExitFullscreenIcon className="text-emerald-400" />
              <span>Minimize</span>
            </>
          ) : (
            <>
              <FullscreenIcon className="text-gray-300" />
              <span>Fullscreen</span>
            </>
          )}
        </button>
      </div>
      <div className="relative flex-1 min-h-0 w-full bg-zinc-900">
        <div id={uniqueId} ref={containerRef} className="w-full h-full" />
      </div>
    </div>
  );
}

export function AssetDetailModal({ isOpen, onClose, asset, onBuy, onSell, onDelete, usdIdr, displaySymbol }) {
  const [isChartFullscreen, setIsChartFullscreen] = useState(false);

  useEffect(() => {
    if (!isOpen) setIsChartFullscreen(false);
  }, [isOpen]);

  if (!isOpen || !asset) return null;

  const handleClose = () => {
    if (isChartFullscreen) {
      setIsChartFullscreen(false);
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={<div className="truncate max-w-[200px] sm:max-w-full">{`${asset.symbol} - ${asset.name}`}</div>}
      size="3xl"
      fullViewport={isChartFullscreen && asset.type !== "nonliquid"}
    >
      <div className={isChartFullscreen && asset.type !== "nonliquid" ? "flex-1 flex flex-col min-h-0 h-full" : "space-y-4"}>
        {asset.type === "nonliquid" ? (
          <AlternativeAssetDetails asset={asset} usdIdr={usdIdr} displaySymbol={displaySymbol} />
        ) : (
          <TradingViewWidget
            asset={asset}
            isFullscreen={isChartFullscreen}
            onToggleFullscreen={() => setIsChartFullscreen((prev) => !prev)}
          />
        )}
        {!isChartFullscreen && asset.shares > 0 && (
          <div className="border-t border-white/10 pt-4 mt-4 relative z-10">
            <TradeForm
              asset={asset}
              onBuy={onBuy}
              onSell={onSell}
              onDelete={onDelete}
              usdIdr={usdIdr}
              displaySymbol={displaySymbol}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
