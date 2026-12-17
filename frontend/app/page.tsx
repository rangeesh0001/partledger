"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, RotateCcw, Download, Sparkles, Send, ExternalLink } from "lucide-react";
import { api, ScopeParams } from "@/lib/api";
import { SPRING_SNAPPY, SPRING_SMOOTH } from "@/components/MotionPrimitives";
import FloatingAiSidebar, { TabId } from "@/components/FloatingAiSidebar";
import CommandPalette from "@/components/CommandPalette";
import InvoiceDrawer from "@/components/InvoiceDrawer";
import OverviewView from "@/components/OverviewView";
import StockingView from "@/components/StockingView";
import AuditView from "@/components/AuditView";
import SuppliersView from "@/components/SuppliersView";
import AutomationsView from "@/components/AutomationsView";
import IngestExportView from "@/components/IngestExportView";

export default function PartLedgerApp() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [darkMode, setDarkMode] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [topPrompt, setTopPrompt] = useState("");
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [drawerInvoiceId, setDrawerInvoiceId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [scope, setScope] = useState<ScopeParams>({
    region: "ALL",
    hub_id: "ALL",
    window: "12m",
  });

  const [meta, setMeta] = useState<any>(null);
  const [overviewData, setOverviewData] = useState<any>(null);
  const [stockingData, setStockingData] = useState<any>(null);
  const [carriersData, setCarriersData] = useState<any>(null);
  const [invoicesData, setInvoicesData] = useState<any>(null);
  const [suppliersData, setSuppliersData] = useState<any>(null);
  const [expeditesData, setExpeditesData] = useState<any[]>([]);
  const [automationsData, setAutomationsData] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [stockingOpts, setStockingOpts] = useState({
    holdingMult: 1.0,
    airMult: 1.0,
    includeSla: true,
  });

  const [auditFilters, setAuditFilters] = useState({
    defect_type: "FLAGGED",
    audit_status: "ALL",
    carrier_id: "ALL",
    search: "",
  });

  const [traceFilter, setTraceFilter] = useState({
    rootCause: "ALL",
    supplierId: "ALL",
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab") as TabId | null;
    if (t && ["overview", "stocking", "audit", "suppliers", "automations", "ingest"].includes(t)) {
      setActiveTab(t);
    }
    const inv = params.get("invoice");
    if (inv) setDrawerInvoiceId(inv);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAiOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [m, ov, st, ca, inv, sup, exp, auto, logs] = await Promise.all([
        meta ? Promise.resolve(meta) : api.meta(),
        api.overview(scope),
        api.stocking(scope, {
          holding_rate_mult: stockingOpts.holdingMult,
          air_freight_mult: stockingOpts.airMult,
          include_sla_penalty: stockingOpts.includeSla,
        }),
        api.carriers(scope),
        api.invoices(scope, auditFilters),
        api.suppliers(scope),
        api.expedites(scope, traceFilter.rootCause, traceFilter.supplierId),
        api.automations(),
        api.auditTrail(),
      ]);
      if (!meta) setMeta(m);
      setOverviewData(ov);
      setStockingData(st);
      setCarriersData(ca);
      setInvoicesData(inv);
      setSuppliersData(sup);
      setExpeditesData(exp.expedites || []);
      setAutomationsData(auto);
      setAuditLogs(logs.logs || []);
    } finally {
      setLoading(false);
    }
  }, [scope, stockingOpts, auditFilters, traceFilter, meta]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      setScope({ region: "ALL", hub_id: "ALL", window: "12m" });
      setStockingOpts({ holdingMult: 1.0, airMult: 1.0, includeSla: true });
      setAuditFilters({ defect_type: "FLAGGED", audit_status: "ALL", carrier_id: "ALL", search: "" });
      setTraceFilter({ rootCause: "ALL", supplierId: "ALL" });
      setDrawerInvoiceId(null);
      await fetchAll();
      showToast("FY2026 baseline restored cleanly.");
    } finally {
      setResetting(false);
    }
  };

  const handleCmdSelect = (item: { type: string; id: string; tab: string }) => {
    if (item.type === "INVOICE") {
      setActiveTab("audit");
      setDrawerInvoiceId(item.id);
    } else if (item.type === "CARRIER") {
      setActiveTab("audit");
      setAuditFilters((f) => ({ ...f, carrier_id: item.id }));
    } else if (item.type === "SUPPLIER") {
      setActiveTab("suppliers");
      setTraceFilter({ rootCause: "SUPPLIER_PO_DELAY", supplierId: item.id });
    } else {
      setActiveTab("stocking");
    }
  };

  const handleTopPromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topPrompt.trim()) return;
    setQueuedPrompt(topPrompt.trim());
    setTopPrompt("");
  };

  const filteredHubs = (meta?.hubs || []).filter(
    (h: any) => scope.region === "ALL" || h.region === scope.region
  );

  const openAuditCount = invoicesData?.summary?.matching_count ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pl-[92px] pr-5 py-4">
      {/* Floating Pill Sidebar + Slide-Out AI Companion (Video 1) */}
      <FloatingAiSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openAuditCount={openAuditCount}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        scope={scope}
        aiOpen={aiOpen}
        onSetAiOpen={setAiOpen}
        externalPrompt={queuedPrompt}
        onClearExternalPrompt={() => setQueuedPrompt(null)}
        onOpenInvoice={(iid) => setDrawerInvoiceId(iid)}
      />

      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* Top Floating FleetX-Style Header Bar with Center AI Prompt Pill */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Scope Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative inline-flex rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-1 shadow-xs">
              {["ALL", "APAC", "EMEA", "Americas"].map((r) => {
                const active = scope.region === r;
                return (
                  <button
                    key={r}
                    onClick={() => setScope((s) => ({ ...s, region: r, hub_id: "ALL" }))}
                    className={`relative z-10 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      active
                        ? "text-white dark:text-[#111827]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="regionPill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 -z-10 rounded-full bg-[#111827] dark:bg-white"
                      />
                    )}
                    {r === "ALL" ? "Global" : r}
                  </button>
                );
              })}
            </div>

            <select
              value={scope.hub_id}
              onChange={(e) => setScope((s) => ({ ...s, hub_id: e.target.value }))}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none shadow-xs"
            >
              <option value="ALL">All Hubs ({filteredHubs.length})</option>
              {filteredHubs.map((h: any) => (
                <option key={h.hub_id} value={h.hub_id}>
                  {h.hub_id} · {h.hub_name}
                </option>
              ))}
            </select>

            <select
              value={scope.window}
              onChange={(e) => setScope((s) => ({ ...s, window: e.target.value }))}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none shadow-xs"
            >
              <option value="12m">FY 2026 (12M)</option>
              <option value="90d">Q4 2026 (90D)</option>
              <option value="30d">Dec 2026 (30D)</option>
            </select>
          </div>

          {/* Center: FleetX Signature Floating AI Prompt Bar (Video 3) */}
          <form
            onSubmit={handleTopPromptSubmit}
            className="flex-1 min-w-[260px] max-w-md flex items-center gap-2.5 pl-2 pr-2 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_4px_20px_rgba(15,23,42,0.05)] focus-within:border-[var(--accent)] transition-colors"
          >
            <span className="w-7 h-7 rounded-full ai-orb flex items-center justify-center text-white shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <input
              value={topPrompt}
              onChange={(e) => setTopPrompt(e.target.value)}
              placeholder="How can I help you? (e.g. Track INV-26 or worst supplier)"
              className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="w-7 h-7 rounded-full subtle-surface hover:bg-[var(--accent)] hover:text-white flex items-center justify-center text-[var(--text-secondary)] transition-colors shrink-0"
              aria-label="Ask AI"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Right: Live n8n Status Pill + Circular Utility Controls */}
          <div className="flex items-center gap-2">
            <a
              href={automationsData?.n8n_health?.url || "http://127.0.0.1:5678"}
              target="_blank"
              rel="noreferrer"
              title="Open local n8n Workflow Editor & Live Executions"
              className={`hidden xl:inline-flex items-center gap-1.5 px-3 h-9 rounded-full text-[11px] font-bold border transition-all ${
                automationsData?.n8n_health?.connected
                  ? "bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/35 hover:opacity-90"
                  : "subtle-surface text-[var(--text-muted)]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  automationsData?.n8n_health?.connected ? "bg-[var(--success)] animate-pulse" : "bg-[var(--text-muted)]"
                }`}
              />
              <span>{automationsData?.n8n_health?.connected ? "n8n Live :5678" : "n8n Offline"}</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              onClick={() => setCmdOpen(true)}
              title="Quick Search (Ctrl+K)"
              className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-xs hover:border-[var(--accent)] flex items-center justify-center text-[var(--text-secondary)] transition-colors"
              aria-label="Quick search"
            >
              <Search className="w-4 h-4" />
            </button>

            <a
              href={api.excelUrl(scope)}
              download
              title="Download 6-Tab Executive Excel Workbook"
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shadow-[0_6px_16px_var(--accent-glow)] transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Excel Pack</span>
            </a>

            <button
              disabled={resetting}
              onClick={handleResetDemo}
              title="Reset FY2026 Demo State"
              className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-xs hover:border-[var(--accent)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-50 transition-colors"
              aria-label="Reset demo"
            >
              <RotateCcw className={`w-4 h-4 ${resetting ? "animate-spin" : ""}`} />
            </button>
          </div>
        </header>

        {/* Active View Content with Smooth Spring Tab Transitions */}
        <main>
          {loading && !overviewData ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-3 space-y-4">
                <div className="h-16 rounded-2xl subtle-surface animate-pulse" />
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-28 bento animate-pulse" />
                  ))}
                </div>
                <div className="h-60 bento animate-pulse" />
              </div>
              <div className="xl:col-span-6 space-y-4">
                <div className="h-[378px] bento animate-pulse" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-56 bento animate-pulse" />
                  <div className="h-56 bento animate-pulse" />
                </div>
              </div>
              <div className="xl:col-span-3 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-32 bento animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
              >
                {activeTab === "overview" && (
                  <OverviewView
                    data={overviewData}
                    flaggedInvoices={invoicesData?.invoices || []}
                    onNavigateTab={(t) => setActiveTab(t as TabId)}
                    onSelectHub={(hid) => setScope((s) => ({ ...s, hub_id: hid }))}
                    onOpenInvoice={(iid) => setDrawerInvoiceId(iid)}
                  />
                )}
                {activeTab === "stocking" && (
                  <StockingView
                    data={stockingData}
                    holdingMult={stockingOpts.holdingMult}
                    airMult={stockingOpts.airMult}
                    includeSla={stockingOpts.includeSla}
                    onChangeParams={setStockingOpts}
                    onRefresh={() => {
                      fetchAll();
                      showToast("Updated S&OP staging queue.");
                    }}
                  />
                )}
                {activeTab === "audit" && (
                  <AuditView
                    carriersData={carriersData}
                    invoicesData={invoicesData}
                    filters={auditFilters}
                    onChangeFilters={setAuditFilters}
                    onOpenInvoice={(iid) => setDrawerInvoiceId(iid)}
                  />
                )}
                {activeTab === "suppliers" && (
                  <SuppliersView
                    suppliersData={suppliersData}
                    expedites={expeditesData}
                    selectedRootCause={traceFilter.rootCause}
                    selectedSupplierId={traceFilter.supplierId}
                    onChangeTraceFilter={setTraceFilter}
                    onOpenInvoice={(iid) => setDrawerInvoiceId(iid)}
                  />
                )}
                {activeTab === "automations" && (
                  <AutomationsView
                    data={automationsData}
                    onRefresh={() => {
                      fetchAll();
                      showToast("n8n automation state synced.");
                    }}
                  />
                )}
                {activeTab === "ingest" && (
                  <IngestExportView
                    scope={scope}
                    auditLogs={auditLogs}
                    onIngested={() => {
                      fetchAll();
                      showToast("Batch audited & persisted to SQLite.");
                    }}
                    onOpenInvoice={(iid) => setDrawerInvoiceId(iid)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Overlays */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectResult={handleCmdSelect}
      />
      <InvoiceDrawer
        invoiceId={drawerInvoiceId}
        onClose={() => setDrawerInvoiceId(null)}
        onUpdated={() => {
          fetchAll();
          showToast("Invoice audit decision persisted to SQLite.");
        }}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full shadow-lg bg-[#111827] dark:bg-white text-white dark:text-[#111827] text-xs font-semibold">
          {toast}
        </div>
      )}
    </div>
  );
}
