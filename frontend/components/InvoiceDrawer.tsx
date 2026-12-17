"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Copy,
  Check,
  Clock,
  FileText,
  RotateCcw,
} from "lucide-react";
import { api, fmtUsdExact } from "@/lib/api";
import { SPRING_SMOOTH } from "@/components/MotionPrimitives";

interface InvoiceDrawerProps {
  invoiceId: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

export default function InvoiceDrawer({ invoiceId, onClose, onUpdated }: InvoiceDrawerProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!invoiceId) {
      setData(null);
      setNote("");
      return;
    }
    let active = true;
    setLoading(true);
    api
      .invoiceDetail(invoiceId)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invoiceId]);

  const inv = data?.invoice;
  const rc = data?.rate_card;
  const linkedPo = data?.linked_po;
  const history = data?.history || [];

  const handleAction = async (action: string) => {
    if (!invoiceId) return;
    setSubmitting(true);
    try {
      const updated = await api.invoiceAction(invoiceId, action, note);
      setData(updated);
      setNote("");
      onUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const copyMemo = () => {
    if (!inv?.dispute_memo) return;
    navigator.clipboard.writeText(inv.dispute_memo);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const statusBadge = (status: string) => {
    if (status === "DISPUTED")
      return "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30";
    if (status === "APPROVED" || status === "VERIFIED")
      return "bg-[var(--success-soft)] text-[var(--success)] border border-[var(--success)]/30";
    if (status === "ESCALATED")
      return "bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning)]/30";
    return "bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/30";
  };

  return (
    <AnimatePresence>
      {invoiceId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={SPRING_SMOOTH}
            className="w-full max-w-xl h-full overflow-y-auto surface border-l border-[var(--border-hairline)] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 surface border-b border-[var(--border-hairline)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="num text-base font-semibold text-[var(--text-primary)]">{invoiceId}</span>
              {inv && (
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${statusBadge(inv.audit_status)}`}>
                  {inv.audit_status}
                </span>
              )}
            </div>
            {inv && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {inv.carrier_name} · {inv.hub_name} ({inv.region}) · {inv.invoice_date}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading || !inv ? (
          <div className="p-8 text-sm text-[var(--text-muted)]">Loading 3-way match audit detail...</div>
        ) : (
          <div className="p-6 space-y-5 flex-1">
            {/* Defect Banner */}
            <div
              className={`rounded-lg p-3.5 border ${
                inv.defect_type === "CLEAN"
                  ? "bg-[var(--success-soft)] border-[var(--success)]/30"
                  : "bg-[var(--danger-soft)] border-[var(--danger)]/30"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {inv.defect_type === "CLEAN" ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] mt-0.5 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-[var(--danger)] mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                      {inv.defect_type.replaceAll("_", " ")}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{inv.defect_detail}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Flagged Variance</div>
                  <div className="num text-lg font-bold text-[var(--danger)]">{fmtUsdExact(inv.variance_usd)}</div>
                </div>
              </div>
            </div>

            {/* 3-Way Match Table: Contract Rate Card vs. Billed */}
            <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)]">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  3-Way Match: Rate Card vs. Carrier Invoice
                </span>
                <span className="num text-[11px] text-[var(--text-muted)]">
                  {rc ? rc.rate_id : "CONTRACT-MASTER"} · {inv.mode.replaceAll("_", " ")} · {inv.weight_kg} kg
                </span>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <th className="text-left font-medium px-4 py-2">Charge Component</th>
                    <th className="text-right font-medium px-4 py-2">Contracted</th>
                    <th className="text-right font-medium px-4 py-2">Billed</th>
                    <th className="text-right font-medium px-4 py-2">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {[
                    ["Base Freight", inv.contract_base_usd, inv.billed_base_usd],
                    ["Fuel Surcharge", inv.contract_fuel_usd, inv.billed_fuel_usd],
                    ["Accessorials", inv.contract_accessorial_usd, inv.billed_accessorial_usd],
                  ].map(([label, cVal, bVal]) => {
                    const delta = Number(bVal) - Number(cVal);
                    return (
                      <tr key={String(label)}>
                        <td className="px-4 py-2 text-[var(--text-secondary)]">{label}</td>
                        <td className="px-4 py-2 text-right num">{fmtUsdExact(Number(cVal))}</td>
                        <td className="px-4 py-2 text-right num">{fmtUsdExact(Number(bVal))}</td>
                        <td
                          className={`px-4 py-2 text-right num font-medium ${
                            delta > 0.01 ? "text-[var(--danger)]" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {delta > 0.01 ? `+${fmtUsdExact(delta)}` : "$0.00"}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[var(--bg-subtle)] font-semibold">
                    <td className="px-4 py-2.5 text-[var(--text-primary)]">Total Invoice</td>
                    <td className="px-4 py-2.5 text-right num">{fmtUsdExact(inv.contract_total_usd)}</td>
                    <td className="px-4 py-2.5 text-right num">{fmtUsdExact(inv.billed_total_usd)}</td>
                    <td className="px-4 py-2.5 text-right num text-[var(--danger)]">
                      {inv.variance_usd > 0 ? `+${fmtUsdExact(inv.variance_usd)}` : "$0.00"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Linked Shipment & Upstream Order Context */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg p-3.5 subtle-surface space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Shipment & ePOD Check
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Shipment ID</span>
                  <span className="num font-medium">{inv.shipment_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Transit (Act / SLA)</span>
                  <span className="num font-medium">
                    {inv.actual_transit_hours}h / {inv.promised_transit_hours}h
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">ePOD Verified</span>
                  <span className={`font-semibold ${inv.epod_verified ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                    {inv.epod_verified ? "Verified" : "Missing ePOD"}
                  </span>
                </div>
              </div>

              <div className="rounded-lg p-3.5 subtle-surface space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Service Part & Root Cause
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">SKU</span>
                  <span className="num font-medium truncate">{inv.sku}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">SLA Tier</span>
                  <span className="font-medium">{inv.sla_tier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Order Trigger</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {inv.root_cause.replaceAll("_", " ")}
                  </span>
                </div>
              </div>
            </div>

            {/* Linked Late Supplier PO Callout (Root-Cause Traceability!) */}
            {linkedPo && (
              <div className="rounded-lg p-3.5 border border-[var(--warning)]/40 bg-[var(--warning-soft)] text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--warning)]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Upstream Root Cause Traced: Late Supplier PO ({linkedPo.po_id})</span>
                </div>
                <p className="text-[var(--text-secondary)] mt-1">
                  <strong className="text-[var(--text-primary)]">{linkedPo.supplier_name}</strong> delivered{" "}
                  <span className="num font-semibold text-[var(--warning)]">+{linkedPo.lead_time_drift_days} days late</span>{" "}
                  ({linkedPo.actual_lead_days}d actual vs. {linkedPo.promised_lead_days}d promised), depleting local hub stock
                  and forcing this emergency dispatch.
                </p>
              </div>
            )}

            {/* Reviewer Action Box */}
            <div className="rounded-lg p-4 border border-[var(--border-hairline)] space-y-3">
              <label className="block text-xs font-semibold text-[var(--text-primary)]">
                Audit Resolution & Reviewer Note
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional audit note (e.g., cite fuel cap clause 4.2 or request carrier credit memo)..."
                className="w-full rounded-md px-3 py-2 text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  disabled={submitting}
                  onClick={() => handleAction("DISPUTE")}
                  className="px-3.5 py-2 rounded-md text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors disabled:opacity-50"
                >
                  Dispute & Generate Claim Memo
                </button>
                <button
                  disabled={submitting}
                  onClick={() => handleAction("ESCALATE")}
                  className="px-3 py-2 rounded-md text-xs font-medium border border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)] hover:opacity-90 disabled:opacity-50"
                >
                  Escalate to LLP
                </button>
                <button
                  disabled={submitting}
                  onClick={() => handleAction("APPROVE")}
                  className="px-3 py-2 rounded-md text-xs font-medium border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] disabled:opacity-50"
                >
                  Approve Payment
                </button>
                {inv.audit_status !== "OPEN" && (
                  <button
                    disabled={submitting}
                    onClick={() => handleAction("REOPEN")}
                    className="ml-auto inline-flex items-center gap-1 px-2.5 py-2 rounded-md text-xs text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reopen
                  </button>
                )}
              </div>
            </div>

            {/* Generated Carrier Dispute Claim Memo */}
            {inv.dispute_memo && (
              <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Generated Carrier Dispute Claim Memo</span>
                  </div>
                  <button
                    onClick={copyMemo}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium surface hover:bg-[var(--bg-hover)]"
                  >
                    {copied ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
                    {copied ? "Copied" : "Copy Memo"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-[11px] leading-relaxed num text-[var(--text-primary)] bg-[var(--bg-surface)] p-3 rounded border border-[var(--border-hairline)]">
                  {inv.dispute_memo}
                </pre>
              </div>
            )}

            {/* Audit Trail History */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] mb-2">
                <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Invoice Audit Trail</span>
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No manual actions recorded yet; auto-flagged by 3-way match engine.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((h: any) => (
                    <div key={h.log_id} className="rounded-md p-2.5 subtle-surface text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-primary)]">{h.action.replaceAll("_", " ")}</span>
                        <span className="num text-[11px] text-[var(--text-muted)]">{h.timestamp.slice(0, 19).replace("T", " ")}</span>
                      </div>
                      <p className="text-[var(--text-secondary)] mt-0.5">{h.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
