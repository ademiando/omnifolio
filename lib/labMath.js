import { toNum } from "./formatters";

const FUNCTIONS = new Set(["sin", "cos", "tan", "ln", "log", "abs", "sqrt"]);

function tokenizeMath(raw) {
  const normalized = String(raw || "")
    .replace(/,/g, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√([0-9.]+)/g, "sqrt($1)")
    .trim();

  if (!normalized) return [];

  const tokens = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === ".") {
          dotCount++;
          if (dotCount > 1) return null;
        }
        numStr += normalized[i];
        i++;
      }
      if (numStr === ".") return null;
      tokens.push({ type: "NUM", value: parseFloat(numStr) });
      continue;
    }

    if (ch === "π") {
      tokens.push({ type: "CONST", value: "pi" });
      i++;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let ident = "";
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) {
        ident += normalized[i];
        i++;
      }
      const lower = ident.toLowerCase();
      if (FUNCTIONS.has(lower)) {
        tokens.push({ type: "FUNC", value: lower });
      } else if (lower === "pi" || lower === "e" || lower === "ans") {
        tokens.push({ type: "CONST", value: lower });
      } else {
        return null;
      }
      continue;
    }

    if (["+", "-", "*", "/", "^", "%"].includes(ch)) {
      tokens.push({ type: "OP", value: ch });
      i++;
      continue;
    }

    if (ch === "(") {
      tokens.push({ type: "LPAREN" });
      i++;
      continue;
    }

    if (ch === ")") {
      tokens.push({ type: "RPAREN" });
      i++;
      continue;
    }

    return null;
  }

  // Insert implicit multiplication where appropriate:
  // e.g. 2π, 2(3), (2)(3), 2sin(30), π(2), )2
  const expanded = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === "NUM" ||
        prev.type === "CONST" ||
        prev.type === "RPAREN" ||
        (prev.type === "OP" && prev.value === "%");
      const curStartsFactor =
        cur.type === "NUM" ||
        cur.type === "CONST" ||
        cur.type === "FUNC" ||
        cur.type === "LPAREN";
      if (prevEndsValue && curStartsFactor) {
        expanded.push({ type: "OP", value: "*" });
      }
    }
    expanded.push(cur);
  }

  // Auto-balance trailing unclosed parentheses
  let openCount = 0;
  for (const tok of expanded) {
    if (tok.type === "LPAREN") openCount++;
    else if (tok.type === "RPAREN") openCount--;
  }
  while (openCount > 0) {
    expanded.push({ type: "RPAREN" });
    openCount--;
  }

  return expanded;
}

export function evaluateMathExpression(equation, { isRad = true, ans = 0 } = {}) {
  const tokens = tokenizeMath(equation);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRadians = (x) => (isRad ? x : (x * Math.PI) / 180);

  function parseExpression() {
    let left = parseTerm();
    if (left === null) return null;

    while (peek()?.type === "OP" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const rightInfo = parseTermWithPercentFlag();
      if (!rightInfo) return null;

      if (rightInfo.isPercent) {
        // Calculator convention: 100 + 10% => 100 + (100 * 0.10) = 110
        const pctDelta = left * (rightInfo.rawValue / 100);
        left = op === "+" ? left + pctDelta : left - pctDelta;
      } else {
        left = op === "+" ? left + rightInfo.value : left - rightInfo.value;
      }
    }
    return left;
  }

  function parseTermWithPercentFlag() {
    // Only treat single percent term like `10%` as relative to left in +/-
    const startPos = pos;
    const first = parsePower();
    if (first === null) return null;

    if (
      peek()?.type === "OP" &&
      peek().value === "%" &&
      tokens[pos + 1]?.type !== "OP" // not followed by * or /
    ) {
      consume(); // consume %
      // Check if it continues with * or / (e.g. 10% * 2)
      if (peek()?.type === "OP" && (peek().value === "*" || peek().value === "/")) {
        pos = startPos;
        const v = parseTerm();
        return v === null ? null : { isPercent: false, value: v };
      }
      return { isPercent: true, rawValue: first, value: first / 100 };
    }

    pos = startPos;
    const val = parseTerm();
    return val === null ? null : { isPercent: false, value: val };
  }

  function parseTerm() {
    let left = parseFactorWithPostfix();
    if (left === null) return null;

    while (peek()?.type === "OP" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parseFactorWithPostfix();
      if (right === null) return null;
      if (op === "/") {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactorWithPostfix() {
    let val = parsePower();
    if (val === null) return null;
    while (peek()?.type === "OP" && peek().value === "%") {
      consume();
      val = val / 100;
    }
    return val;
  }

  function parsePower() {
    const base = parseUnary();
    if (base === null) return null;
    if (peek()?.type === "OP" && peek().value === "^") {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === "OP" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const inner = parseUnary();
      if (inner === null) return null;
      return op === "-" ? -inner : inner;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === "NUM") {
      consume();
      return tok.value;
    }

    if (tok.type === "CONST") {
      consume();
      if (tok.value === "pi") return Math.PI;
      if (tok.value === "e") return Math.E;
      if (tok.value === "ans") return Number(ans) || 0;
      return null;
    }

    if (tok.type === "FUNC") {
      const fnName = consume().value;
      if (peek()?.type !== "LPAREN") return null;
      consume(); // (
      const arg = parseExpression();
      if (arg === null) return null;
      if (peek()?.type !== "RPAREN") return null;
      consume(); // )

      switch (fnName) {
        case "sin":
          return Math.sin(toRadians(arg));
        case "cos":
          return Math.cos(toRadians(arg));
        case "tan": {
          const rad = toRadians(arg);
          const c = Math.cos(rad);
          if (Math.abs(c) < 1e-12) return null;
          return Math.tan(rad);
        }
        case "ln":
          return arg > 0 ? Math.log(arg) : null;
        case "log":
          return arg > 0 ? Math.log10(arg) : null;
        case "sqrt":
          return arg >= 0 ? Math.sqrt(arg) : null;
        case "abs":
          return Math.abs(arg);
        default:
          return null;
      }
    }

    if (tok.type === "LPAREN") {
      consume();
      const inner = parseExpression();
      if (inner === null) return null;
      if (peek()?.type !== "RPAREN") return null;
      consume();
      return inner;
    }

    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || typeof result !== "number") {
    return null;
  }
  if (!Number.isFinite(result) || Number.isNaN(result)) {
    return null;
  }

  const cleaned = parseFloat(result.toPrecision(12));
  return Object.is(cleaned, -0) ? 0 : cleaned;
}

export function formatEquationDisplay(equation) {
  return String(equation || "").replace(/\d+(\.\d+)?/g, (match) => {
    const parts = match.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  });
}

export function calculateAveragingPlan({
  entries = [],
  unitMode = "lot",
  feeBuyPct = 0,
  feeSellPct = 0,
  targetAvg = "",
  nextBuyPrice = "",
}) {
  const lotSize = unitMode === "lot" ? 100 : 1;
  const fb = Math.max(0, toNum(feeBuyPct)) / 100;
  const fs = Math.min(99.9, Math.max(0, toNum(feeSellPct))) / 100;

  let totalRawQty = 0;
  let totalShares = 0;
  let totalGross = 0;
  let totalFee = 0;
  let totalCost = 0;

  const parsedEntries = entries.map((entry) => {
    const price = Math.max(0, toNum(entry.price));
    const rawQty = Math.max(0, toNum(entry.qty));
    const shares = rawQty * lotSize;
    const gross = price * shares;
    const fee = gross * fb;
    const cost = gross + fee;

    totalRawQty += rawQty;
    totalShares += shares;
    totalGross += gross;
    totalFee += fee;
    totalCost += cost;

    return { price, rawQty, shares, gross, fee, cost };
  });

  const rows = parsedEntries.map((item) => ({
    ...item,
    weightPct: totalCost > 0 ? (item.cost / totalCost) * 100 : 0,
  }));

  const averagePriceGross = totalShares > 0 ? totalGross / totalShares : 0;
  const averagePriceNet = totalShares > 0 ? totalCost / totalShares : 0;
  const breakEvenPrice = totalShares > 0 && fs < 1 ? averagePriceNet / (1 - fs) : 0;

  // Target Average Simulator
  const target = toNum(targetAvg);
  const nextPrice = toNum(nextBuyPrice);
  let targetSimulation = null;

  if (target > 0 && nextPrice > 0 && totalShares > 0) {
    const effNext = nextPrice * (1 + fb);
    const diffCurrent = target - averagePriceNet;
    const diffNext = effNext - target;

    if (Math.abs(target - effNext) < 1e-9) {
      targetSimulation = {
        reachable: false,
        reason: "Target price equals next buy price (including fee); infinite units required.",
      };
    } else if (
      (averagePriceNet > target && effNext < target) ||
      (averagePriceNet < target && effNext > target)
    ) {
      const neededSharesRaw = (totalCost - target * totalShares) / (target - effNext);
      if (neededSharesRaw > 0 && Number.isFinite(neededSharesRaw)) {
        const neededShares = unitMode === "lot" ? Math.ceil(neededSharesRaw / 100) * 100 : neededSharesRaw;
        const neededLots = neededShares / 100;
        const neededCost = neededShares * effNext;
        const resultingAvg = (totalCost + neededCost) / (totalShares + neededShares);
        targetSimulation = {
          reachable: true,
          neededShares,
          neededLots,
          neededQty: unitMode === "lot" ? neededLots : neededShares,
          neededCost,
          resultingAvg,
        };
      }
    } else if (diffCurrent === 0) {
      targetSimulation = {
        reachable: false,
        reason: "Your current average already matches the target price.",
      };
    } else if (diffNext * diffCurrent >= 0) {
      targetSimulation = {
        reachable: false,
        reason:
          averagePriceNet > target
            ? "Next buy price (with fee) must be lower than your target average."
            : "Next buy price (with fee) must be higher than your target average.",
      };
    }
  }

  return {
    rows,
    unitMode,
    lotSize,
    totalRawQty,
    totalShares,
    totalLots: totalShares / 100,
    totalGross,
    totalFee,
    totalCost,
    averagePriceGross,
    averagePriceNet,
    breakEvenPrice,
    targetSimulation,
  };
}

export function calculateTradePlan({
  buyPrice,
  targetPrice,
  stopLoss,
  qty,
  unitMode = "lot",
  feeBuyPct = 0.15,
  feeSellPct = 0.25,
  accountEquity = 0,
  riskPct = 0,
}) {
  const lotSize = unitMode === "lot" ? 100 : 1;
  const bp = Math.max(0, toNum(buyPrice));
  const tp = Math.max(0, toNum(targetPrice));
  const sl = Math.max(0, toNum(stopLoss));
  const rawQty = Math.max(0, toNum(qty));
  const shares = rawQty * lotSize;

  const fb = Math.max(0, toNum(feeBuyPct)) / 100;
  const fs = Math.min(99.9, Math.max(0, toNum(feeSellPct))) / 100;

  const grossCapital = bp * shares;
  const buyFeeAmt = grossCapital * fb;
  const totalCapital = grossCapital + buyFeeAmt;
  const breakEvenPrice = bp > 0 && fs < 1 ? (bp * (1 + fb)) / (1 - fs) : 0;

  const grossTP = tp * shares;
  const sellFeeTP = grossTP * fs;
  const netTP = grossTP - sellFeeTP;
  const profitAmt = tp > 0 && bp > 0 ? netTP - totalCapital : 0;
  const profitPct = totalCapital > 0 && tp > 0 && bp > 0 ? (profitAmt / totalCapital) * 100 : 0;

  const grossSL = sl * shares;
  const sellFeeSL = grossSL * fs;
  const netSL = grossSL - sellFeeSL;
  const lossAmt = sl > 0 && bp > 0 ? totalCapital - netSL : 0;
  const lossPct = totalCapital > 0 && sl > 0 && bp > 0 ? (lossAmt / totalCapital) * 100 : 0;

  const rrRatio = lossAmt > 0 && profitAmt > 0 ? profitAmt / lossAmt : 0;

  // Risk-based position sizing
  const eq = Math.max(0, toNum(accountEquity));
  const rPct = Math.max(0, toNum(riskPct));
  let positionSizing = null;

  if (eq > 0 && rPct > 0 && bp > 0 && sl > 0 && bp > sl) {
    const maxRiskAmount = eq * (rPct / 100);
    const riskPerShare = bp * (1 + fb) - sl * (1 - fs);
    if (riskPerShare > 0) {
      const exactShares = maxRiskAmount / riskPerShare;
      const recShares = unitMode === "lot" ? Math.floor(exactShares / 100) * 100 : Math.floor(exactShares * 100) / 100;
      const recLots = Math.floor(exactShares / 100);
      const recQty = unitMode === "lot" ? recLots : recShares;
      const recCapital = recShares * bp * (1 + fb);
      positionSizing = {
        maxRiskAmount,
        riskPerShare,
        recommendedShares: recShares,
        recommendedLots: recLots,
        recommendedQty: recQty,
        recommendedCapital: recCapital,
      };
    }
  }

  return {
    unitMode,
    lotSize,
    rawQty,
    shares,
    lots: shares / 100,
    grossCapital,
    buyFeeAmt,
    totalCapital,
    breakEvenPrice,
    netTP,
    sellFeeTP,
    profitAmt,
    profitPct,
    netSL,
    sellFeeSL,
    lossAmt,
    lossPct,
    rrRatio,
    positionSizing,
  };
}
