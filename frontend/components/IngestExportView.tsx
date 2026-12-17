"use client";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Clock,
  ExternalLink,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { api, fmtUsdExact, ScopeParams } from "@/lib/api";
import { SPRING_BOUNCY, SPRING_SMOOTH, SPRING_SNAPPY } from "@/components/MotionPrimitives";

interface IngestExportViewProps {
  scope: ScopeParams;
  auditLogs: any[];
  onIngested: () => void;
  onOpenInvoice: (invoiceId: string) => void;
}

type UploadStage = "idle" | "dragging" | "docking" | "uploading" | "green_cloud" | "done";

export default function IngestExportView({
  scope,
  auditLogs,
  onIngested,
  onOpenInvoice,
}: IngestExportViewProps) {
  const [stage, setStage] = useState<UploadStage>("idle");
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("FY26_carrier_batch.csv");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runChoreographedUpload = async (csvText: string, name: string) => {
    setError(null);
    setResult(null);
    setFileName(name);

    // Stage 1: Floating CSV card dives into the pill (Video 2 00:01 -> 00:02)
    setStage("docking");
    const apiPromise = api.ingestCsv(csvText, "LIVE_BATCH");
    await new Promise((r) => setTimeout(r, 340));

    // Stage 2: Smooth progress count 0% -> 100% above the pill (Video 2 00:03)
    setStage("uploading");
    for (const pct of [18, 36, 54, 70, 86, 100]) {
      setProgress(pct);
      await new Promise((r) => setTimeout(r, 150));
    }

    try {
      const res = await apiPromise;
      setResult(res);

      // Stage 3: Full-width emerald green cloud morph (Video 2 00:04)
      setStage("green_cloud");
      await new Promise((r) => setTimeout(r, 380));

      // Stage 4: Spring compress into compact ✓ Audited pill + celebratory bubbles (Video 2 00:05-00:06)
      setStage("done");
      onIngested();
    } catch (err: any) {
      setStage("idle");
      setProgress(0);
      setError(err?.message || "CSV audit failed. Verify required columns.");
    }
  };

  const handleSampleDirtyBatch = async () => {
    const sample = await api.sampleDirtyCsv();
    await runChoreographedUpload(sample, "FY26_dirty_carrier_batch.csv");
  };

  const handleSyncGoogleSheet = async () => {
    setError(null);
    setResult(null);
    setFileName("GoogleSheet: Live_Carrier_Invoices");
    setStage("docking");
    const syncPromise = api.syncGoogleSheet();
    await new Promise((r) => setTimeout(r, 340));
    setStage("uploading");
    for (const pct of [22, 46, 70, 88, 100]) {
      setProgress(pct);
      await new Promise((r) => setTimeout(r, 140));
    }
    try {
      const res = await syncPromise;
      setResult(res);
      setStage("green_cloud");
      await new Promise((r) => setTimeout(r, 360));
      setStage("done");
      onIngested();
    } catch (err: any) {
      setStage("idle");
      setProgress(0);
      setError(err?.message || "Google Sheet sync failed.");
    }
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      runChoreographedUpload(String(reader.result || ""), file.name);
    };
    reader.readAsText(file);
  };

  const isGreen = stage === "green_cloud" || stage === "done";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Video 2 Exact Choreography: Upload Animation V2 */}
        <div className="lg:col-span-7 bento p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Carrier Invoice Batch Upload &amp; Live 3-Way Audit
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Drop any carrier CSV or click the sample batch to watch the live 3-way freight audit morph.
              </p>
            </div>
            {stage === "done" && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setStage("idle");
                  setProgress(0);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full subtle-surface hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)]"
              >
                <RotateCcw className="w-3 h-3" /> Reset Pill
              </motion.button>
            )}
          </div>

          {/* Sculpted Upload Stage */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (stage === "idle") setStage("dragging");
            }}
            onDragLeave={() => {
              if (stage === "dragging") setStage("idle");
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`relative rounded-[26px] pt-14 pb-8 px-6 flex flex-col items-center justify-center transition-colors duration-300 border ${
              stage === "dragging"
                ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75"
            }`}
          >
            {/* Floating Tilted CSV Document Card hovering above-left (Exact Video 2 00:00 -> 00:01) */}
            <AnimatePresence>
              {(stage === "idle" || stage === "dragging") && (
                <motion.div
                  initial={{ opacity: 0, y: -12, rotate: -10 }}
                  animate={
                    stage === "dragging"
                      ? { opacity: 1, y: 8, x: -72, rotate: -3, scale: 1.06 }
                      : { opacity: 1, y: [0, -6, 0], x: -92, rotate: -7, scale: 1 }
                  }
                  exit={{ opacity: 0, y: 46, x: -45, rotate: 0, scale: 0.65 }}
                  transition={
                    stage === "idle"
                      ? { y: { duration: 2.8, repeat: Infinity, ease: "easeInOut" }, duration: 0.35 }
                      : SPRING_SNAPPY
                  }
                  className="pointer-events-none absolute top-4 z-20"
                >
                  <div className="w-11 h-14 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_10px_24px_rgba(15,23,42,0.12)] p-1.5 flex flex-col justify-between relative">
                    <div className="space-y-1 pt-0.5">
                      <div className="h-1 w-5 rounded bg-[var(--border-strong)]" />
                      <div className="h-1 w-7 rounded bg-[var(--border-hairline)]" />
                      <div className="h-1 w-6 rounded bg-[var(--border-hairline)]" />
                    </div>
                    <span className="text-[8px] font-extrabold tracking-wider text-center py-0.5 rounded bg-[#FF5A36] text-white">
                      CSV
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live Percentage Readout Above Pill (Video 2 00:03) */}
            <div className="h-6 mb-2 flex items-center justify-center">
              <AnimatePresence mode="wait">
                {stage === "uploading" && (
                  <motion.span
                    key="pct"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="num text-xs font-bold text-[#D97706]"
                  >
                    {progress}%
                  </motion.span>
                )}
                {stage === "dragging" && (
                  <motion.span
                    key="drop"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-xs font-semibold text-[var(--accent)]"
                  >
                    Release CSV to audit against rate cards
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            {/* Morphing Main Pill Button (Video 2 00:00 -> 00:06) */}
            <div className="relative flex items-center justify-center">
              {/* Celebratory Burst Bubbles on Success (Video 2 00:06) */}
              {stage === "done" && (
                <>
                  {[
                    { dx: 18, dy: -22, size: 10, color: "#16A34A", delay: 0.04 },
                    { dx: 34, dy: -10, size: 7, color: "#4ADE80", delay: 0.1 },
                    { dx: 8, dy: -32, size: 6, color: "#86EFAC", delay: 0.15 },
                    { dx: -16, dy: -26, size: 7, color: "#FF5A36", delay: 0.08 },
                  ].map((b, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, scale: 0.2, x: 0, y: 0 }}
                      animate={{ opacity: [0, 1, 0], scale: [0.3, 1.15, 0.7], x: b.dx, y: b.dy }}
                      transition={{ duration: 0.95, delay: b.delay, ease: "easeOut" }}
                      style={{ width: b.size, height: b.size, backgroundColor: b.color }}
                      className="pointer-events-none absolute top-0 right-4 rounded-full"
                    />
                  ))}
                </>
              )}

              <motion.button
                layout
                type="button"
                whileHover={stage === "idle" ? { y: -2, scale: 1.02 } : undefined}
                whileTap={stage === "idle" ? { scale: 0.97 } : undefined}
                onClick={() => {
                  if (stage === "idle" || stage === "done") fileInputRef.current?.click();
                }}
                animate={{
                  width: stage === "done" ? 214 : stage === "green_cloud" ? 290 : 316,
                  backgroundColor: isGreen ? "#16A34A" : "var(--bg-surface)",
                }}
                transition={SPRING_BOUNCY}
                className={`relative h-[58px] overflow-hidden flex items-center justify-center rounded-full cursor-pointer ${
                  isGreen
                    ? "text-white shadow-[0_14px_30px_rgba(22,163,74,0.36)] border border-[#15803D]"
                    : stage === "dragging"
                    ? "border-2 border-dashed border-[var(--accent)] shadow-[0_10px_28px_rgba(255,90,54,0.16)]"
                    : "border border-[var(--border-hairline)] shadow-[0_10px_26px_rgba(15,23,42,0.07)]"
                }`}
              >
                {/* Animated Progress Fill Sweep */}
                {stage === "uploading" && (
                  <motion.span
                    initial={{ width: "0%" }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.16, ease: "linear" }}
                    className="absolute inset-y-0 left-0 bg-[#FF5A36]/12 pointer-events-none"
                  />
                )}

                <AnimatePresence mode="wait">
                  {stage === "done" ? (
                    <motion.span
                      key="done-content"
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={SPRING_SNAPPY}
                      className="relative z-10 flex items-center gap-2 text-sm font-bold tracking-tight"
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="3">
                        <motion.path
                          d="M5 13l4 4L19 7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.36, ease: "easeOut" }}
                        />
                      </svg>
                      <span>Audited · {result?.flagged_count ?? 0} Flagged</span>
                    </motion.span>
                  ) : stage === "green_cloud" ? (
                    <motion.span
                      key="cloud-content"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={SPRING_SNAPPY}
                      className="relative z-10 flex items-center justify-center"
                    >
                      <UploadCloud className="w-6 h-6 text-white" />
                    </motion.span>
                  ) : stage === "docking" || stage === "uploading" ? (
                    <motion.span
                      key="file-content"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      transition={SPRING_SNAPPY}
                      className="relative z-10 flex items-center gap-3 px-4"
                    >
                      <span className="w-8 h-9 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-strong)] flex flex-col items-center justify-end pb-0.5 shrink-0">
                        <span className="text-[7px] font-extrabold px-1 rounded bg-[#FF5A36] text-white">CSV</span>
                      </span>
                      <span className="num text-xs font-semibold text-[var(--text-primary)] truncate max-w-[205px]">
                        {fileName}
                      </span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="idle-content"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="relative z-10 flex items-center gap-3.5 px-4"
                    >
                      <span className="w-9 h-9 rounded-full subtle-surface flex items-center justify-center text-[var(--text-primary)]">
                        <UploadCloud className="w-4 h-4" />
                      </span>
                      <span className="h-5 w-px bg-[var(--border-hairline)]" />
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        Drop CSV file to audit
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFile(e.target.files?.[0])}
                className="hidden"
              />
            </div>

            {/* 1-Click Live Google Sheet Sync + Sample Batch Triggers */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.96 }}
                disabled={stage === "docking" || stage === "uploading" || stage === "green_cloud"}
                onClick={handleSyncGoogleSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold shadow-[0_6px_18px_rgba(22,163,74,0.3)] disabled:opacity-50 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Sync Live Google Sheet → n8n WF-01
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.96 }}
                disabled={stage === "docking" || stage === "uploading" || stage === "green_cloud"}
                onClick={handleSampleDirtyBatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shadow-[0_6px_18px_var(--accent-glow)] disabled:opacity-50 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Run Dirty Batch Demo (6)
              </motion.button>

              <a
                href="https://docs.google.com/spreadsheets/d/1_c58pBMpupZCBDvfczL8Lk7LlU89vHrb1WEj5dgJBO0/edit"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full subtle-surface hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Open Google Sheet <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="mt-3 text-[11px] text-[var(--text-muted)] text-center">
              3-Way Match: Contract Rate-Card Cap · Duplicate Shipment ID · Unauthorized Accessorials · ePOD Check
            </div>
          </div>

          {error && (
            <div className="rounded-2xl p-3.5 bg-[var(--danger-soft)] border border-[var(--danger)]/30 text-xs text-[var(--danger)] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Animated Results Reveal */}
          <AnimatePresence>
            {result && stage === "done" && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING_SMOOTH}
                className="rounded-2xl border border-[var(--border-hairline)] overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <span>
                      Batch {result.batch_id}: {result.processed_count} bills ·{" "}
                      <span className="text-[var(--danger)]">{result.flagged_count} flagged</span> ·{" "}
                      <span className="text-[var(--success)]">{result.clean_count} clean</span>
                    </span>
                    {result.n8n_execution_id && (
                      <span className="num text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                        n8n Exec #{result.n8n_execution_id}
                      </span>
                    )}
                  </span>
                  <span className="num font-bold text-[var(--danger)]">
                    +{fmtUsdExact(result.total_flagged_usd)} caught
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                      <th className="text-left px-4 py-2 font-medium">Invoice</th>
                      <th className="text-left px-3 py-2 font-medium">Audit Finding</th>
                      <th className="text-right px-3 py-2 font-medium">Variance</th>
                      <th className="text-right px-4 py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {result.rows.map((r: any, idx: number) => (
                      <motion.tr
                        key={r.invoice_id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        className="hover:bg-[var(--bg-hover)]"
                      >
                        <td className="px-4 py-2.5 num font-semibold">{r.invoice_id}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              r.defect_type === "CLEAN"
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : "bg-[var(--danger-soft)] text-[var(--danger)]"
                            }`}
                          >
                            {r.defect_type.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right num font-semibold">
                          {r.variance_usd > 0 ? `+${fmtUsdExact(r.variance_usd)}` : "$0.00"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => onOpenInvoice(r.invoice_id)}
                            className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline font-semibold"
                          >
                            Inspect <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* CFO Excel / Power BI Workbook Export Card */}
        <div className="lg:col-span-5 bento p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-[var(--success-soft)] text-[var(--success)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Executive Finance &amp; Power BI Pack
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Scoped to <span className="num font-semibold">{scope.region}</span> ·{" "}
                  <span className="num font-semibold">{scope.hub_id}</span> ·{" "}
                  <span className="num font-semibold">{scope.window.toUpperCase()}</span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl subtle-surface p-4 text-xs space-y-2.5">
              <div className="font-semibold text-[var(--text-primary)]">6 Formula-Driven Sheets Ready for Power BI:</div>
              <ul className="space-y-2 text-[var(--text-secondary)]">
                <li>1. <span className="num font-semibold text-[var(--text-primary)]">Executive_Summary</span> — Cost-to-Serve Waterfall (`=SUM`), Budget Variance, Turns/DIO</li>
                <li>2. <span className="num font-semibold text-[var(--text-primary)]">Stocking_Optimization</span> — SKU-Hub Turns, Air Expedite Savings &amp; Staged S&amp;OP</li>
                <li>3. <span className="num font-semibold text-[var(--text-primary)]">Freight_Invoice_Audit</span> — Flagged Carrier Bills with live `=MAX(0, Billed-Contract)`</li>
                <li>4. <span className="num font-semibold text-[var(--text-primary)]">LSP_Carrier_Scorecard</span> — Carrier QBR Grades, OTIF, Billing Accuracy &amp; ePOD</li>
                <li>5. <span className="num font-semibold text-[var(--text-primary)]">Supplier_Root_Cause</span> — Vendor Lead-Time Drift &amp; Downstream Expedite Cost</li>
                <li>6. <span className="num font-semibold text-[var(--text-primary)]">Audit_Trail_Log</span> — Immutable log of every dispute, approval &amp; S&amp;OP action</li>
              </ul>
            </div>
          </div>

          <motion.a
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            href={api.excelUrl(scope)}
            download
            className="w-full py-3 px-4 rounded-full text-xs font-bold bg-[#111827] dark:bg-white text-white dark:text-[#111827] text-center inline-flex items-center justify-center gap-2 shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Executive Excel Workbook (.xlsx)
          </motion.a>
        </div>
      </div>

      {/* Immutable Audit Trail Ledger */}
      <div className="bento overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Immutable Corporate Compliance &amp; Audit Trail ({auditLogs.length} entries)
            </h3>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] num">SQLite WAL · Persistent</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">Timestamp (UTC)</th>
                <th className="text-left font-medium px-3 py-2.5">Entity</th>
                <th className="text-left font-medium px-3 py-2.5">Action</th>
                <th className="text-right font-medium px-3 py-2.5">Financial Impact</th>
                <th className="text-left font-medium px-5 py-2.5">Audit Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {auditLogs.map((lg: any) => (
                <tr key={lg.log_id} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-5 py-2.5 num text-[11px] text-[var(--text-muted)]">
                    {lg.timestamp.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full subtle-surface mr-1.5">
                      {lg.entity_type}
                    </span>
                    <span className="num font-semibold text-[var(--text-primary)]">{lg.entity_id}</span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                    {lg.action.replaceAll("_", " ")}
                  </td>
                  <td className="px-3 py-2.5 text-right num font-bold text-[var(--accent)]">
                    {lg.financial_impact_usd !== 0 ? fmtUsdExact(lg.financial_impact_usd) : "—"}
                  </td>
                  <td className="px-5 py-2.5 text-[var(--text-secondary)]">{lg.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
