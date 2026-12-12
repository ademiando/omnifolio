"use client";

import { useMemo, useState } from "react";
import { BuildingIcon, CryptoIcon, MoreVerticalIcon, TrendingUpIcon, WalletIcon } from "@/components/ui/Icons";
import { formatCurrency, formatCurrencyCompact } from "@/lib/formatters";

export function PortfolioAllocation({ data: fullAssetData, tradingBalance, displaySymbol, usdIdr }) {
  const [activeTab, setActiveTab] = useState("Asset");
  const [hoveredSegment, setHoveredSegment] = useState(null);

  const { equityData, sectorData } = useMemo(() => {
    const tradingBalanceUSD = tradingBalance / (usdIdr || 16200);
    const greens = ["#6ee7b7", "#34d399", "#10b981", "#059669", "#047857", "#064e3b"];
    const blues = ["#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8", "#1e40af"];

    const secDataMap = {
      Cash: { value: tradingBalanceUSD || 0, color: "#1e40af", icon: <WalletIcon className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" /> },
      Equity: { value: 0, color: "#059669", icon: <TrendingUpIcon className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" /> },
      Crypto: { value: 0, color: "#3b82f6", icon: <CryptoIcon className="w-4 h-4 sm:w-5 sm:h-5 text-blue-300" /> },
      "Alternative Assets": {
        value: 0,
        color: "#10b981",
        icon: <BuildingIcon className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300" />,
      },
    };

    (fullAssetData || []).forEach((asset) => {
      if (asset.type === "stock") secDataMap.Equity.value += asset.marketValueUSD || 0;
      else if (asset.type === "crypto") secDataMap.Crypto.value += asset.marketValueUSD || 0;
      else if (asset.type === "nonliquid") secDataMap["Alternative Assets"].value += asset.marketValueUSD || 0;
    });

    const finalSectorData = Object.entries(secDataMap)
      .map(([name, data]) => ({ name, ...data }))
      .filter((d) => (d.value || 0) > 0.01);

    const allAssets = [
      ...(fullAssetData || []).map((d) => ({
        name: d.symbol,
        value: d.marketValueUSD || 0,
        image: d.image,
        type: d.type,
      })),
      { name: "Cash", value: tradingBalanceUSD || 0, image: null, type: "cash" },
    ]
      .filter((a) => (a.value || 0) > 0.01)
      .sort((a, b) => b.value - a.value);

    let finalEquityData;
    if (allAssets.length > 12) {
      const top11 = allAssets.slice(0, 11);
      const others = allAssets.slice(11);
      const othersValue = others.reduce((sum, item) => sum + (item.value || 0), 0);
      finalEquityData = [...top11, { name: "Others", value: othersValue, type: "other" }];
    } else {
      finalEquityData = allAssets;
    }

    const assetOnlyCount = finalEquityData.filter((a) => a.type !== "cash" && a.type !== "other").length;
    const half = Math.ceil(assetOnlyCount / 2);
    let assetIndex = 0;

    finalEquityData = finalEquityData.map((d) => {
      let icon;
      let color;
      if (d.type === "cash") {
        icon = <WalletIcon className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />;
        color = "#1e3a8a";
      } else if (d.type === "other") {
        icon = <MoreVerticalIcon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />;
        color = "#6b7280";
      } else {
        icon = (
          <img
            src={d.image || `https://ui-avatars.com/api/?name=${d.name}&background=random&color=fff&rounded=true`}
            alt={d.name}
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover border border-white/5"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = `https://ui-avatars.com/api/?name=${d.name}&background=random&color=fff&rounded=true&bold=true`;
            }}
          />
        );
        if (assetIndex < half) color = greens[Math.min(assetIndex, greens.length - 1)];
        else color = blues[Math.min(assetIndex - half, blues.length - 1)];
        assetIndex++;
      }
      return { ...d, icon, color };
    });

    return { equityData: finalEquityData, sectorData: finalSectorData };
  }, [fullAssetData, tradingBalance, usdIdr]);

  const data = activeTab === "Asset" ? equityData : sectorData;
  const totalValueUSD = useMemo(() => data.reduce((s, d) => s + (d.value || 0), 0), [data]);

  if (!totalValueUSD || totalValueUSD <= 0 || Number.isNaN(totalValueUSD)) {
    return <div className="mt-8 text-center text-gray-500">No assets to show in allocation.</div>;
  }

  const totalValueDisplay = totalValueUSD * (displaySymbol === "Rp" ? usdIdr : 1);
  const size = 200;
  const strokeWidth = 20;
  const innerRadius = Math.max(size / 2 - strokeWidth, 1);
  let accumulatedAngle = 0;

  return (
    <div className="p-1 max-h-[70vh] overflow-y-auto">
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("Asset")}
          className={`px-4 py-1.5 text-sm rounded-full whitespace-nowrap ${
            activeTab === "Asset" ? "bg-emerald-600 text-white" : "bg-zinc-800 text-gray-400"
          }`}
        >
          By Asset
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("Sector")}
          className={`px-4 py-1.5 text-sm rounded-full whitespace-nowrap ${
            activeTab === "Sector" ? "bg-emerald-600 text-white" : "bg-zinc-800 text-gray-400"
          }`}
        >
          By Sector
        </button>
      </div>
      <div className="relative flex justify-center items-center" style={{ width: size, height: size, margin: "0 auto 2rem auto" }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
          {data.map((d) => {
            const angle = totalValueUSD > 0 ? (d.value / totalValueUSD) * 360 : 0;
            if (Number.isNaN(angle)) return null;
            const segment = (
              <circle
                key={d.name}
                cx={size / 2}
                cy={size / 2}
                r={innerRadius}
                fill="transparent"
                stroke={d.color}
                strokeWidth={strokeWidth + (hoveredSegment === d.name ? 4 : 0)}
                strokeDasharray={`${(Math.max(0, angle - 2) * Math.PI * innerRadius) / 180} ${(360 * Math.PI * innerRadius) / 180}`}
                strokeDashoffset={(-accumulatedAngle * Math.PI * innerRadius) / 180}
                className="transition-all duration-300"
                onMouseOver={() => setHoveredSegment(d.name)}
                onMouseOut={() => setHoveredSegment(null)}
              />
            );
            accumulatedAngle += angle;
            return segment;
          })}
        </svg>
        <div className="absolute flex flex-col items-center justify-center pointer-events-none">
          <div className="text-lg sm:text-xl font-bold text-white max-w-[120px] text-center truncate tabular-nums">
            {formatCurrencyCompact(totalValueDisplay, false, displaySymbol, 1)}
          </div>
          <div className="text-xs sm:text-sm text-gray-400">
            {data.length} {activeTab === "Asset" ? "Items" : "Sectors"}
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {data.map((d) => {
          const percentage = totalValueUSD > 0 ? (d.value / totalValueUSD) * 100 : 0;
          const valueDisplay = d.value * (displaySymbol === "Rp" ? usdIdr : 1);
          return (
            <div
              key={d.name}
              className={`p-2 rounded-lg transition-colors duration-200 ${hoveredSegment === d.name ? "bg-black/20" : ""}`}
              onMouseOver={() => setHoveredSegment(d.name)}
              onMouseOut={() => setHoveredSegment(null)}
            >
              <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm min-w-0">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-zinc-800/80 flex items-center justify-center font-bold text-white text-xs flex-shrink-0 border border-white/5">
                  {d.icon}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <div className="flex justify-between items-baseline w-full mb-1.5">
                    <div className="flex items-baseline gap-2 truncate pr-2">
                      <span className="font-semibold text-white truncate text-sm">{d.name}</span>
                      <span className="text-[10px] sm:text-xs text-gray-400 truncate tabular-nums">
                        {formatCurrency(valueDisplay, false, displaySymbol, 1)}
                      </span>
                    </div>
                    <span className="text-white font-bold text-[10px] sm:text-xs shrink-0 tabular-nums">
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-zinc-700/50 rounded-full h-1.5 sm:h-2 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percentage}%`, backgroundColor: d.color }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
