"use client";

import { useEffect } from "react";

const isBrowser = typeof window !== "undefined";

export function Modal({ children, isOpen, onClose, title, size = "2xl", fullViewport = false }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen && isBrowser) {
      const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      document.body.style.paddingRight = `${scrollBarWidth}px`;
      document.addEventListener("keydown", handleKeyDown);
    } else if (isBrowser) {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    }
    return () => {
      if (isBrowser) {
        document.body.style.overflow = "";
        document.body.style.paddingRight = "";
        document.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const sizeClasses = { lg: "max-w-lg", "2xl": "max-w-2xl", "3xl": "max-w-3xl" };

  return (
    <div
      className={`fixed inset-0 bg-black/80 flex items-center justify-center z-[100] transition-opacity duration-200 ${
        fullViewport ? "p-0 overflow-hidden" : "p-4 overflow-y-auto"
      }`}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !fullViewport) onClose();
      }}
    >
      <div
        className={
          fullViewport
            ? "w-full h-[100dvh] bg-zinc-950 flex flex-col relative"
            : `glass-card w-full ${sizeClasses[size] || sizeClasses["2xl"]} max-h-[85vh] flex flex-col my-auto shadow-2xl relative`
        }
        onClick={(e) => e.stopPropagation()}
      >
        {!fullViewport && (
          <div className="flex justify-between items-center p-4 border-b border-white/10 shrink-0 bg-black/30 rounded-t-xl">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="text-gray-400 hover:text-white text-2xl px-2 py-1 leading-none rounded hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              &times;
            </button>
          </div>
        )}
        <div
          className={
            fullViewport
              ? "flex-1 flex flex-col min-h-0 overflow-hidden relative"
              : "p-4 overflow-y-auto flex-1 scrollbar-thin relative"
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function BottomSheet({ isOpen, onClose, children }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen && isBrowser) document.addEventListener("keydown", handleKeyDown);
    return () => {
      if (isBrowser) document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 bg-black/70 z-[100] transition-opacity flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl mx-auto glass-card rounded-t-2xl shadow-lg transition-transform duration-200 translate-y-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto my-3" />
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  isOpen,
  title = "Confirm Action",
  message,
  confirmLabel = "Confirm",
  destructive = false,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;
  return (
    <Modal isOpen={isOpen} onClose={onCancel} title={title} size="lg">
      <div className="space-y-4">
        <p className="text-sm text-gray-300 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-800 text-gray-300 hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors ${
              destructive ? "bg-red-600 hover:bg-red-500" : "bg-emerald-600 hover:bg-emerald-500"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
