"use client";

import React from "react";
import { Search, ShieldAlert, Truck, ExternalLink } from "lucide-react";
import { fmtUsd, fmtUsdExact, fmtPct } from "@/lib/api";

interface AuditViewProps {
  carriersData: any;
  invoicesData: any;
  filters: { defect_type: string; audit_status: string; carrier_id: string; search: string };
  onChangeFilters: (next: { defect_type: string; audit_status: string; carrier_id: string; search: string }) => void;
  onOpenInvoice: (invoiceId: string) => void;
}

export default function AuditView({
  carriersData,
  invoicesData,
  filters,
  onChangeFilters,
  onOpenInvoice,
}: AuditViewProps) {
  if (!carriersData || !invoicesData) return null;

  const gradeStyle = (g: string) => {
    if (g === "A") return "bg-[var(--success-soft)] text-[var(--success)]";
    if (g === "B") return "bg-[var(--accent-soft)] text-[var(--accent)]";
    return "bg-[var(--danger-soft)] text-[var(--danger)]";
  };

  const statusPill = (st: string) => {
    if (st === "DISPUTED") return "bg-[var(--accent-soft)] text-[var(--accent)]";
    if (st === "APPROVED" || st === "VERIFIED") return "bg-[var(--success-soft)] text-[var(--success)]";
    if (st === "ESCALATED") return "bg-[var(--warning-soft)] text-[var(--warning)]";
    return "bg-[var(--danger-soft)] text-[var(--danger)]";
  };

  return (
    <div className="space-y-4">
      {/* LSP Carrier QBR Scorecard */}
      <div className="bento overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[var(--accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                LSP / 3PL Carrier QBR Scorecard
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Click any carrier to filter its flagged invoices below · Lane reallocation opportunity:{" "}
                <span className="num font-semibold text-[var(--success)]">
                  {fmtUsd(carriersData.lane_reallocation_savings_usd)}/yr
                </span>
              </p>
            </div>
          </div>
          {filters.carrier_id !== "ALL" && (
            <button
              onClick={() => onChangeFilters({ ...filters, carrier_id: "ALL" })}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Clear carrier filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">Carrier / Tier</th>
                <th className="text-center font-medium px-2 py-2.5">Grade</th>
                <th className="text-right font-medium px-3 py-2.5">Shipments</th>
                <th className="text-right font-medium px-3 py-2.5">OTIF (vs. Target)</th>
                <th className="text-right font-medium px-3 py-2.5">Billing Acc.</th>
                <th className="text-right font-medium px-3 py-2.5">ePOD %</th>
                <th className="text-right font-medium px-3 py-2.5">Total Billed</th>
                <th className="text-right font-medium px-5 py-2.5">Flagged Leakage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {carriersData.carriers.map((c: any) => {
                const selected = filters.carrier_id === c.carrier_id;
                return (
                  <tr
                    key={c.carrier_id}
                    onClick={() =>
                      onChangeFilters({
                        ...filters,
                        carrier_id: selected ? "ALL" : c.carrier_id,
                      })
                    }
                    className={`cursor-pointer transition-colors ${
                      selected ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">{c.carrier_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{c.service_tier}</div>
                    </td>
                    <td className="px-2 py-3 text-center">
                      <span className={`num text-xs font-bold px-2 py-0.5 rounded ${gradeStyle(c.grade)}`}>
                        {c.grade} ({c.qbr_score})
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right num">{c.shipments.toLocaleString()}</td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`num font-semibold ${
                          c.otif_pct < c.otif_target_pct ? "text-[var(--danger)]" : "text-[var(--success)]"
                        }`}
                      >
                        {fmtPct(c.otif_pct, 1)}
                      </span>
                      <span className="num text-[11px] text-[var(--text-muted)]"> / {c.otif_target_pct}%</span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`num font-semibold ${
                          c.billing_accuracy_pct < c.billing_target_pct
                            ? "text-[var(--danger)]"
                            : "text-[var(--success)]"
                        }`}
                      >
                        {fmtPct(c.billing_accuracy_pct, 1)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right num">{fmtPct(c.epod_pct, 1)}</td>
                    <td className="px-3 py-3 text-right num">{fmtUsd(c.total_billed_usd, true)}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="num font-bold text-[var(--danger)]">{fmtUsd(c.total_leakage_usd)}</div>
                      {c.disputed_usd > 0 && (
                        <div className="num text-[11px] text-[var(--accent)]">{fmtUsd(c.disputed_usd)} disputed</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Defect Class Quick Filter Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {carriersData.defect_breakdown.map((d: any) => {
          const active = filters.defect_type === d.defect_type;
          return (
            <button
              key={d.defect_type}
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  defect_type: active ? "FLAGGED" : d.defect_type,
                })
              }
              className={`rounded-lg p-3.5 text-left transition-all ${
                active
                  ? "bg-[var(--accent-soft)] border border-[var(--accent)]"
                  : "surface hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {d.defect_type.replaceAll("_", " ")}
              </div>
              <div className="flex items-baseline justify-between mt-1.5">
                <span className="num text-lg font-bold text-[var(--danger)]">{fmtUsd(d.variance_usd)}</span>
                <span className="num text-xs text-[var(--text-secondary)]">{d.count} bills</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Actionable Freight Audit Inbox */}
      <div className="bento overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--danger)]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Freight Invoice Audit Inbox ({invoicesData.summary.matching_count} matching)
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Open variance:{" "}
                <span className="num font-semibold text-[var(--danger)]">
                  {fmtUsd(invoicesData.summary.open_variance_usd)}
                </span>{" "}
                · Disputed:{" "}
                <span className="num font-semibold text-[var(--accent)]">
                  {fmtUsd(invoicesData.summary.disputed_variance_usd)}
                </span>{" "}
                · Click any row to inspect &amp; dispute
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={filters.search}
                onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
                placeholder="Search INV / SHP / Carrier..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-md subtle-surface text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] w-48"
              />
            </div>

            <select
              value={filters.audit_status}
              onChange={(e) => onChangeFilters({ ...filters, audit_status: e.target.value })}
              className="px-2.5 py-1.5 text-xs rounded-md subtle-surface text-[var(--text-primary)] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open Only</option>
              <option value="DISPUTED">Disputed</option>
              <option value="ESCALATED">Escalated</option>
              <option value="APPROVED">Approved</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">Invoice / Shipment</th>
                <th className="text-left font-medium px-3 py-2.5">Carrier &amp; Hub</th>
                <th className="text-left font-medium px-3 py-2.5">Defect Class</th>
                <th className="text-right font-medium px-3 py-2.5">Contracted</th>
                <th className="text-right font-medium px-3 py-2.5">Billed</th>
                <th className="text-right font-medium px-3 py-2.5">Variance</th>
                <th className="text-center font-medium px-3 py-2.5">Status</th>
                <th className="text-right font-medium px-5 py-2.5">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {invoicesData.invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    No invoices match the current filter.
                  </td>
                </tr>
              ) : (
                invoicesData.invoices.map((inv: any) => (
                  <tr
                    key={inv.invoice_id}
                    onClick={() => onOpenInvoice(inv.invoice_id)}
                    className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-2.5">
                      <div className="num font-semibold text-[var(--text-primary)]">{inv.invoice_id}</div>
                      <div className="num text-[11px] text-[var(--text-muted)]">
                        {inv.shipment_id} · {inv.invoice_date}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[var(--text-primary)]">{inv.carrier_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {inv.hub_id} · {inv.mode.replaceAll("_", " ")}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[var(--text-primary)]">
                        {inv.defect_type.replaceAll("_", " ")}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate max-w-[240px]">
                        {inv.defect_detail}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right num">{fmtUsdExact(inv.contract_total_usd)}</td>
                    <td className="px-3 py-2.5 text-right num">{fmtUsdExact(inv.billed_total_usd)}</td>
                    <td className="px-3 py-2.5 text-right num font-bold text-[var(--danger)]">
                      +{fmtUsdExact(inv.variance_usd)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusPill(inv.audit_status)}`}>
                        {inv.audit_status}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <span className="inline-flex items-center gap-1 text-[var(--accent)] font-medium">
                        Inspect <ExternalLink className="w-3 h-3" />
                      </span>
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
