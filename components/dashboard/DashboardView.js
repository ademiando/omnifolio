"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightIconSimple,
  MoreVerticalIcon,
  PencilIcon,
  SearchIcon,
  UserAvatar,
} from "@/components/ui/Icons";
import { BottomSheet, ConfirmModal, Modal } from "@/components/ui/Modal";
import { PWAInstallButton } from "@/components/ui/PWAComponents";
import {
  formatCurrency,
  formatCurrencyCompactNoSymbol,
  formatCurrencyShort,
  formatQty,
  toNum,
} from "@/lib/formatters";
import {
  buildEquitySeries,
  computeDerivedPortfolioData,
  ensureNumericAsset,
  parseTransactionsCsv,
  patchLegacyTransactions,
  recalculatePortfolioFromTransactions,
  serializeTransactionsCsv,
} from "@/lib/portfolioEngine";
import { searchLocalCatalog } from "@/lib/assetCatalog";
import { AddAssetForm, AssetDetailModal } from "./AssetModals";
import { AreaChart, Sparkline } from "./Charts";
import { PortfolioAllocation } from "./PortfolioAllocation";
import {
  AssetOptionsPanel,
  AssetTableView,
  BalanceManager,
  EquityGrowthView,
  HistoryView,
  ManagePortfolioSheet,
} from "./PortfolioModals";
import { SheetsSyncModal } from "./SheetsSyncModal";
import { TradeStatsView } from "./TradeStatsView";

const STORAGE_VERSION = "v47";
const isBrowser = typeof window !== "undefined";

const DEFAULT_WATCHED = [
  {
    id: "QQQ",
    symbol: "NASDAQ",
    name: "Nasdaq 100 (QQQ)",
    type: "stock",
    image: "https://s3-symbol-logo.tradingview.com/nasdaq--big.svg",
  },
  {
    id: "bitcoin",
    symbol: "BTC",
    name: "Bitcoin",
    type: "crypto",
    image: "https://assets.coingecko.com/coins/images/1/small/bitcoin.png",
  },
];

const safeGetStorage = (key, fallback) => {
  if (!isBrowser) return fallback;
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
};

const safeSetStorage = (key, value) => {
  if (!isBrowser) return;
  try {
    localStorage.setItem(key, value);
  } catch {}
};

const safeRemoveStorage = (key) => {
  if (!isBrowser) return;
  try {
    localStorage.removeItem(key);
  } catch {}
};

const fetchWithTimeout = async (url, options = {}, timeout = 5000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
};

export default function DashboardView() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [hydratedNow, setHydratedNow] = useState(1700000000000);
  const [assets, setAssets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [financialSummaries, setFinancialSummaries] = useState({
    realizedUSD: 0,
    tradingBalance: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
  });
  const [displaySymbol, setDisplaySymbol] = useState("Rp");
  const [usdIdr, setUsdIdr] = useState(18400);
  const [historicalPrices, setHistoricalPrices] = useState(null);
  const [profilePic, setProfilePic] = useState(null);
  const [watchedAssets, setWatchedAssets] = useState(DEFAULT_WATCHED);
  const [watchedAssetData, setWatchedAssetData] = useState({});
  const [hasPolledWatchlist, setHasPolledWatchlist] = useState(false);
  const [priceHistory, setPriceHistory] = useState({});
  const [priceFlashes, setPriceFlashes] = useState({});
  const [assetDisplayAs, setAssetDisplayAs] = useState("card");
  const [assetSortBy, setAssetSortBy] = useState("default");

  const [isProfileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isViewPhotoOpen, setIsViewPhotoOpen] = useState(false);
  const [isAddAssetModalOpen, setAddAssetModalOpen] = useState(false);
  const [searchMode, setSearchMode] = useState("all");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isManagePortfolioOpen, setManagePortfolioOpen] = useState(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [isBalanceModalOpen, setBalanceModalOpen] = useState(false);
  const [balanceModalMode, setBalanceModalMode] = useState("Add");
  const [isAssetDetailModalOpen, setAssetDetailModalOpen] = useState(false);
  const [selectedAssetForDetail, setSelectedAssetForDetail] = useState(null);
  const [isEquityModalOpen, setIsEquityModalOpen] = useState(false);
  const [isAllocationModalOpen, setIsAllocationModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isPerformanceModalOpen, setIsPerformanceModalOpen] = useState(false);
  const [isAssetOptionsOpen, setIsAssetOptionsOpen] = useState(false);

  const [nlName, setNlName] = useState("");
  const [nlQty, setNlQty] = useState("");
  const [nlPrice, setNlPrice] = useState("");
  const [nlPriceCcy, setNlPriceCcy] = useState("IDR");
  const [nlPurchaseDate, setNlPurchaseDate] = useState("");
  const [nlCoupon, setNlCoupon] = useState("");
  const [nlYoy, setNlYoy] = useState("");
  const [nlDesc, setNlDesc] = useState("");
  const [nlIncomeFreq, setNlIncomeFreq] = useState("None");

  const [notice, setNotice] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const importInputRef = useRef(null);
  const prevAssetsRef = useRef({});
  const searchTimeoutRef = useRef(null);

  const showNotice = (message, tone = "error") => {
    setNotice({ message, tone });
    setTimeout(() => {
      setNotice((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Hydrate persisted state safely after mount
  useEffect(() => {
    try {
      const savedAssets = JSON.parse(safeGetStorage(`pf_assets_${STORAGE_VERSION}`, "[]")).map(ensureNumericAsset);
      const savedTxs = JSON.parse(safeGetStorage(`pf_transactions_${STORAGE_VERSION}`, "[]"));
      const savedSym = safeGetStorage(`pf_display_sym_${STORAGE_VERSION}`, "Rp");
      const savedRate = Number(safeGetStorage(`pf_usd_idr_rate_${STORAGE_VERSION}`, "18400")) || 18400;
      const savedPic = safeGetStorage(`pf_profile_pic_${STORAGE_VERSION}`, null);
      const savedWatched = JSON.parse(
        safeGetStorage(`pf_watched_assets_${STORAGE_VERSION}`, JSON.stringify(DEFAULT_WATCHED))
      );
      const savedHistory = JSON.parse(safeGetStorage(`pf_price_history_${STORAGE_VERSION}`, "{}"));
      const savedDisplayAs = safeGetStorage(`pf_asset_display_as_${STORAGE_VERSION}`, "card");

      setAssets(savedAssets);
      setTransactions(savedTxs);
      setDisplaySymbol(savedSym);
      setUsdIdr(savedRate);
      setProfilePic(savedPic);
      setWatchedAssets(savedWatched);
      setPriceHistory(savedHistory);
      setAssetDisplayAs(savedDisplayAs);
    } catch {}
    setHydratedNow(Date.now());
    setIsHydrated(true);
  }, []);

  // Fetch initial real-time spot USD/IDR rate immediately
  useEffect(() => {
    let active = true;
    const fetchInitialRate = async () => {
      try {
        const res = await fetch("/api/fx/usdidr");
        if (!res.ok) return;
        const data = await res.json();
        if (active && Number(data?.rate) > 0) {
          setUsdIdr(data.rate);
          safeSetStorage(`pf_usd_idr_rate_${STORAGE_VERSION}`, data.rate.toString());
        }
      } catch (e) {
        if (e?.name !== "AbortError") console.warn("Initial IDR rate fetch failed", e);
      }
    };
    fetchInitialRate();
    return () => {
      active = false;
    };
  }, []);

  // Recalculate state from transactions
  useEffect(() => {
    if (!isHydrated) return;
    const { patchedTxs, needsPatch } = patchLegacyTransactions(transactions, usdIdr);
    if (needsPatch) {
      safeSetStorage(`pf_transactions_${STORAGE_VERSION}`, JSON.stringify(patchedTxs));
      setTransactions(patchedTxs);
      return;
    }
    safeSetStorage(`pf_transactions_${STORAGE_VERSION}`, JSON.stringify(transactions));
    const priceMap = {};
    assets.forEach((a) => {
      priceMap[a.id] = {
        lastPriceUSD: a.lastPriceUSD,
        change24hUSD: a.change24hUSD,
        change24hPct: a.change24hPct,
      };
    });
    const next = recalculatePortfolioFromTransactions(transactions, usdIdr, priceMap);
    setAssets(next.assets);
    setFinancialSummaries(next.financialSummaries);
  }, [transactions, usdIdr, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeSetStorage(`pf_assets_${STORAGE_VERSION}`, JSON.stringify(assets));
    prevAssetsRef.current = assets.reduce((acc, asset) => {
      acc[asset.id] = asset;
      return acc;
    }, {});
  }, [assets, isHydrated]);

  useEffect(() => {
    if (isHydrated) safeSetStorage(`pf_display_sym_${STORAGE_VERSION}`, displaySymbol);
  }, [displaySymbol, isHydrated]);
  useEffect(() => {
    if (isHydrated) safeSetStorage(`pf_watched_assets_${STORAGE_VERSION}`, JSON.stringify(watchedAssets));
  }, [watchedAssets, isHydrated]);
  useEffect(() => {
    if (isHydrated) safeSetStorage(`pf_price_history_${STORAGE_VERSION}`, JSON.stringify(priceHistory));
  }, [priceHistory, isHydrated]);
  useEffect(() => {
    if (isHydrated) safeSetStorage(`pf_asset_display_as_${STORAGE_VERSION}`, assetDisplayAs);
  }, [assetDisplayAs, isHydrated]);

  // Fetch daily historical prices for held/transacted assets so equity curve is accurate
  useEffect(() => {
    if (!isHydrated) return;
    const assetMap = new Map();
    for (const a of assets) {
      if (a.type !== "nonliquid") {
        assetMap.set(a.id, { id: a.id, symbol: a.symbol, yahooSymbol: a.yahooSymbol, type: a.type });
      }
    }
    for (const tx of transactions) {
      if ((tx.type === "buy" || tx.type === "sell") && tx.assetId && !assetMap.has(tx.assetId)) {
        const stub = tx.assetStub || { type: "stock", symbol: tx.symbol };
        if (stub.type !== "nonliquid") {
          assetMap.set(tx.assetId, {
            id: tx.assetId,
            symbol: stub.symbol || tx.symbol,
            yahooSymbol: stub.yahooSymbol,
            type: stub.type || "stock",
          });
        }
      }
    }
    const items = Array.from(assetMap.values());
    if (items.length === 0) {
      setHistoricalPrices(null);
      return;
    }

    let active = true;
    const controller = new AbortController();
    fetch("/api/portfolio/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assets: items, range: "2y" }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setHistoricalPrices(data);
      })
      .catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [isHydrated, assets.length, transactions.length]);

  // Poll live prices & spot USD/IDR
  useEffect(() => {
    if (!isHydrated) return;
    let active = true;
    const controller = new AbortController();

    const pollPrices = async () => {
      let latestUsdIdr = usdIdr;
      try {
        const resIdr = await fetch("/api/fx/usdidr", {
          signal: controller.signal,
        });
        if (resIdr.ok) {
          const dataIdr = await resIdr.json();
          if (active && Number(dataIdr?.rate) > 0) {
            latestUsdIdr = dataIdr.rate;
            setUsdIdr(dataIdr.rate);
            safeSetStorage(`pf_usd_idr_rate_${STORAGE_VERSION}`, dataIdr.rate.toString());
          }
        }
      } catch {}

      if (!active || (assets.length === 0 && watchedAssets.length === 0)) return;

      const stockSymbols = [...new Set(assets.filter((a) => a.type === "stock").map((a) => a.symbol).filter(Boolean))];
      const cryptoAssets = assets.filter((a) => a.type === "crypto");
      const portfolioCryptoIds = [
        ...new Set(cryptoAssets.map((a) => a.coingeckoId || a.id).filter(Boolean)),
      ];

      const newPrices = {};
      const newFlashes = {};
      const newHistory = { ...priceHistory };
      const newWatchedData = { ...watchedAssetData };

      const watchedStocks = watchedAssets.filter((a) => a.type === "stock");
      const allStockSymbols = [...new Set([...stockSymbols, ...watchedStocks.map((s) => s.id || s.symbol)])];

      const watchedCryptos = watchedAssets.filter((a) => a.type === "crypto");
      const allCryptoIds = [...new Set([...portfolioCryptoIds, ...watchedCryptos.map((c) => c.id)])];
      const cryptoSymbolHints = allCryptoIds.map((id) => {
        const found = cryptoAssets.find((a) => (a.coingeckoId || a.id) === id) || watchedCryptos.find((w) => w.id === id);
        return found?.symbol || "";
      });

      const stockTask =
        allStockSymbols.length > 0
          ? fetch(`/api/yahoo/spark?symbols=${encodeURIComponent(allStockSymbols.join(","))}`, {
              signal: controller.signal,
            })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          : Promise.resolve(null);

      const cryptoTask =
        allCryptoIds.length > 0
          ? fetch(
              `/api/coingecko/markets?ids=${encodeURIComponent(allCryptoIds.join(","))}&symbols=${encodeURIComponent(
                cryptoSymbolHints.join(",")
              )}`,
              { signal: controller.signal }
            )
              .then((r) => (r.ok ? r.json() : []))
              .catch(() => [])
          : Promise.resolve([]);

      const [stockData, cryptoData] = await Promise.all([stockTask, cryptoTask]);

      const spark = stockData?.spark?.result || [];
      spark.forEach((item) => {
        const sym = item.symbol;
        const meta = item.response?.[0]?.meta;
        if (meta && meta.regularMarketPrice) {
          const priceInUSD = sym.endsWith(".JK") ? meta.regularMarketPrice / latestUsdIdr : meta.regularMarketPrice;
          const prevCloseUSD = sym.endsWith(".JK")
            ? (meta.previousClose || meta.regularMarketPrice) / latestUsdIdr
            : meta.previousClose || meta.regularMarketPrice;
          const changeUSD = priceInUSD - prevCloseUSD;
          const pctChange = prevCloseUSD ? (changeUSD / prevCloseUSD) * 100 : 0;

          const assetObj = assets.find((a) => a.symbol === sym || a.id === sym);
          if (assetObj) {
            newPrices[assetObj.symbol] = { price: priceInUSD, change: changeUSD, pctChange };
          }

          const watchedStock = watchedStocks.find((s) => s.id === sym || s.symbol === sym);
          if (watchedStock) {
            newWatchedData[watchedStock.id] = {
              id: watchedStock.id,
              price_usd: priceInUSD,
              change_24h: pctChange,
              name: watchedStock.name,
              symbol: watchedStock.symbol,
              type: "stock",
              image: watchedStock.image,
            };
          }
        }
      });

      if (Array.isArray(cryptoData)) {
        cryptoData.forEach((item) => {
          if (watchedCryptos.some((w) => w.id === item.id)) {
            newWatchedData[item.id] = {
              id: item.id,
              price_usd: item.current_price,
              type: "crypto",
              change_24h: item.price_change_percentage_24h,
              name: item.name,
              symbol: item.symbol.toUpperCase(),
              image: item.image || watchedCryptos.find((w) => w.id === item.id)?.image,
            };
          }
          const matchingAssets = cryptoAssets.filter((a) => (a.coingeckoId || a.id) === item.id);
          matchingAssets.forEach((asset) => {
            newPrices[asset.symbol] = {
              price: item.current_price ?? 0,
              change: item.price_change_24h ?? 0,
              pctChange: item.price_change_percentage_24h ?? 0,
            };
          });
        });
      }

      if (!active) return;
      setWatchedAssetData(newWatchedData);
      setHasPolledWatchlist(true);

      if (Object.keys(newPrices).length > 0) {
        setAssets((prev) =>
          prev.map((a) => {
            if (newPrices[a.symbol]) {
              const newPriceData = newPrices[a.symbol];
              const prevAsset = prevAssetsRef.current?.[a.id];
              if (prevAsset && newPriceData.price !== prevAsset.lastPriceUSD) {
                newFlashes[a.id] = newPriceData.price > prevAsset.lastPriceUSD ? "up" : "down";
              }
              const history = (newHistory[a.id] || []).slice(-29);
              history.push(newPriceData.price);
              newHistory[a.id] = history;
              return {
                ...a,
                lastPriceUSD: newPriceData.price,
                change24hUSD: newPriceData.change,
                change24hPct: newPriceData.pctChange,
              };
            }
            return a;
          })
        );

        setPriceHistory(newHistory);
        if (Object.keys(newFlashes).length > 0) {
          setPriceFlashes(newFlashes);
          Object.keys(newFlashes).forEach((assetId) => {
            setTimeout(() => {
              setPriceFlashes((prev) => {
                const next = { ...prev };
                delete next[assetId];
                return next;
              });
            }, 700);
          });
        }
      }
    };

    pollPrices();
    const id = setInterval(pollPrices, 20000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(id);
    };
  }, [isHydrated, assets.length, usdIdr, watchedAssets]);

  // Instant zero-latency catalog + fast multi-provider live asset search
  useEffect(() => {
    if (searchMode === "nonliquid") {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const q = query.trim();
    const instantResults = searchLocalCatalog(q, searchMode, 12);
    setSuggestions(instantResults);

    if (!q || q.length < 1) {
      setIsSearching(false);
      return;
    }

    if (selectedSuggestion && q === selectedSuggestion.display) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    const controller = new AbortController();

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetchWithTimeout(
          `/api/assets/search?q=${encodeURIComponent(q)}&mode=${encodeURIComponent(searchMode)}`,
          { signal: controller.signal },
          4000
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.results) && data.results.length > 0) {
            setSuggestions(data.results);
          }
        }
      } catch (e) {
        if (e?.name !== "AbortError") {
          console.warn("Search fallback to local catalog:", e);
        }
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => {
      clearTimeout(searchTimeoutRef.current);
      controller.abort();
    };
  }, [query, searchMode, selectedSuggestion]);

  const addTransaction = (tx) => setTransactions((prev) => [...prev, tx]);

  const handleBuy = (assetStub, qty, priceUSD, overrideDate) => {
    const numQty = toNum(qty);
    const numPrice = toNum(priceUSD);
    if (numQty <= 0 || numPrice < 0) {
      showNotice("Quantity must be greater than zero and price cannot be negative.");
      return false;
    }
    const costUSD = numQty * numPrice;
    if (costUSD * usdIdr > financialSummaries.tradingBalance) {
      setAddAssetModalOpen(false);
      setAssetDetailModalOpen(false);
      setBalanceModalMode("Add");
      setBalanceModalOpen(true);
      showNotice("Insufficient cash balance. Please add balance first.", "info");
      return false;
    }

    const assetId = assetStub.id || `${assetStub.type}:${assetStub.symbol}`;
    const txDate = overrideDate || assetStub.purchaseDate || Date.now();
    const costIDR = costUSD * usdIdr;

    addTransaction({
      id: `tx:${Date.now()}`,
      type: "buy",
      qty: numQty,
      pricePerUnit: numPrice,
      cost: costUSD,
      costIDR,
      date: txDate,
      symbol: assetStub.symbol,
      name: assetStub.name || assetStub.symbol,
      assetId,
      assetStub,
    });
    if (isAssetDetailModalOpen) setAssetDetailModalOpen(false);
    return true;
  };

  const handleSell = (asset, qty, priceUSD) => {
    const numQty = toNum(qty);
    const numPrice = toNum(priceUSD);
    if (!asset || numQty <= 0 || numPrice < 0) {
      showNotice("Quantity must be greater than zero and price cannot be negative.");
      return false;
    }
    if (numQty > asset.shares) {
      showNotice("Cannot sell more than you own.");
      return false;
    }

    const proceedsUSD = numQty * numPrice;
    const costOfSold = numQty * asset.avgPrice;
    const realized = proceedsUSD - costOfSold;
    const proceedsIDR = proceedsUSD * usdIdr;

    addTransaction({
      id: `tx:${Date.now()}`,
      assetId: asset.id,
      type: "sell",
      qty: numQty,
      pricePerUnit: numPrice,
      proceeds: proceedsUSD,
      proceedsIDR,
      costOfSold,
      realized,
      date: Date.now(),
      symbol: asset.symbol,
      name: asset.name,
      image: asset.image,
    });
    if (isAssetDetailModalOpen) setAssetDetailModalOpen(false);
    return true;
  };

  const handleDeleteAsset = (asset) => {
    if (!asset) return;
    setConfirmDialog({
      title: `Liquidate ${asset.symbol}`,
      message: `Delete and liquidate ${asset.symbol} at current market price?`,
      confirmLabel: "Liquidate",
      destructive: true,
      onConfirm: () => {
        const marketUSD = asset.shares * asset.lastPriceUSD;
        const realized = marketUSD - asset.investedUSD;
        const proceedsIDR = marketUSD * usdIdr;
        addTransaction({
          id: `tx:${Date.now()}`,
          assetId: asset.id,
          type: "delete",
          qty: asset.shares,
          pricePerUnit: asset.lastPriceUSD,
          proceeds: marketUSD,
          proceedsIDR,
          costOfSold: asset.investedUSD,
          realized,
          date: Date.now(),
          symbol: asset.symbol,
          name: asset.name,
          image: asset.image,
          note: "liquidated",
        });
        setAssetDetailModalOpen(false);
        setConfirmDialog(null);
      },
    });
  };

  const handleDeleteTransaction = (txId) => {
    setConfirmDialog({
      title: "Delete Transaction",
      message: "Delete this transaction permanently?",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => {
        setTransactions((prev) => prev.filter((tx) => tx.id !== txId));
        setConfirmDialog(null);
      },
    });
  };

  const addAssetWithInitial = (qty, price) => {
    const numQty = toNum(qty);
    const numPrice = toNum(price);
    let p = selectedSuggestion;
    if (!p) {
      const t = query.split("(")[0].trim();
      if (!t) {
        showNotice("Please select or enter an asset code.");
        return;
      }
      const fallbackType = searchMode === "crypto" ? "crypto" : "stock";
      p = { symbol: t.toUpperCase(), display: t.toUpperCase(), type: fallbackType, image: null, id: t.toUpperCase() };
    }
    if (numQty <= 0 || numPrice < 0) {
      showNotice("Quantity must be greater than zero.");
      return;
    }
    const priceUSD = displaySymbol === "Rp" ? numPrice / usdIdr : numPrice;
    const newStub = {
      id: p.id,
      type: p.type,
      symbol: p.symbol,
      name: p.display,
      image: p.image,
      yahooSymbol: p.yahooSymbol,
      coingeckoId: p.type === "crypto" ? p.coingeckoId || p.id : undefined,
    };
    if (handleBuy(newStub, numQty, priceUSD)) {
      setAddAssetModalOpen(false);
      setQuery("");
      setSelectedSuggestion(null);
      setSuggestions([]);
    }
  };

  const addNonLiquidAsset = () => {
    const name = nlName.trim();
    const qty = toNum(nlQty);
    const priceIn = toNum(nlPrice);
    if (!name || qty <= 0) {
      showNotice("Category and quantity must be filled.");
      return;
    }
    if (priceIn < 0) {
      showNotice("Purchase price cannot be negative.");
      return;
    }

    const priceUSD = nlPriceCcy === "IDR" ? priceIn / usdIdr : priceIn;
    const couponNominal = toNum(nlCoupon);
    const couponUSD = nlPriceCcy === "IDR" ? couponNominal / usdIdr : couponNominal;
    const truePurchaseDate = nlPurchaseDate ? new Date(nlPurchaseDate).getTime() : Date.now();

    const newAssetStub = {
      id: `nonliquid:${name.replace(/\s/g, "_")}`,
      type: "nonliquid",
      symbol: name.slice(0, 8).toUpperCase(),
      name,
      purchaseDate: truePurchaseDate,
      nonLiquidYoy: toNum(nlYoy),
      coupon: couponUSD,
      incomeFrequency: nlIncomeFreq,
      description: nlDesc,
    };

    if (handleBuy(newAssetStub, qty, priceUSD, truePurchaseDate)) {
      setAddAssetModalOpen(false);
      setNlName("");
      setNlQty("");
      setNlPrice("");
      setNlPurchaseDate("");
      setNlCoupon("");
      setNlYoy("");
      setNlDesc("");
      setNlIncomeFreq("None");
    }
  };

  const handleAddBalance = (amount) => {
    const num = toNum(amount);
    if (num <= 0) {
      showNotice("Please enter a positive deposit amount.");
      return;
    }
    const amountIDR = displaySymbol === "$" ? num * usdIdr : num;
    addTransaction({ id: `tx:${Date.now()}`, type: "deposit", amount: amountIDR, date: Date.now() });
    setBalanceModalOpen(false);
  };

  const handleWithdraw = (amount) => {
    const num = toNum(amount);
    if (num <= 0) {
      showNotice("Please enter a positive withdrawal amount.");
      return;
    }
    const amountIDR = displaySymbol === "$" ? num * usdIdr : num;
    if (amountIDR > financialSummaries.tradingBalance) {
      showNotice("Withdrawal amount exceeds balance.");
      return;
    }
    addTransaction({ id: `tx:${Date.now()}`, type: "withdraw", amount: amountIDR, date: Date.now() });
    setBalanceModalOpen(false);
  };

  const handleExport = () => {
    if (transactions.length === 0) {
      showNotice("No transactions to export.", "info");
      return;
    }
    const csvContent = serializeTransactionsCsv(transactions);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `portfolio_transactions_${new Date().toISOString().split("T")[0]}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setManagePortfolioOpen(false);
  };

  const handleImportClick = () => {
    importInputRef.current?.click();
  };

  const handleFileImport = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const processImport = () => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const newTransactions = parseTransactionsCsv(e.target?.result);
          setTransactions(newTransactions);
          showNotice(`Successfully imported ${newTransactions.length} transactions.`, "success");
        } catch (error) {
          showNotice(`Failed to import file: ${error.message}`);
        } finally {
          event.target.value = null;
        }
      };
      reader.readAsText(file);
      setManagePortfolioOpen(false);
    };

    setConfirmDialog({
      title: "Import Portfolio Data",
      message: "Importing new data will replace your current transaction history. Continue?",
      confirmLabel: "Import",
      destructive: false,
      onConfirm: () => {
        setConfirmDialog(null);
        processImport();
      },
    });
  };

  const handleSetWatchedAsset = (assetData) => {
    setWatchedAssets((prev) => {
      if (prev.some((a) => a.id === assetData.id)) return prev.filter((a) => a.id !== assetData.id);
      if (prev.length >= 2) {
        const newWatched = [...prev];
        newWatched.shift();
        newWatched.push(assetData);
        return newWatched;
      }
      return [...prev, assetData];
    });
  };

  const handleProfilePicChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_SIZE = 400;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          setProfilePic(dataUrl);
          safeSetStorage(`pf_profile_pic_${STORAGE_VERSION}`, dataUrl);
        };
        img.src = event.target?.result;
      };
      reader.readAsDataURL(file);
    }
    e.target.value = null;
  };

  const { tradingBalance, realizedUSD, totalDeposits, totalWithdrawals } = financialSummaries;

  const derivedData = useMemo(
    () => computeDerivedPortfolioData({ assets, financialSummaries, transactions, usdIdr }),
    [assets, financialSummaries, transactions, usdIdr]
  );

  const sortedAssets = useMemo(() => {
    const assetsToSort = [...derivedData.rows];
    if (assetSortBy === "allocation") return assetsToSort.sort((a, b) => b.marketValueUSD - a.marketValueUSD);
    if (assetSortBy === "purchaseDate") return assetsToSort.sort((a, b) => a.purchaseDate - b.purchaseDate);
    return assetsToSort;
  }, [derivedData.rows, assetSortBy]);

  const equitySeries = useMemo(
    () =>
      buildEquitySeries({
        transactions,
        assets,
        usdIdr,
        totalEquity: derivedData.totalEquity,
        historicalPrices,
        nowTime: hydratedNow,
      }),
    [transactions, assets, usdIdr, derivedData.totalEquity, historicalPrices, hydratedNow]
  );

  const handleWatchedAssetClick = (data) => {
    const assetStub = {
      id: `watched:${data.id}`,
      symbol: data.symbol,
      name: data.name,
      type: data.type || "stock",
      coingeckoId: data.type === "crypto" ? data.id : undefined,
      lastPriceUSD: data.price_usd || 0,
      change24hUSD: (data.price_usd || 0) * ((data.change_24h || 0) / 100),
      change24hPct: data.change_24h || 0,
      shares: 0,
    };
    setSelectedAssetForDetail(assetStub);
    setAssetDetailModalOpen(true);
  };

  const totalEquityFontSizeClass = useMemo(() => {
    const textFormatted = formatCurrency(derivedData.totalEquity, false, displaySymbol, usdIdr);
    const length = textFormatted.length;
    if (length > 20) return "text-sm sm:text-lg md:text-2xl";
    if (length > 16) return "text-base sm:text-xl md:text-2xl";
    if (length > 12) return "text-lg sm:text-2xl md:text-3xl";
    return "text-xl sm:text-2xl md:text-3xl";
  }, [derivedData.totalEquity, displaySymbol, usdIdr]);

  return (
    <div className="bg-black text-gray-300 min-h-screen font-sans main-background">
      {notice && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-[120] max-w-sm px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium shadow-2xl backdrop-blur-md ${
            notice.tone === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : notice.tone === "info"
              ? "bg-zinc-900/95 border-white/15 text-gray-200"
              : "bg-red-950/90 border-red-500/40 text-red-200"
          }`}
        >
          {notice.message}
        </div>
      )}

      <div className="max-w-4xl mx-auto">
        <header className="p-4 pl-14 flex justify-end items-center sticky top-0 bg-black/95 backdrop-blur-md z-10 w-full">
          <h1 className="sr-only">Portfolio Dashboard</h1>
          <div className="flex items-center gap-3 sm:gap-5">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => setAddAssetModalOpen(true)}
              aria-label="Add or search asset"
              className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-colors"
            >
              <SearchIcon />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-400">IDR</span>
              <button
                type="button"
                role="switch"
                aria-checked={displaySymbol === "$"}
                aria-label="Toggle currency between IDR and USD"
                onClick={() => setDisplaySymbol((prev) => (prev === "Rp" ? "$" : "Rp"))}
                className={`relative w-12 h-6 rounded-full p-1 cursor-pointer transition ${
                  displaySymbol === "$" ? "bg-emerald-600" : "bg-zinc-700"
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                    displaySymbol === "$" ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-gray-400">USD</span>
            </div>
            <button
              type="button"
              onClick={() => setManagePortfolioOpen(true)}
              aria-label="Manage portfolio"
              className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-colors"
            >
              <MoreVerticalIcon />
            </button>
            <button
              type="button"
              onClick={() => setProfileMenuOpen(true)}
              aria-label="Open profile photo menu"
              className="flex items-center justify-center outline-none rounded-full"
            >
              {profilePic ? (
                <img
                  src={profilePic}
                  alt="Profile"
                  className="w-[26px] h-[26px] rounded-full object-cover border border-white/20"
                />
              ) : (
                <UserAvatar />
              )}
            </button>
          </div>
        </header>

        <section className="p-4">
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setIsEquityModalOpen(true)}
              className="glass-card p-2.5 sm:p-4 shadow-lg flex flex-col justify-between text-left cursor-pointer hover:border-white/20 transition-all overflow-hidden relative group"
            >
              <div className="min-w-0 z-10 w-full">
                <p className="text-gray-400 text-[10px] sm:text-xs">Total Equity</p>
                <p
                  className={`${totalEquityFontSizeClass} font-bold text-white tracking-tight leading-normal whitespace-nowrap overflow-hidden text-ellipsis w-full mt-0.5 tabular-nums`}
                >
                  {formatCurrency(derivedData.totalEquity, false, displaySymbol, usdIdr)}
                </p>
                <div className="flex items-center justify-between gap-2 mt-0.5 w-full">
                  <p className="text-[10px] sm:text-xs text-gray-400 whitespace-nowrap overflow-hidden text-ellipsis tabular-nums">
                    {displaySymbol === "Rp"
                      ? formatCurrency(derivedData.totalEquity, false, "$", usdIdr)
                      : formatCurrency(derivedData.totalEquity, false, "Rp", usdIdr)}
                  </p>
                  <span className="text-[9px] sm:text-[10px] text-gray-500 whitespace-nowrap tabular-nums shrink-0">
                    USD {Math.round(usdIdr).toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
              <div className="text-[10px] sm:text-xs mt-2 space-y-1 text-gray-400 border-t border-white/10 pt-2 min-w-0 z-10 w-full">
                <div className="flex justify-between w-full">
                  <span className="truncate pr-1">Unrealized P&L</span>
                  <span
                    className={`font-semibold shrink-0 whitespace-nowrap tabular-nums ${
                      derivedData.totals.unrealizedPnlUSD >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {formatCurrencyShort(derivedData.totals.unrealizedPnlUSD, true, displaySymbol, usdIdr)}
                  </span>
                </div>
                <div className="flex justify-between w-full">
                  <span>&nbsp;</span>
                  <span
                    className={`font-semibold text-right block shrink-0 whitespace-nowrap tabular-nums ${
                      derivedData.totals.unrealizedPnlUSD >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {derivedData.totals.unrealizedPnlUSD >= 0 ? "+" : ""}
                    {derivedData.totals.unrealizedPnlPct.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div className="h-20 -mb-4 -mx-4 mt-auto pt-2 opacity-90 group-hover:opacity-100 transition-opacity w-[calc(100%+2rem)]">
                <AreaChart data={equitySeries} simplified={true} displaySymbol={displaySymbol} usdIdr={usdIdr} />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsAllocationModalOpen(true)}
              className="glass-card p-2.5 sm:p-4 shadow-lg flex flex-col justify-center text-left cursor-pointer hover:border-white/20 transition-all min-w-0"
            >
              <div className="grid grid-cols-2 text-center gap-1 w-full">
                <div className="flex flex-col items-center overflow-hidden w-full">
                  <p className="text-gray-400 text-[11px] sm:text-xs mb-1">Cash</p>
                  <p className="font-semibold text-sm sm:text-base whitespace-nowrap w-full overflow-hidden text-ellipsis tabular-nums">
                    {formatCurrencyCompactNoSymbol(tradingBalance, false, displaySymbol, usdIdr)}
                  </p>
                </div>
                <div className="flex flex-col items-center overflow-hidden w-full">
                  <p className="text-gray-400 text-[11px] sm:text-xs mb-1">Invested</p>
                  <p className="font-semibold text-sm sm:text-base whitespace-nowrap w-full overflow-hidden text-ellipsis tabular-nums">
                    {formatCurrencyCompactNoSymbol(derivedData.totals.marketValueUSD, true, displaySymbol, usdIdr)}
                  </p>
                </div>
              </div>
              <div className="relative w-full h-4 bg-black/20 rounded-full my-2 flex text-[10px] font-bold text-white items-center">
                <div
                  className="bg-blue-500 h-full flex items-center justify-center rounded-l-full overflow-hidden tabular-nums"
                  style={{ width: `${derivedData.cashPct}%` }}
                >
                  {derivedData.cashPct > 15 && `${derivedData.cashPct.toFixed(0)}%`}
                </div>
                <div
                  className="bg-emerald-500 h-full flex items-center justify-center rounded-r-full overflow-hidden tabular-nums"
                  style={{ width: `${derivedData.investedPct}%` }}
                >
                  {derivedData.investedPct > 15 && `${derivedData.investedPct.toFixed(0)}%`}
                </div>
              </div>
              <div className="text-[10px] sm:text-xs mt-2 space-y-1 text-gray-400 border-t border-white/10 pt-2 min-w-0 w-full">
                <div className="flex justify-between w-full gap-1">
                  <span className="truncate shrink-0">Net Deposit</span>
                  <span className="font-medium text-gray-300 whitespace-nowrap text-right tabular-nums">
                    {formatCurrency(derivedData.netDeposit, false, displaySymbol, usdIdr)}
                  </span>
                </div>
                <div className="flex justify-between w-full gap-1">
                  <span className="truncate shrink-0">Total G/L</span>
                  <span
                    className={`font-semibold whitespace-nowrap text-right tabular-nums ${
                      derivedData.totalPnlUSD >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {derivedData.totalPnlUSD >= 0 ? "+" : ""}
                    {formatCurrency(derivedData.totalPnlUSD, true, displaySymbol, usdIdr)}
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsHistoryModalOpen(true)}
              className="glass-card p-3 sm:p-4 shadow-lg text-left cursor-pointer hover:border-white/20 transition-all min-w-0"
            >
              <p className="text-gray-400 text-[10px] sm:text-xs mb-2">Summary</p>
              <div className="text-[11px] sm:text-xs space-y-2 min-w-0">
                <div className="flex justify-between items-center gap-1 w-full">
                  <span className="text-gray-400 shrink-0">Deposit</span>
                  <span className="font-medium whitespace-nowrap text-right tabular-nums">
                    {formatCurrencyShort(totalDeposits, false, displaySymbol, usdIdr)}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-1 w-full">
                  <span className="text-gray-400 shrink-0">Withdraw</span>
                  <span className="font-medium whitespace-nowrap text-right tabular-nums">
                    {formatCurrencyShort(totalWithdrawals, false, displaySymbol, usdIdr)}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-1 w-full border-t border-white/10 pt-2 mt-2">
                  <span className="text-gray-400 shrink-0">Realized P&L</span>
                  <span
                    className={`font-semibold whitespace-nowrap text-right tabular-nums ${
                      realizedUSD >= 0 ? "text-[#20c997]" : "text-red-400"
                    }`}
                  >
                    {realizedUSD >= 0 ? "+" : ""}
                    {formatCurrencyShort(realizedUSD, true, displaySymbol, usdIdr)}
                  </span>
                </div>
              </div>
            </button>

            <div className="flex flex-col gap-2 min-w-0">
              {watchedAssets.map((w) => {
                const data = watchedAssetData[w.id] || { price_usd: 0, change_24h: 0 };
                const change = data.change_24h || 0;
                const currentPrice = data.price_usd || 0;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleWatchedAssetClick({ ...w, ...data })}
                    className="flex-1 glass-card p-2 flex items-center justify-between text-left cursor-pointer hover:border-white/20 transition-all overflow-hidden min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <img
                        src={w.image}
                        alt={w.name}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded-full bg-zinc-800 object-cover shrink-0 border border-white/5"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = `https://ui-avatars.com/api/?name=${w.symbol}&background=random&color=fff&rounded=true&bold=true`;
                        }}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] sm:text-xs font-semibold text-white truncate max-w-[70px] sm:max-w-[100px]">
                          {w.symbol}
                        </p>
                        <p className="text-[9px] text-gray-400 truncate max-w-[70px] sm:max-w-[100px]">
                          {w.name.replace(/\(.*?\)/, "").trim()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {currentPrice > 0 ? (
                        <>
                          <p className="text-[11px] sm:text-xs font-semibold text-white tabular-nums whitespace-nowrap">
                            {formatCurrencyShort(currentPrice, true, displaySymbol, usdIdr)}
                          </p>
                          <p
                            className={`text-[9px] sm:text-xs font-semibold tabular-nums whitespace-nowrap ${
                              change >= 0 ? "text-emerald-400" : "text-red-400"
                            }`}
                          >
                            {change > 0 ? "+" : ""}
                            {change.toFixed(2)}%
                          </p>
                        </>
                      ) : hasPolledWatchlist ? (
                        <span className="text-[11px] sm:text-xs text-gray-500 tabular-nums">--</span>
                      ) : (
                        <div className="w-10 h-3 bg-zinc-700/50 rounded animate-pulse" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 px-2 flex justify-between items-center">
            <button
              type="button"
              onClick={() => setIsAssetOptionsOpen(true)}
              aria-label="Filter and view options"
              className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5"
              title="Filter and View Options"
            >
              <PencilIcon width="16" height="16" />
            </button>
            <button
              type="button"
              onClick={() => setIsPerformanceModalOpen(true)}
              className="text-sm text-white hover:text-emerald-400 transition-colors inline-flex items-center gap-2"
            >
              View Trade Performance <ArrowRightIconSimple />
            </button>
          </div>
        </section>

        <div className="p-2 space-y-2 pb-10">
          {assetDisplayAs === "card" ? (
            sortedAssets.map((r) => {
              const pnlColor = r.pnlUSD >= 0 ? "text-emerald-400" : "text-red-400";
              const changeColor = r.change24hPct >= 0 ? "text-emerald-400" : "text-red-400";
              const flashClass =
                priceFlashes[r.id] === "up" ? "flash-up" : priceFlashes[r.id] === "down" ? "flash-down" : "";

              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedAssetForDetail(r);
                    setAssetDetailModalOpen(true);
                  }}
                  className="w-full text-left glass-card p-2.5 sm:p-3 cursor-pointer hover:border-white/20 transition-all min-w-0 block"
                >
                  <div className="flex justify-between items-center mb-2 min-w-0">
                    <div className="min-w-0 flex-1 pr-2 flex items-center gap-2 sm:gap-3">
                      {r.type !== "nonliquid" && (
                        <img
                          src={r.image}
                          alt={r.symbol}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-zinc-800 object-cover shrink-0 border border-white/5"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = `https://ui-avatars.com/api/?name=${r.symbol}&background=random&color=fff&rounded=true&bold=true`;
                          }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-bold text-white truncate">{r.symbol}</h3>
                        <p className="text-[9px] sm:text-xs text-gray-400 truncate w-full">{r.name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <div className="w-16 h-8 sm:w-20 sm:h-10">
                        {r.type === "nonliquid" ? (
                          <div className="w-full h-full flex items-center justify-end">
                            <span className="text-[10px] text-gray-500 italic">Alternative</span>
                          </div>
                        ) : (
                          <Sparkline
                            data={priceHistory[r.id] || []}
                            color={r.change24hPct >= 0 ? "#10B981" : "#EF4444"}
                          />
                        )}
                      </div>
                      <div className={`text-right p-1 rounded-md ${flashClass} shrink-0 min-w-[70px]`}>
                        <p className="text-xs sm:text-sm font-semibold text-white tabular-nums whitespace-nowrap">
                          {formatCurrency(r.lastPriceUSD, true, displaySymbol, usdIdr)}
                        </p>
                        <p className={`text-[9px] sm:text-[10px] font-semibold tabular-nums whitespace-nowrap ${changeColor}`}>
                          {r.type === "nonliquid" ? "" : r.change24hUSD >= 0 ? "+" : ""}
                          {r.type === "nonliquid" ? "-" : formatCurrencyShort(r.change24hUSD, true, displaySymbol, usdIdr)}{" "}
                          {r.type === "nonliquid" ? "" : `(${r.change24hPct?.toFixed(2) ?? "0.00"}%)`}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:gap-3 text-[10px] sm:text-xs pt-2 border-t border-white/10 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Qty</span>
                        <span className="font-medium text-gray-200 whitespace-nowrap tabular-nums">{formatQty(r.shares)}</span>
                      </div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Invested</span>
                        <span className="font-medium text-gray-200 whitespace-nowrap tabular-nums">
                          {formatCurrencyShort(r.investedUSD, true, displaySymbol, usdIdr)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Avg Price</span>
                        <span className="font-medium text-gray-200 whitespace-nowrap tabular-nums">
                          {formatCurrencyShort(r.avgPrice, true, displaySymbol, usdIdr)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1 text-right min-w-0">
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Gain P&L</span>
                        <span className={`font-semibold whitespace-nowrap tabular-nums ${pnlColor}`}>
                          {r.pnlUSD >= 0 ? "+" : ""}
                          {formatCurrencyShort(r.pnlUSD, true, displaySymbol, usdIdr)} ({r.pnlPct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Market</span>
                        <span className="font-semibold text-gray-200 whitespace-nowrap tabular-nums">
                          {formatCurrencyShort(r.marketValueUSD, true, displaySymbol, usdIdr)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-gray-400 truncate pr-1">Current</span>
                        <span className="font-semibold text-gray-200 whitespace-nowrap tabular-nums">
                          {formatCurrencyShort(r.lastPriceUSD, true, displaySymbol, usdIdr)}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <AssetTableView
              rows={sortedAssets}
              displaySymbol={displaySymbol}
              usdIdr={usdIdr}
              onRowClick={(r) => {
                setSelectedAssetForDetail(r);
                setAssetDetailModalOpen(true);
              }}
            />
          )}

          {sortedAssets.length === 0 && <p className="text-center py-8 text-gray-500">No assets in portfolio.</p>}
          <div className="p-4 text-center">
            <button
              type="button"
              onClick={() => setAddAssetModalOpen(true)}
              className="text-emerald-400 hover:text-emerald-300 font-semibold text-sm"
            >
              + Add new asset
            </button>
          </div>
        </div>

        <input type="file" accept="image/*" capture="user" ref={cameraInputRef} onChange={handleProfilePicChange} className="hidden" />
        <input type="file" accept="image/*" ref={galleryInputRef} onChange={handleProfilePicChange} className="hidden" />
        <input type="file" ref={importInputRef} onChange={handleFileImport} className="hidden" accept=".csv,.tsv,.txt" />

        <BottomSheet isOpen={isProfileMenuOpen} onClose={() => setProfileMenuOpen(false)}>
          <div className="p-4 text-white text-sm">
            <h3 className="text-base font-semibold mb-4 px-2">Profile Photo Menu</h3>
            <div className="space-y-1">
              {profilePic && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setIsViewPhotoOpen(true);
                  }}
                  className="w-full text-left p-3 rounded hover:bg-zinc-700/50 text-emerald-400 font-medium"
                >
                  View Full Photo
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  cameraInputRef.current?.click();
                }}
                className="w-full text-left p-3 rounded hover:bg-zinc-700/50 text-gray-300"
              >
                {profilePic ? "Change from Camera" : "Take from Camera"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  galleryInputRef.current?.click();
                }}
                className="w-full text-left p-3 rounded hover:bg-zinc-700/50 text-gray-300"
              >
                {profilePic ? "Change from Gallery/File" : "Choose from Gallery/File"}
              </button>
              {profilePic && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setConfirmDialog({
                      title: "Delete Profile Photo",
                      message: "Remove your current profile photo?",
                      confirmLabel: "Delete",
                      destructive: true,
                      onConfirm: () => {
                        setProfilePic(null);
                        safeRemoveStorage(`pf_profile_pic_${STORAGE_VERSION}`);
                        setConfirmDialog(null);
                      },
                    });
                  }}
                  className="w-full text-left p-3 rounded hover:bg-red-700/20 text-red-400 mt-2 border-t border-zinc-700/50"
                >
                  Delete Profile Photo
                </button>
              )}
            </div>
          </div>
        </BottomSheet>

        <Modal isOpen={isViewPhotoOpen} onClose={() => setIsViewPhotoOpen(false)} title="Profile Photo" size="lg">
          <div className="flex items-center justify-center p-2">
            {profilePic && <img src={profilePic} alt="Profile Full" className="max-w-full max-h-[70vh] rounded-lg object-contain" />}
          </div>
        </Modal>

        <AssetDetailModal
          isOpen={isAssetDetailModalOpen}
          onClose={() => setAssetDetailModalOpen(false)}
          asset={selectedAssetForDetail}
          onBuy={handleBuy}
          onSell={handleSell}
          onDelete={handleDeleteAsset}
          usdIdr={usdIdr}
          displaySymbol={displaySymbol}
        />

        <Modal title="Add New Asset" isOpen={isAddAssetModalOpen} onClose={() => setAddAssetModalOpen(false)} size="lg">
          <AddAssetForm
            {...{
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
            }}
          />
        </Modal>

        <Modal
          title={`${balanceModalMode} Balance`}
          isOpen={isBalanceModalOpen}
          onClose={() => setBalanceModalOpen(false)}
          size="lg"
        >
          <BalanceManager
            onConfirm={balanceModalMode === "Add" ? handleAddBalance : handleWithdraw}
            displaySymbol={displaySymbol}
          />
        </Modal>

        <Modal title="Portfolio Growth" isOpen={isEquityModalOpen} onClose={() => setIsEquityModalOpen(false)} size="3xl">
          <EquityGrowthView
            equitySeries={equitySeries}
            displaySymbol={displaySymbol}
            usdIdr={usdIdr}
            totalEquity={derivedData.totalEquity}
          />
        </Modal>

        <Modal title="Portfolio Allocation" isOpen={isAllocationModalOpen} onClose={() => setIsAllocationModalOpen(false)}>
          <PortfolioAllocation
            data={derivedData.rows}
            tradingBalance={financialSummaries.tradingBalance}
            displaySymbol={displaySymbol}
            usdIdr={usdIdr}
          />
        </Modal>

        <Modal title="Transaction History" isOpen={isHistoryModalOpen} onClose={() => setIsHistoryModalOpen(false)}>
          <HistoryView
            transactions={transactions}
            usdIdr={usdIdr}
            displaySymbol={displaySymbol}
            onDeleteTransaction={handleDeleteTransaction}
          />
        </Modal>

        <Modal title="Trade Performance" isOpen={isPerformanceModalOpen} onClose={() => setIsPerformanceModalOpen(false)} size="3xl">
          <div className="max-h-[80vh] overflow-y-auto">
            <TradeStatsView
              stats={derivedData.tradeStats}
              transactions={transactions}
              displaySymbol={displaySymbol}
              usdIdr={usdIdr}
              assets={assets}
            />
          </div>
        </Modal>

        <Modal title="Asset Options" isOpen={isAssetOptionsOpen} onClose={() => setIsAssetOptionsOpen(false)} size="lg">
          <AssetOptionsPanel
            sortBy={assetSortBy}
            setSortBy={setAssetSortBy}
            displayAs={assetDisplayAs}
            setDisplayAs={setAssetDisplayAs}
            onClose={() => setIsAssetOptionsOpen(false)}
          />
        </Modal>

        <BottomSheet isOpen={isManagePortfolioOpen} onClose={() => setManagePortfolioOpen(false)}>
          <ManagePortfolioSheet
            onAddBalance={() => {
              setManagePortfolioOpen(false);
              setBalanceModalMode("Add");
              setBalanceModalOpen(true);
            }}
            onWithdraw={() => {
              setManagePortfolioOpen(false);
              setBalanceModalMode("Withdraw");
              setBalanceModalOpen(true);
            }}
            onGoogleSheets={() => {
              setManagePortfolioOpen(false);
              setIsSheetsModalOpen(true);
            }}
            onClearAll={() => {
              setManagePortfolioOpen(false);
              setConfirmDialog({
                title: "Erase All Data",
                message: "Erase all portfolio data? This action cannot be undone.",
                confirmLabel: "Erase All",
                destructive: true,
                onConfirm: () => {
                  setTransactions([]);
                  setConfirmDialog(null);
                },
              });
            }}
            onExport={handleExport}
            onImport={handleImportClick}
          />
        </BottomSheet>

        <Modal title="Google Sheets Sync" isOpen={isSheetsModalOpen} onClose={() => setIsSheetsModalOpen(false)} size="lg">
          <SheetsSyncModal
            transactions={transactions}
            derivedData={derivedData}
            usdIdr={usdIdr}
            displaySymbol={displaySymbol}
            onImportTransactions={(parsed) => {
              setTransactions(parsed);
              setIsSheetsModalOpen(false);
            }}
            onNotify={showNotice}
          />
        </Modal>

        <ConfirmModal
          isOpen={!!confirmDialog}
          title={confirmDialog?.title}
          message={confirmDialog?.message}
          confirmLabel={confirmDialog?.confirmLabel}
          destructive={confirmDialog?.destructive}
          onConfirm={() => confirmDialog?.onConfirm?.()}
          onCancel={() => setConfirmDialog(null)}
        />
      </div>
    </div>
  );
}
