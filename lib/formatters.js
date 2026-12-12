export function toNum(v) {
  const n = Number(String(v ?? "").replace(/,/g, "").replace(/\s/g, ""));
  return Number.isNaN(n) ? 0 : n;
}

export function sanitizeDecimalInput(value) {
  const cleaned = String(value ?? "").replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}

export function formatPlainNumber(num, maxDecimals = 2) {
  if (num === null || num === undefined || Number.isNaN(Number(num)) || !Number.isFinite(Number(num))) {
    return "";
  }
  const rounded = Number(Number(num).toFixed(maxDecimals));
  const parts = rounded.toString().split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

export function formatCurrency(value, valueIsUSD, displaySymbol, usdIdr) {
  if (value === null || typeof value === "undefined" || Number.isNaN(Number(value))) {
    return displaySymbol === "$" ? "$0.00" : "Rp 0";
  }

  let displayValue = valueIsUSD ? value : displaySymbol === "$" ? value / usdIdr : value;
  if (!valueIsUSD && displaySymbol !== "$") displayValue = value;
  if (valueIsUSD && displaySymbol !== "$") displayValue = value * usdIdr;

  const absNum = Math.abs(displayValue);
  const isRupiah = displaySymbol !== "$";
  const sign = displayValue < 0 ? "-" : "";
  const prefix = isRupiah ? "Rp " : "$";

  if (absNum >= 1e12) {
    const numStr = parseFloat((absNum / 1e12).toFixed(2)).toString();
    return `${sign}${prefix}${isRupiah ? numStr.replace(".", ",") : numStr} T`;
  }
  if (absNum >= 10e9) {
    const numStr = parseFloat((absNum / 1e9).toFixed(2)).toString();
    return `${sign}${prefix}${isRupiah ? numStr.replace(".", ",") : numStr} B`;
  }

  if (isRupiah) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(displayValue);
  }

  const options = {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: absNum > 0 && absNum < 1 ? 4 : 2,
    maximumFractionDigits: absNum > 0 && absNum < 1 ? 4 : 2,
  };
  return new Intl.NumberFormat("en-US", options).format(displayValue);
}

export function formatCurrencyShort(value, valueIsUSD, displaySymbol, usdIdr) {
  return formatCurrency(value, valueIsUSD, displaySymbol, usdIdr);
}

export function formatCurrencyCompactNoSymbol(value, valueIsUSD, displaySymbol, usdIdr) {
  if (value === null || typeof value === "undefined" || Number.isNaN(Number(value))) return "0";

  let displayValue = valueIsUSD ? value : displaySymbol === "$" ? value / usdIdr : value;
  if (!valueIsUSD && displaySymbol !== "$") displayValue = value;
  if (valueIsUSD && displaySymbol !== "$") displayValue = value * usdIdr;

  const absNum = Math.abs(displayValue);
  const isRupiah = displaySymbol !== "$";
  const sign = displayValue < 0 ? "-" : "";

  const formatNum = (num, divisor) => {
    let str = (num / divisor).toFixed(2);
    str = parseFloat(str).toString();
    return isRupiah ? str.replace(".", ",") : str;
  };

  if (absNum >= 1e12) return `${sign}${formatNum(absNum, 1e12)} T`;
  if (absNum >= 1e9) return `${sign}${formatNum(absNum, 1e9)} B`;
  if (absNum >= 1e6) return `${sign}${formatNum(absNum, 1e6)} M`;
  if (absNum >= 1e3) return `${sign}${formatNum(absNum, 1e3)} K`;

  return new Intl.NumberFormat(isRupiah ? "id-ID" : "en-US", {
    style: "decimal",
    minimumFractionDigits: isRupiah ? 0 : 2,
    maximumFractionDigits: isRupiah ? 0 : 2,
  }).format(displayValue);
}

export function formatCurrencyCompact(value, valueIsUSD, displaySymbol, usdIdr) {
  const noSym = formatCurrencyCompactNoSymbol(value, valueIsUSD, displaySymbol, usdIdr);
  if (noSym === "0") return displaySymbol === "$" ? "$0" : "Rp 0";
  const isRupiah = displaySymbol !== "$";
  const sign = noSym.startsWith("-") ? "-" : "";
  const num = noSym.replace("-", "");
  return `${sign}${isRupiah ? "Rp " : "$"}${num}`;
}

export function formatQty(v) {
  const n = Number(v || 0);
  if (n === 0) return "0";
  if (Math.abs(n) < 1) return n.toFixed(6).replace(/(?:\.0+|(\.\d+?)0+)$/, "$1");
  return n.toLocaleString("id-ID");
}
