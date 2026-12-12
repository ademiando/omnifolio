"use client";

import { useState } from "react";
import { AveragingCalculator } from "./AveragingCalculator";
import { ScientificCalculator } from "./ScientificCalculator";
import { TradePlanCalculator } from "./TradePlanCalculator";

const TABS = [
  { id: "calculator", label: "Calculator" },
  { id: "averaging", label: "Averaging" },
  { id: "trade-plan", label: "Trade Plan" },
];

export default function LabWorkspace() {
  const [activeTab, setActiveTab] = useState("calculator");

  return (
    <div className="w-full bg-black min-h-screen text-gray-200">
      <header className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 pl-14 py-3 flex items-center justify-end gap-3">
          <h1 className="sr-only">Lab Tools</h1>

          <nav aria-label="Lab tools" className="flex bg-zinc-900/90 rounded-lg p-1 border border-white/10">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? "bg-emerald-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6">
        {activeTab === "calculator" && <ScientificCalculator />}
        {activeTab === "averaging" && <AveragingCalculator />}
        {activeTab === "trade-plan" && <TradePlanCalculator />}
      </div>
    </div>
  );
}
