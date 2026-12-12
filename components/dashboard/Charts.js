"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatCurrency } from "@/lib/formatters";

export function Sparkline({ data = [], color = "#10B981" }) {
  const reactId = useId();
  const uniqueId = `sparkline-gradient-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (!data || data.length < 2) {
    return (
      <svg width="100%" height="100%" viewBox="0 0 80 32" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="16" x2="80" y2="16" stroke="#4B5563" strokeWidth="1.5" strokeDasharray="2,2" />
      </svg>
    );
  }

  const width = 80;
  const height = 32;
  const yMin = Math.min(...data);
  const yMax = Math.max(...data);
  const yRange = yMax - yMin === 0 ? 1 : yMax - yMin;
  const xStep = width / (data.length - 1);

  const points = data
    .map((point, i) => {
      const x = i * xStep;
      const y = height - 2 - ((point - yMin) / yRange) * (height - 4);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const areaPoints = `0,${height} ${points} ${width},${height}`;

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={uniqueId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon fill={`url(#${uniqueId})`} points={areaPoints} />
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  );
}

function formatAxisCurrency(valueIDR, displaySymbol, usdIdr) {
  const rate = usdIdr > 0 ? usdIdr : 18400;
  const val = displaySymbol === "$" ? valueIDR / rate : valueIDR;
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";

  if (displaySymbol === "$") {
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
    if (abs >= 1) return `${sign}$${abs.toFixed(0)}`;
    return `${sign}$${abs.toFixed(2)}`;
  }

  if (abs >= 1e12) return `${sign}Rp ${(abs / 1e12).toFixed(2).replace(".", ",")} T`;
  if (abs >= 1e9) return `${sign}Rp ${(abs / 1e9).toFixed(2).replace(".", ",")} M`;
  if (abs >= 1e6) return `${sign}Rp ${(abs / 1e6).toFixed(1).replace(".", ",")} jt`;
  if (abs >= 1e3) return `${sign}Rp ${(abs / 1e3).toFixed(0)} rb`;
  return `${sign}Rp ${Math.round(abs)}`;
}

function formatTimeTick(ts, range, spanDays = 30) {
  const d = new Date(ts);
  if (range === "1W" || spanDays <= 14) {
    return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", timeZone: "UTC" });
  }
  if (spanDays >= 180 || range === "1Y") {
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function AreaChart({
  data: chartData,
  simplified = false,
  displaySymbol = "Rp",
  usdIdr = 18400,
  range = "All",
  setRange,
  showTimeframes = true,
}) {
  const [hoverData, setHoverData] = useState(null);
  const [mountedNow, setMountedNow] = useState(null);
  const svgRef = useRef(null);
  const reactId = useId();
  const safePrefix = reactId.replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    setMountedNow(Date.now());
  }, []);

  const data = useMemo(() => {
    const safeSeries = Array.isArray(chartData) ? chartData : [];
    const fallbackTs = safeSeries.length > 0 ? safeSeries[safeSeries.length - 1].t : 1700000000000;
    const now = new Date(mountedNow ?? fallbackTs);

    let startTimeMs;
    switch (range) {
      case "1W":
        startTimeMs = now.getTime() - 7 * 24 * 3600 * 1000;
        break;
      case "1M":
        startTimeMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, now.getUTCDate());
        break;
      case "3M":
        startTimeMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, now.getUTCDate());
        break;
      case "1Y":
        startTimeMs = Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate());
        break;
      case "YTD":
        startTimeMs = Date.UTC(now.getUTCFullYear(), 0, 1);
        break;
      case "All":
      default:
        startTimeMs = safeSeries.length > 0 ? safeSeries[0].t : 0;
        break;
    }

    if (safeSeries.length === 0) {
      return [
        { t: startTimeMs, v: 0 },
        { t: now.getTime(), v: 0 },
      ];
    }

    const beforePoints = safeSeries.filter((d) => d.t < startTimeMs);
    const inRange = safeSeries.filter((d) => d.t >= startTimeMs);

    if (inRange.length === 0) {
      const lastKnown = beforePoints[beforePoints.length - 1]?.v ?? 0;
      return [
        { t: startTimeMs, v: lastKnown },
        { t: now.getTime(), v: lastKnown },
      ];
    }

    if (beforePoints.length > 0 && inRange[0].t > startTimeMs) {
      // Carry forward exact equity value active at range start
      const startVal = beforePoints[beforePoints.length - 1].v;
      return [{ t: startTimeMs, v: startVal }, ...inRange];
    }

    if (inRange.length === 1) {
      return [{ t: Math.min(inRange[0].t - 86400000, startTimeMs), v: 0 }, ...inRange];
    }

    return inRange;
  }, [chartData, range, mountedNow]);

  const width = simplified ? 700 : 760;
  const height = simplified ? 78 : 268;
  const padding = {
    top: simplified ? 8 : 20,
    bottom: simplified ? 4 : 34,
    left: simplified ? 0 : 12,
    right: simplified ? 0 : 88,
  };

  const yValues = data.map((d) => d.v);
  const rawMin = Math.min(...yValues);
  const rawMax = Math.max(...yValues);
  const rawSpread = rawMax - rawMin;

  // Give professional vertical breathing room (10% top/bottom padding around data)
  const padVal = rawSpread > 0 ? rawSpread * 0.12 : Math.max(Math.abs(rawMax) * 0.1, 1);
  const minVal = Math.max(0, rawMin - padVal * 0.6);
  const maxVal = rawMax + padVal;
  const valRange = maxVal - minVal || 1;

  const timeStart = data[0].t;
  const timeEnd = data[data.length - 1].t;
  const spanDays = Math.max(1, (timeEnd - timeStart) / 86400000);
  const roundCoord = (num) => Number(num.toFixed(2));
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;

  const xScale = (t) => roundCoord(padding.left + ((t - timeStart) / (timeEnd - timeStart || 1)) * plotW);
  const yScale = (v) => roundCoord(padding.top + (1 - (v - minVal) / valRange) * plotH);

  const createSmoothPath = (points) => {
    if (points.length < 2) return "";
    if (points.length === 2) {
      return `M ${xScale(points[0].t)},${yScale(points[0].v)} L ${xScale(points[1].t)},${yScale(points[1].v)}`;
    }
    let path = `M ${xScale(points[0].t)},${yScale(points[0].v)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const x0 = xScale(points[i].t);
      const y0 = yScale(points[i].v);
      const x1 = xScale(points[i + 1].t);
      const y1 = yScale(points[i + 1].v);
      const xc = roundCoord((x0 + x1) / 2);
      path += ` C ${xc},${y0} ${xc},${y1} ${x1},${y1}`;
    }
    return path;
  };

  const path = createSmoothPath(data);
  const bottomY = height - padding.bottom;
  const areaPath = `${path} L ${xScale(timeEnd)},${bottomY} L ${xScale(timeStart)},${bottomY} Z`;

  const firstPoint = data[0];
  const lastPoint = data[data.length - 1];
  const lastX = xScale(lastPoint.t);
  const lastY = yScale(lastPoint.v);
  const startY = yScale(firstPoint.v);

  // Flow-adjusted investment return across the visible range (excluding deposits/withdrawals from P&L)
  const computeRangeDelta = (endIdx) => {
    const startVal = firstPoint.v;
    let netFlow = 0;
    for (let i = 1; i <= endIdx; i++) {
      netFlow += data[i]?.flow || 0;
    }
    const endVal = data[endIdx]?.v ?? startVal;
    const pnl = endVal - startVal - netFlow;
    const investedBase = startVal + Math.max(0, netFlow);
    const pct = investedBase > 0 ? (pnl / investedBase) * 100 : 0;
    return { pnl, pct };
  };

  const endDelta = computeRangeDelta(data.length - 1);
  const periodDeltaIDR = endDelta.pnl;
  const isPositive = periodDeltaIDR >= 0;

  const strokeColor = isPositive ? "#10B981" : "#EF4444";
  const strokeSoftBg = isPositive ? "rgba(16,185,129,0.14)" : "rgba(239,68,68,0.14)";
  const textToneClass = isPositive ? "text-emerald-400" : "text-red-400";

  const activeIdx = hoverData?.index ?? data.length - 1;
  const activeDelta = computeRangeDelta(activeIdx);
  const activeDeltaIDR = activeDelta.pnl;
  const activeDeltaPct = activeDelta.pct;
  const nonZeroFirst = data.find((d) => d.v > 0) || firstPoint;
  const baselineVal = firstPoint.v > 0 ? firstPoint.v : nonZeroFirst.v;

  const updateScrubFromClientX = (clientX) => {
    if (simplified || !svgRef.current || data.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((clientX - rect.left) / rect.width) * width;
    const boundedX = Math.max(padding.left, Math.min(svgX, width - padding.right));
    const time = timeStart + ((boundedX - padding.left) / plotW) * (timeEnd - timeStart);
    let bestIdx = 0;
    let bestDiff = Math.abs(data[0].t - time);
    for (let i = 1; i < data.length; i++) {
      const diff = Math.abs(data[i].t - time);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    const closestPoint = data[bestIdx];
    if (closestPoint) {
      setHoverData({ point: closestPoint, index: bestIdx, x: xScale(closestPoint.t), y: yScale(closestPoint.v) });
    }
  };

  const gradId = `areaGrad-${safePrefix}`;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => minVal + valRange * f);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => timeStart + f * (timeEnd - timeStart));

  if (simplified) {
    return (
      <div className="w-full h-full">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <line
            x1={0}
            x2={width}
            y1={startY}
            y2={startY}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={path} fill="none" stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={lastX} cy={lastY} r="2.5" fill={strokeColor} />
        </svg>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md ${textToneClass}`} style={{ backgroundColor: strokeSoftBg }}>
            {activeDeltaIDR >= 0 ? "▲" : "▼"}{" "}
            {activeDeltaIDR >= 0 ? "+" : ""}
            {formatCurrency(activeDeltaIDR, false, displaySymbol, usdIdr)}{" "}
            ({activeDeltaIDR >= 0 ? "+" : ""}
            {activeDeltaPct.toFixed(2)}%)
          </span>
          <span className="text-xs text-gray-400">
            {hoverData
              ? new Date(hoverData.point.t).toLocaleDateString("en-US", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })
              : range === "All"
              ? "All-time change"
              : `${range} change`}
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-gray-400 tabular-nums">
          <span>
            Low{" "}
            <strong className="text-gray-200 font-semibold">
              {formatAxisCurrency(rawMin, displaySymbol, usdIdr)}
            </strong>
          </span>
          <span>
            High{" "}
            <strong className="text-gray-200 font-semibold">
              {formatAxisCurrency(rawMax, displaySymbol, usdIdr)}
            </strong>
          </span>
        </div>
      </div>

      <div className="relative rounded-xl bg-zinc-950/80 border border-white/10 p-2 sm:p-3">
        <svg
          ref={svgRef}
          width="100%"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={(e) => updateScrubFromClientX(e.clientX)}
          onPointerDown={(e) => updateScrubFromClientX(e.clientX)}
          onPointerLeave={() => setHoverData(null)}
          className="cursor-crosshair select-none touch-none block w-full h-auto"
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.24} />
              <stop offset="85%" stopColor={strokeColor} stopOpacity={0.03} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Right Y-Axis Scale */}
          {yTicks.map((v, idx) => {
            const yPos = yScale(v);
            const pillY = Math.max(padding.top - 8, Math.min(lastY - 10, bottomY - 18)) + 10;
            const overlapsLivePill = Math.abs(yPos - pillY) < 16;
            return (
              <g key={idx}>
                <line
                  x1={padding.left}
                  x2={width - padding.right}
                  y1={yPos}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
                {!overlapsLivePill && (
                  <text
                    x={width - padding.right + 8}
                    y={yPos + 3.5}
                    fontSize="10"
                    fill="#9CA3AF"
                    className="font-mono tabular-nums"
                  >
                    {formatAxisCurrency(v, displaySymbol, usdIdr)}
                  </text>
                )}
              </g>
            );
          })}

          {/* X-Axis Ticks */}
          {xTicks.map((t, idx) => {
            const xPos = xScale(t);
            const anchor = idx === 0 ? "start" : idx === xTicks.length - 1 ? "end" : "middle";
            return (
              <text
                key={idx}
                x={xPos}
                y={height - 10}
                textAnchor={anchor}
                fontSize="10"
                fill="#71717A"
                className="font-mono tabular-nums"
              >
                {formatTimeTick(t, range, spanDays)}
              </text>
            );
          })}

          {/* Opening Baseline Reference Line */}
          {baselineVal > 0 && (
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={yScale(baselineVal)}
              y2={yScale(baselineVal)}
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}

          {/* Area & Price Curve */}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={path}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.25"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Live Value Dashed Line & Right-Edge Price Pill */}
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={lastY}
            y2={lastY}
            stroke={strokeColor}
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.55"
          />
          <rect
            x={width - padding.right + 4}
            y={Math.max(padding.top - 8, Math.min(lastY - 10, bottomY - 18))}
            width={padding.right - 6}
            height="20"
            rx="4"
            fill={strokeColor}
          />
          <text
            x={width - padding.right + 8}
            y={Math.max(padding.top - 8, Math.min(lastY - 10, bottomY - 18)) + 13.5}
            fontSize="9.5"
            fontWeight="700"
            fill="#09090B"
            className="font-mono tabular-nums"
          >
            {formatAxisCurrency(lastPoint.v, displaySymbol, usdIdr)}
          </text>

          <circle cx={lastX} cy={lastY} r="3.5" fill={strokeColor} stroke="#09090B" strokeWidth="1.5" />

          {/* Interactive Scrubbing Crosshair */}
          {hoverData && (
            <g>
              <line
                y1={padding.top}
                y2={bottomY}
                x1={hoverData.x}
                x2={hoverData.x}
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={hoverData.y}
                y2={hoverData.y}
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={hoverData.x} cy={hoverData.y} r="7" fill={strokeColor} opacity="0.25" />
              <circle cx={hoverData.x} cy={hoverData.y} r="4" fill={strokeColor} stroke="#FFFFFF" strokeWidth="1.5" />
            </g>
          )}
        </svg>

        {hoverData && (
          <div
            className="absolute top-3 px-3 py-2 rounded-lg bg-zinc-900/95 backdrop-blur-md shadow-xl border border-white/15 text-white text-xs pointer-events-none z-10"
            style={{
              left: `${Math.min(Math.max((hoverData.x / width) * 100, 14), 72)}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div className="text-[11px] text-gray-400 font-medium whitespace-nowrap">
              {new Date(hoverData.point.t).toLocaleString("en-US", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              })}
            </div>
            <div className={`font-bold text-sm sm:text-base tabular-nums whitespace-nowrap ${textToneClass}`}>
              {formatCurrency(hoverData.point.v, false, displaySymbol, usdIdr)}
            </div>
          </div>
        )}
      </div>

      {showTimeframes && setRange && (
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-white/10 rounded-lg">
            {["1W", "1M", "3M", "YTD", "1Y", "All"].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  range === r
                    ? "bg-zinc-800 text-white border border-white/10 shadow-sm"
                    : "text-gray-400 hover:text-gray-200"
                }`}
              >
                {r === "All" ? "ALL" : r}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
