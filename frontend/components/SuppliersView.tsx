"use client";

import React from "react";
import { Factory, GitBranch, ExternalLink, AlertTriangle } from "lucide-react";
import { fmtUsd, fmtPct } from "@/lib/api";

interface SuppliersViewProps {
  suppliersData: any;
  expedites: any[];
  selectedRootCause: string;
  selectedSupplierId: string;
  onChangeTraceFilter: (next: { rootCause: string; supplierId: string }) => void;
  onOpenInvoice: (invoiceId: string) => void;
}

export default function SuppliersView({
  suppliersData,
  expedites,
  selectedRootCause,
  selectedSupplierId,
  onChangeTraceFilter,
  onOpenInvoice,
}: SuppliersViewProps) {
  if (!suppliersData) return null;

  const riskPill = (r: string) => {
    if (r === "HIGH") return "bg-[var(--danger-soft)] text-[var(--danger)]";
    if (r === "MEDIUM") return "bg-[var(--warning-soft)] text-[var(--warning)]";
    return "bg-[var(--success-soft)] text-[var(--success)]";
  };

  return (
    <div className="space-y-4">
      {/* Expedite Root-Cause Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {suppliersData.expedite_root_causes.map((rc: any) => {
          const active = selectedRootCause === rc.root_cause;
          return (
            <button
              key={rc.root_cause}
              onClick={() =>
                onChangeTraceFilter({
                  rootCause: active ? "ALL" : rc.root_cause,
                  supplierId: "ALL",
                })
              }
              className={`rounded-lg p-4 text-left transition-all ${
                active
                  ? "bg-[var(--accent-soft)] border border-[var(--accent)]"
                  : "surface hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {rc.root_cause.replaceAll("_", " ")}
                </span>
                <span className="num text-xs font-semibold text-[var(--text-secondary)]">
                  {rc.order_count} expedites
                </span>
              </div>
              <div className="num text-2xl font-bold text-[var(--danger)] mt-1.5">
                {fmtUsd(rc.total_cost_usd, true)}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">
                Freight {fmtUsd(rc.freight_usd, true)} + SLA Penalties {fmtUsd(rc.penalties_usd, true)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Upstream Supplier Lead-Time Scorecard */}
      <div className="bento overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-[var(--accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Upstream Supplier Lead-Time Drift &amp; Downstream Impact
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Click any supplier to trace exact downstream stockouts and emergency air-expedite orders below.
              </p>
            </div>
          </div>
          {(selectedSupplierId !== "ALL" || selectedRootCause !== "ALL") && (
            <button
              onClick={() => onChangeTraceFilter({ rootCause: "ALL", supplierId: "ALL" })}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Reset trace filters
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">Supplier / Region</th>
                <th className="text-center font-medium px-2 py-2.5">Risk</th>
                <th className="text-right font-medium px-3 py-2.5">POs</th>
                <th className="text-right font-medium px-3 py-2.5">Supplier OTIF</th>
                <th className="text-right font-medium px-3 py-2.5">Promised / Actual LT</th>
                <th className="text-right font-medium px-3 py-2.5">Avg Drift</th>
                <th className="text-right font-medium px-3 py-2.5">Triggered Stockouts</th>
                <th className="text-right font-medium px-5 py-2.5">Downstream Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {suppliersData.suppliers.map((s: any) => {
                const active = selectedSupplierId === s.supplier_id;
                return (
                  <tr
                    key={s.supplier_id}
                    onClick={() =>
                      onChangeTraceFilter({
                        rootCause: "SUPPLIER_PO_DELAY",
                        supplierId: active ? "ALL" : s.supplier_id,
                      })
                    }
                    className={`cursor-pointer transition-colors ${
                      active ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">{s.supplier_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {s.region} · {s.tier} · <span className="num">{s.supplier_id}</span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-center">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${riskPill(s.risk_flag)}`}>
                        {s.risk_flag}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right num">{s.total_pos}</td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`num font-semibold ${
                          s.otif_pct < 75 ? "text-[var(--danger)]" : s.otif_pct < 90 ? "text-[var(--warning)]" : "text-[var(--success)]"
                        }`}
                      >
                        {fmtPct(s.otif_pct, 1)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right num">
                      {s.contracted_lead_days}d / <span className="font-semibold">{s.avg_actual_lead_days}d</span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`num font-bold ${
                          s.avg_drift_days >= 4 ? "text-[var(--danger)]" : s.avg_drift_days >= 1.5 ? "text-[var(--warning)]" : "text-[var(--success)]"
                        }`}
                      >
                        {s.avg_drift_days > 0 ? "+" : ""}
                        {s.avg_drift_days}d
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right num font-semibold">{s.triggered_stockouts}</td>
                    <td className="px-5 py-3 text-right num font-bold text-[var(--danger)]">
                      {fmtUsd(s.total_downstream_cost_usd)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* End-to-End Expedite Traceability Table */}
      <div className="bento overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[var(--accent)]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                End-to-End Air Expedite Root-Cause Trace ({expedites.length} shown)
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Links emergency air dispatches directly to upstream late POs and carrier invoices.
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">Order / Date</th>
                <th className="text-left font-medium px-3 py-2.5">Hub &amp; SKU</th>
                <th className="text-left font-medium px-3 py-2.5">Root Cause &amp; Linked PO</th>
                <th className="text-right font-medium px-3 py-2.5">Air Freight</th>
                <th className="text-right font-medium px-3 py-2.5">SLA Penalty</th>
                <th className="text-right font-medium px-5 py-2.5">Carrier Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {expedites.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    No expedited orders match the current trace filter.
                  </td>
                </tr>
              ) : (
                expedites.map((ex: any) => (
                  <tr key={ex.order_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-2.5">
                      <div className="num font-semibold text-[var(--text-primary)]">{ex.order_id}</div>
                      <div className="num text-[11px] text-[var(--text-muted)]">{ex.order_date}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="num font-medium">{ex.sku}</span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded subtle-surface">{ex.hub_id}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{ex.part_name}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[var(--text-primary)]">
                        {ex.root_cause.replaceAll("_", " ")}
                      </div>
                      {ex.linked_po_id ? (
                        <div className="inline-flex items-center gap-1 text-[11px] text-[var(--warning)] mt-0.5">
                          <AlertTriangle className="w-3 h-3" />
                          <span className="num font-semibold">{ex.linked_po_id}</span> · {ex.supplier_name} (
                          <span className="num">+{ex.lead_time_drift_days}d</span>)
                        </div>
                      ) : ex.disruption_tag ? (
                        <div className="text-[11px] text-[var(--danger)] mt-0.5">
                          {ex.disruption_tag.replaceAll("_", " ")}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[var(--text-muted)]">Local FSL stock depleted</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right num font-medium">{fmtUsd(ex.freight_cost_usd)}</td>
                    <td className="px-3 py-2.5 text-right num font-semibold text-[var(--danger)]">
                      {ex.sla_penalty_incurred_usd > 0 ? fmtUsd(ex.sla_penalty_incurred_usd) : "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {ex.invoice_id ? (
                        <button
                          onClick={() => onOpenInvoice(ex.invoice_id)}
                          className="inline-flex items-center gap-1 num font-semibold text-[var(--accent)] hover:underline"
                        >
                          {ex.invoice_id} <ExternalLink className="w-3 h-3" />
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
