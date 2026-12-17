"use client";

import React, { useEffect, useState } from "react";
import { Search, FileWarning, Cpu, Truck, Factory, X } from "lucide-react";
import { api } from "@/lib/api";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectResult: (item: { type: string; id: string; tab: string }) => void;
}

export default function CommandPalette({ open, onClose, onSelectResult }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setActiveIdx(0);
      return;
    }
    const timer = setTimeout(async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const res = await api.search(query);
        setResults(res.results || []);
        setActiveIdx(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 140);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(results.length - 1, i + 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      }
      if (e.key === "Enter" && results[activeIdx]) {
        e.preventDefault();
        onSelectResult(results[activeIdx]);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, activeIdx, onClose, onSelectResult]);

  if (!open) return null;

  const iconFor = (type: string) => {
    if (type === "INVOICE") return <FileWarning className="w-4 h-4 text-[var(--danger)]" />;
    if (type === "SKU") return <Cpu className="w-4 h-4 text-[var(--accent)]" />;
    if (type === "CARRIER") return <Truck className="w-4 h-4 text-[var(--success)]" />;
    return <Factory className="w-4 h-4 text-[var(--warning)]" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg shadow-2xl overflow-hidden surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to SKU (e.g. NVMe, PSU), Invoice ID (INV-26), Carrier, or Supplier..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
              Try searching <span className="num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">INV-26</span>,{" "}
              <span className="num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">NVMe</span>,{" "}
              <span className="num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">Shenzhen</span>, or{" "}
              <span className="num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">Schenker</span>
            </div>
          ) : loading ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">Searching ledger...</div>
          ) : results.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
              No matching records found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.type}-${item.id}`}
                onClick={() => {
                  onSelectResult(item);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-left transition-colors ${
                  idx === activeIdx ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {iconFor(item.type)}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">{item.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">{item.subtitle}</div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0">
                  {item.type}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · ↵ Open</span>
          <span>ESC to dismiss</span>
        </div>
      </div>
    </div>
  );
}
