import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateMathExpression,
  calculateAveragingPlan,
  calculateTradePlan,
} from "../labMath";

test("evaluateMathExpression handles arithmetic, percentages, trig, and implicit multiplication", () => {
  assert.equal(evaluateMathExpression("120 + 10%"), 132);
  assert.equal(evaluateMathExpression("200 - 25%"), 150);
  assert.equal(evaluateMathExpression("50%"), 0.5);
  assert.equal(evaluateMathExpression("200 × 10%"), 20);
  assert.equal(evaluateMathExpression("2^3 + √(16)"), 12);
  assert.equal(evaluateMathExpression("2(3 + 4)"), 14);
  assert.equal(evaluateMathExpression("sin(30)", { isRad: false }), 0.5);
  assert.equal(evaluateMathExpression("Ans × 2", { ans: 15 }), 30);
  assert.equal(evaluateMathExpression("10 ÷ 0"), null);
});

test("calculateAveragingPlan computes stock lot averaging, fee, and target average", () => {
  const plan = calculateAveragingPlan({
    entries: [
      { price: "1000", qty: "10" },
      { price: "800", qty: "10" },
    ],
    unitMode: "lot",
    feeBuyPct: 0,
    feeSellPct: 0,
    targetAvg: "850",
    nextBuyPrice: "700",
  });

  assert.equal(plan.totalShares, 2000);
  assert.equal(plan.totalLots, 20);
  assert.equal(plan.averagePriceGross, 900);
  assert.equal(plan.averagePriceNet, 900);
  assert.equal(plan.targetSimulation?.reachable, true);
  // (1,800,000 - 850*2000) / (850 - 700) = 100,000 / 150 = 666.67 -> rounded up to 7 lots (700 shares)
  assert.equal(plan.targetSimulation?.neededLots, 7);
});

test("calculateTradePlan computes IDX lot trade plan, break-even, R:R, and position sizing", () => {
  const plan = calculateTradePlan({
    buyPrice: "1000",
    targetPrice: "1200",
    stopLoss: "900",
    qty: "10",
    unitMode: "lot",
    feeBuyPct: 0.15,
    feeSellPct: 0.25,
    accountEquity: "100000000",
    riskPct: "1",
  });

  // 10 lots = 1000 shares
  assert.equal(plan.shares, 1000);
  assert.equal(plan.grossCapital, 1000000);
  assert.equal(plan.totalCapital, 1001500);
  assert.ok(plan.breakEvenPrice > 1004 && plan.breakEvenPrice < 1004.1);
  // netTP = 1,200,000 - 3,000 = 1,197,000; profit = 195,500
  assert.equal(plan.profitAmt, 195500);
  // netSL = 900,000 - 2,250 = 897,750; loss = 103,750
  assert.equal(plan.lossAmt, 103750);
  assert.ok(plan.rrRatio > 1.88 && plan.rrRatio < 1.89);
  assert.ok(plan.positionSizing && plan.positionSizing.recommendedLots > 0);
});
