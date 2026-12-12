"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPlainNumber } from "@/lib/formatters";
import { evaluateMathExpression, formatEquationDisplay } from "@/lib/labMath";

export function ScientificCalculator() {
  const [eq, setEq] = useState("");
  const [liveResult, setLiveResult] = useState(null);
  const [isRad, setIsRad] = useState(true);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [lastAns, setLastAns] = useState(0);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setLiveResult(evaluateMathExpression(eq, { isRad, ans: lastAns }));
  }, [eq, isRad, lastAns]);

  const handleInput = useCallback(
    (val) => {
      if (val === "C") {
        setEq("");
        setLiveResult(null);
        setHasCalculated(false);
        return;
      }
      if (val === "⌫") {
        if (hasCalculated) {
          setEq("");
          setHasCalculated(false);
          return;
        }
        setEq((prev) => prev.slice(0, -1));
        return;
      }
      if (val === "=") {
        const evaluated = evaluateMathExpression(eq, { isRad, ans: lastAns });
        if (evaluated !== null) {
          setHistory((prev) => [{ expr: eq, result: evaluated }, ...prev].slice(0, 8));
          setLastAns(evaluated);
          setEq(evaluated.toString());
          setLiveResult(null);
          setHasCalculated(true);
        }
        return;
      }
      if (val === "Rad" || val === "Deg") {
        setIsRad((prev) => !prev);
        return;
      }

      setEq((prev) => {
        let current = prev;

        if (hasCalculated) {
          if (["+", "-", "×", "÷", "%", "x²", "xʸ", "eˣ", "^"].includes(val)) {
            current = prev;
          } else {
            current = "";
          }
          setHasCalculated(false);
        }

        if (val === "Ans") {
          if (current === "" || /[\+\-\×\÷\(\^]$/.test(current)) {
            return current + "Ans";
          }
          return current + "×Ans";
        }

        if (val === "%") {
          if (!current || /[\+\-\×\÷\(\^%]$/.test(current)) return current;
          return current + "%";
        }

        if (/[0-9]/.test(val)) {
          if (current === "0") return val;
          if (/[\+\-\×\÷\(\^]0$/.test(current)) return current.slice(0, -1) + val;
        }

        if (val === "x²") return current + "^2";
        if (val === "xʸ") return current + "^";
        if (val === "eˣ") return current + "e^";
        if (val === "1/x") return current + "1÷(";
        if (val === "√") return current + "√(";
        if (val === "|x|") return current + "abs(";
        if (["sin", "cos", "tan", "ln", "log"].includes(val)) return current + val + "(";

        if (val === ".") {
          const lastNumMatch = current.match(/[\d.]+$/);
          if (lastNumMatch && lastNumMatch[0].includes(".")) return current;
          return current + (current.length === 0 || /[^\d]$/.test(current) ? "0." : ".");
        }

        if (val === "( )") {
          const openP = (current.match(/\(/g) || []).length;
          const closeP = (current.match(/\)/g) || []).length;
          if (openP > closeP && /[\d\)|e|π|s|%]$/.test(current)) return current + ")";
          return current + (current.length === 0 || /[\+\-\×\÷\(\^]$/.test(current) ? "(" : "×(");
        }

        if (val === "+/-") {
          const lastNumMatch = current.match(/(-?[\d.]+)$/);
          if (lastNumMatch) {
            const num = lastNumMatch[0];
            const toggled = num.startsWith("-") ? num.slice(1) : `-${num}`;
            return current.slice(0, -lastNumMatch[0].length) + toggled;
          }
          return current + "(-";
        }

        if (["+", "-", "×", "÷"].includes(val)) {
          if (current === "") return val === "-" ? "-" : current;
          if (/[\+\-\×\÷]$/.test(current)) return current.slice(0, -1) + val;
          return current + val;
        }

        return current + val;
      });
    },
    [eq, hasCalculated, isRad, lastAns]
  );

  const buttonRows = [
    ["Ans", isRad ? "Rad" : "Deg", "√", "|x|"],
    ["sin", "cos", "tan", "π"],
    ["ln", "log", "1/x", "e"],
    ["eˣ", "x²", "xʸ", "+/-"],
    ["C", "⌫", "%", "÷"],
    ["7", "8", "9", "×"],
    ["4", "5", "6", "-"],
    ["1", "2", "3", "+"],
    ["( )", "0", ".", "="],
  ];

  const getBtnClass = (btn) => {
    if (btn === "=") {
      return "bg-emerald-600 text-white hover:bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)]";
    }
    if (btn === "C" || btn === "⌫") {
      return "glass-btn text-red-400 hover:bg-red-500/10 hover:border-red-500/30";
    }
    if (["÷", "×", "-", "+", "%"].includes(btn)) {
      return "glass-btn text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/30";
    }
    if (/[0-9]/.test(btn) || btn === "." || btn === "( )") {
      return "glass-btn text-white hover:bg-white/10";
    }
    return "glass-btn text-gray-300 hover:bg-white/10 hover:text-white";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 xl:col-span-8 glass-card p-4 sm:p-5 flex flex-col">
        <div className="flex items-center justify-between text-xs text-gray-400 mb-3">
          <span>Mode: {isRad ? "Radians" : "Degrees"}</span>
          <span className="font-mono tabular-nums">Ans = {formatPlainNumber(lastAns, 6) || "0"}</span>
        </div>

        <div className="flex flex-col justify-end pb-4 mb-4 border-b border-white/10 min-h-[112px]">
          <input
            type="text"
            aria-label="Calculator expression"
            value={eq ? formatEquationDisplay(eq) : ""}
            onChange={(e) => {
              setEq(e.target.value.replace(/,/g, ""));
              setHasCalculated(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleInput("=");
              } else if (e.key === "Escape") {
                handleInput("C");
              }
            }}
            className="w-full bg-transparent text-right text-white text-3xl sm:text-5xl leading-tight font-light tracking-wide overflow-x-auto whitespace-nowrap mb-2 pb-1 outline-none scrollbar-hide tabular-nums"
            placeholder="0"
          />
          <div
            aria-live="polite"
            className="text-right text-emerald-400/90 text-lg sm:text-2xl h-8 tracking-wide font-mono whitespace-nowrap overflow-x-auto scrollbar-hide tabular-nums"
          >
            {liveResult !== null ? `= ${formatPlainNumber(liveResult, 8)}` : ""}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:gap-2.5">
          {buttonRows.map((row, rIndex) => (
            <div key={rIndex} className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {row.map((btn) => (
                <button
                  key={btn}
                  type="button"
                  onClick={() => handleInput(btn)}
                  aria-label={btn === "⌫" ? "Backspace" : btn === "C" ? "Clear" : btn}
                  className={`min-h-[44px] sm:min-h-[48px] flex items-center justify-center text-sm sm:text-base font-medium rounded-xl transition-all duration-150 active:scale-95 whitespace-nowrap ${getBtnClass(
                    btn
                  )}`}
                >
                  {btn}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <aside className="lg:col-span-5 xl:col-span-4 glass-card p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-semibold text-white">Calculation History</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-xs text-gray-400 hover:text-white transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-gray-400 leading-relaxed py-4">
            Press <span className="text-white font-medium">=</span> or <span className="text-white font-medium">Enter</span> to save results here. Click any entry to reuse it.
          </p>
        ) : (
          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {history.map((item, idx) => (
              <button
                key={`${item.expr}-${idx}`}
                type="button"
                onClick={() => {
                  setEq(item.result.toString());
                  setHasCalculated(true);
                }}
                className="w-full text-right p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 transition-colors block"
              >
                <div className="text-xs text-gray-400 truncate font-mono">{formatEquationDisplay(item.expr)}</div>
                <div className="text-base font-semibold text-white mt-0.5 tabular-nums font-mono">
                  = {formatPlainNumber(item.result, 8)}
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
