"use client";

import { useEffect, useState } from "react";
import { ConfirmModal } from "@/components/ui/Modal";
import { formatCurrency } from "@/lib/formatters";
import {
  getWorkspaceAccessToken,
  initGoogleWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from "@/lib/googleWorkspaceAuth";
import { parseTransactionsCsv, serializeTransactionsCsv } from "@/lib/portfolioEngine";

function parseCsvRowsTo2D(csvText) {
  const lines = String(csvText || "")
    .split(/\r\n|\n/)
    .filter(Boolean);
  return lines.map((line) =>
    line
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((cell) => cell.replace(/^"|"$/g, "").replace(/""/g, '"'))
  );
}

function rows2DToCsv(rows) {
  return (rows || [])
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? "");
          return s.includes(",") || s.includes('"') || s.includes("\n")
            ? `"${s.replace(/"/g, '""')}"`
            : s;
        })
        .join(",")
    )
    .join("\n");
}

function GoogleSignInButton({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white text-[#1f1f1f] hover:bg-gray-100 font-medium text-sm shadow-sm border border-gray-300 transition-colors disabled:opacity-60"
    >
      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 block shrink-0">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
      <span>{disabled ? "Signing in..." : "Sign in with Google"}</span>
    </button>
  );
}

export function SheetsSyncModal({
  transactions,
  derivedData,
  usdIdr,
  displaySymbol,
  onImportTransactions,
  onNotify,
}) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [spreadsheets, setSpreadsheets] = useState([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [sheetTabs, setSheetTabs] = useState([]);
  const [selectedTab, setSelectedTab] = useState("");
  const [newSheetTitle, setNewSheetTitle] = useState("Portfolio Tracker Export");
  const [isBusy, setIsBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (u, accessToken) => {
        setUser(u);
        setToken(accessToken);
      },
      () => {
        setToken(null);
      }
    );
    const existing = getWorkspaceAccessToken();
    if (existing) setToken(existing);
    return () => unsub?.();
  }, []);

  const loadSpreadsheets = async (accessToken) => {
    const activeToken = accessToken || token;
    if (!activeToken) return;
    setIsLoadingFiles(true);
    try {
      const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=20`,
        { headers: { Authorization: `Bearer ${activeToken}` } }
      );
      if (res.status === 401) {
        setToken(null);
        onNotify?.("Google session expired. Please sign in again.", "info");
        return;
      }
      const data = await res.json();
      setSpreadsheets(data?.files || []);
    } catch {
      onNotify?.("Failed to list spreadsheets from Google Drive.", "error");
    } finally {
      setIsLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadSpreadsheets(token);
    }
  }, [token]);

  const handleSelectFile = async (file) => {
    setSelectedFile(file);
    setSheetTabs([]);
    setSelectedTab("");
    if (!token || !file) return;
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${file.id}?fields=sheets(properties(title))`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      const tabs = (data?.sheets || []).map((s) => s.properties?.title).filter(Boolean);
      setSheetTabs(tabs);
      if (tabs.length > 0) setSelectedTab(tabs[0]);
    } catch {
      onNotify?.("Could not load worksheet tabs.", "error");
    }
  };

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    try {
      const result = await signInWithGoogleWorkspace();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
      }
    } catch (err) {
      onNotify?.(err?.message || "Google sign-in failed.", "error");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleWorkspace();
    setUser(null);
    setToken(null);
    setSpreadsheets([]);
    setSelectedFile(null);
  };

  const buildSheetPayload = () => {
    const csv = serializeTransactionsCsv(transactions);
    const txRows = parseCsvRowsTo2D(csv);
    const summaryRows = [
      ["Portfolio Snapshot", new Date().toLocaleString()],
      ["USD/IDR Spot Rate", usdIdr],
      ["Total Equity (IDR)", Math.round(derivedData?.totalEquity || 0)],
      ["Total Equity (Display)", formatCurrency(derivedData?.totalEquity || 0, false, displaySymbol, usdIdr)],
      [],
      ["Symbol", "Name", "Type", "Shares", "Avg Cost (USD)", "Market Price (USD)", "Market Value (USD)", "Unrealized P&L (USD)"],
      ...(derivedData?.rows || []).map((r) => [
        r.symbol,
        r.name,
        r.type,
        r.shares,
        Number((r.avgPrice || 0).toFixed(6)),
        Number((r.lastPriceUSD || 0).toFixed(6)),
        Number((r.marketValueUSD || 0).toFixed(2)),
        Number((r.pnlUSD || 0).toFixed(2)),
      ]),
    ];
    return { txRows, summaryRows };
  };

  const executeCreateNewSheet = async () => {
    if (!token) return;
    setIsBusy(true);
    try {
      const title = newSheetTitle.trim() || `Portfolio Export ${new Date().toISOString().slice(0, 10)}`;
      const createRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          properties: { title },
          sheets: [{ properties: { title: "Transactions" } }, { properties: { title: "Summary" } }],
        }),
      });
      if (!createRes.ok) throw new Error("Failed to create spreadsheet");
      const created = await createRes.json();
      const { txRows, summaryRows } = buildSheetPayload();

      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            valueInputOption: "USER_ENTERED",
            data: [
              { range: "Transactions!A1", values: txRows },
              { range: "Summary!A1", values: summaryRows },
            ],
          }),
        }
      );

      onNotify?.(`Created Google Sheet "${title}" with ${transactions.length} transactions.`, "success");
      loadSpreadsheets(token);
    } catch (err) {
      onNotify?.(err?.message || "Failed to export to Google Sheets.", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const executeOverwriteExistingSheet = async () => {
    if (!token || !selectedFile || !selectedTab) return;
    setIsBusy(true);
    try {
      const { txRows } = buildSheetPayload();
      const escapedTab = `'${selectedTab.replace(/'/g, "''")}'`;

      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${selectedFile.id}/values/${encodeURIComponent(escapedTab)}:clear`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const updateRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${selectedFile.id}/values/${encodeURIComponent(`${escapedTab}!A1`)}?valueInputOption=USER_ENTERED`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ values: txRows }),
        }
      );
      if (!updateRes.ok) throw new Error("Failed to update Google Sheet");

      onNotify?.(`Updated tab "${selectedTab}" in "${selectedFile.name}".`, "success");
    } catch (err) {
      onNotify?.(err?.message || "Failed to update spreadsheet.", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const executeImportFromSheet = async () => {
    if (!token || !selectedFile || !selectedTab) return;
    setIsBusy(true);
    try {
      const escapedTab = `'${selectedTab.replace(/'/g, "''")}'`;
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${selectedFile.id}/values/${encodeURIComponent(escapedTab)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("Failed to read spreadsheet data");
      const data = await res.json();
      const rows = data?.values || [];
      const csvText = rows2DToCsv(rows);
      const parsed = parseTransactionsCsv(csvText);
      onImportTransactions(parsed);
      onNotify?.(`Imported ${parsed.length} transactions from "${selectedFile.name}".`, "success");
    } catch (err) {
      onNotify?.(err?.message || "Invalid spreadsheet format. Ensure header columns match portfolio CSV.", "error");
    } finally {
      setIsBusy(false);
    }
  };

  if (!token) {
    return (
      <div className="space-y-4 py-2">
        <p className="text-sm text-gray-300 leading-relaxed">
          Connect your Google account to export holdings and transaction logs to Google Sheets or import existing sheets from Drive.
        </p>
        <div className="pt-1">
          <GoogleSignInButton onClick={handleSignIn} disabled={isLoggingIn} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900/90 border border-white/10">
        <div className="min-w-0">
          <p className="text-white font-medium truncate">{user?.displayName || "Google Account Connected"}</p>
          <p className="text-xs text-gray-400 truncate">{user?.email || "Authenticated"}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-gray-300 border border-white/10 shrink-0"
        >
          Sign out
        </button>
      </div>

      <div className="space-y-2 p-3.5 rounded-xl bg-zinc-900/70 border border-white/10">
        <h4 className="font-semibold text-white">Create New Google Sheet</h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newSheetTitle}
            onChange={(e) => setNewSheetTitle(e.target.value)}
            aria-label="New Google Sheet title"
            placeholder="Spreadsheet title"
            className="flex-1 rounded-lg bg-zinc-800 border border-zinc-700 px-3 py-2 text-sm text-white outline-none"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={executeCreateNewSheet}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap disabled:opacity-60"
          >
            {isBusy ? "Exporting..." : "Create & Export"}
          </button>
        </div>
      </div>

      <div className="space-y-3 p-3.5 rounded-xl bg-zinc-900/70 border border-white/10">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-white">Existing Spreadsheets in Google Drive</h4>
          <button
            type="button"
            onClick={() => loadSpreadsheets(token)}
            className="text-xs text-emerald-400 hover:text-emerald-300"
          >
            Refresh
          </button>
        </div>

        {isLoadingFiles ? (
          <p className="text-xs text-gray-400 py-3">Loading spreadsheets...</p>
        ) : spreadsheets.length === 0 ? (
          <p className="text-xs text-gray-500 py-3">No Google Sheets found in Drive.</p>
        ) : (
          <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
            {spreadsheets.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => handleSelectFile(file)}
                className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${
                  selectedFile?.id === file.id
                    ? "bg-emerald-950/50 border-emerald-500/50 text-white"
                    : "bg-zinc-800/60 border-white/5 text-gray-300 hover:bg-zinc-800"
                }`}
              >
                <span className="truncate font-medium">{file.name}</span>
                <span className="text-[11px] text-gray-500 shrink-0">
                  {file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : ""}
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedFile && (
          <div className="pt-2 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-2">
              <label htmlFor="sheet-tab-select" className="text-xs text-gray-400 shrink-0">
                Worksheet Tab:
              </label>
              <select
                id="sheet-tab-select"
                value={selectedTab}
                onChange={(e) => setSelectedTab(e.target.value)}
                className="flex-1 rounded-lg bg-zinc-800 border border-zinc-700 px-2.5 py-1.5 text-xs text-white"
              >
                {sheetTabs.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy || !selectedTab}
                onClick={() =>
                  setConfirmAction({
                    title: "Overwrite Google Sheet Tab",
                    message: `Replace all cells in "${selectedTab}" of "${selectedFile.name}" with your current ${transactions.length} transactions?`,
                    confirmLabel: "Overwrite Sheet",
                    destructive: true,
                    onConfirm: async () => {
                      setConfirmAction(null);
                      await executeOverwriteExistingSheet();
                    },
                  })
                }
                className="flex-1 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white text-xs font-semibold disabled:opacity-50"
              >
                Sync / Overwrite Tab
              </button>
              <button
                type="button"
                disabled={isBusy || !selectedTab}
                onClick={() =>
                  setConfirmAction({
                    title: "Import from Google Sheet",
                    message: `Import transactions from "${selectedTab}" in "${selectedFile.name}"? This will replace your current portfolio transaction history.`,
                    confirmLabel: "Import Data",
                    destructive: false,
                    onConfirm: async () => {
                      setConfirmAction(null);
                      await executeImportFromSheet();
                    },
                  })
                }
                className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                Import from Tab
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        destructive={confirmAction?.destructive}
        onConfirm={() => confirmAction?.onConfirm?.()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
