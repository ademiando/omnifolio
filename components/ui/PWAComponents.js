"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "@/lib/usePWAInstall";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-[130] flex items-center gap-2 rounded-lg bg-amber-500/95 px-3 py-1.5 text-xs font-medium text-zinc-950 shadow-lg backdrop-blur-sm"
    >
      <span className="h-2 w-2 rounded-full bg-zinc-950 animate-pulse" />
      <span>Offline Mode — Cached data is being used.</span>
    </div>
  );
}

export function PWARuntime() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const capturePrompt = (e) => {
      e.preventDefault();
      window.__omnifolioDeferredPrompt = e;
    };
    window.addEventListener("beforeinstallprompt", capturePrompt);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
    };
  }, []);

  return <OfflineIndicator />;
}

export function PWAInstallButton({ variant = "compact", className = "", onActionDone }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideMode, setGuideMode] = useState(null);

  if (isInstalled) return null;

  if (variant === "compact" && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onActionDone?.();
      return;
    }
    if (isIOS) {
      setGuideMode("ios");
      return;
    }
    setGuideMode("browser");
  };

  return (
    <>
      {variant === "menu" ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full text-left p-2.5 rounded hover:bg-zinc-700/50 text-emerald-400 font-medium flex items-center gap-2 ${className}`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install App</span>
        </button>
      ) : variant === "drawer" ? (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors ${className}`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install app"
          title="Install App"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Install</span>
        </button>
      )}

      {guideMode && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setGuideMode(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 bg-zinc-900 p-5 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-white">
              {guideMode === "ios" ? "Install on iPhone / iPad" : "Install App"}
            </h3>
            {guideMode === "ios" ? (
              <ol className="mt-3 space-y-1.5 text-sm text-gray-300 list-decimal list-inside">
                <li>
                  Tap the <strong className="text-white">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <p className="mt-3 text-sm text-gray-300 leading-relaxed">
                Open this app directly in its own browser tab (Chrome, Edge, or Safari), then use the browser&apos;s
                address-bar install icon or menu (<strong className="text-white">Install app</strong> /{" "}
                <strong className="text-white">Add to Home Screen</strong>).
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setGuideMode(null);
                onActionDone?.();
              }}
              className="mt-4 w-full rounded-lg bg-zinc-800 py-2 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
