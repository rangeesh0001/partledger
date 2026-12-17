"use client";

import React, { useState } from "react";
import { SlidersHorizontal, CheckCircle2, PlusCircle, MinusCircle, Layers } from "lucide-react";
import { api, fmtUsd, fmtPct } from "@/lib/api";

interface StockingViewProps {
  data: any;
  holdingMult: number;
  airMult: number;
  includeSla: boolean;
  onChangeParams: (next: { holdingMult: number; airMult: number; includeSla: boolean }) => void;
  onRefresh: () => void;
}

export default function StockingView({
  data,
  holdingMult,
  airMult,
  includeSla,
  onChangeParams,
  onRefresh,
}: StockingViewProps) {
  const [filterAction, setFilterAction] = useState<string>("ACTIONABLE");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (!data) return null;
  const s = data.summary;

  const list =
    filterAction === "ALL"
      ? data.all_items
      : filterAction === "STAGED"
      ? data.recommendations.filter((x: any) => x.is_staged)
      : filterAction === "ACTIONABLE"
      ? data.recommendations
      : data.recommendations.filter((x: any) => x.action === filterAction);

  const handleToggleStage = async (item: any) => {
    const k = `${item.hub_id}-${item.sku}`;
    setBusyKey(k);
    try {
      await api.stageStocking(item.hub_id, item.sku, !item.is_staged, item.rationale);
      onRefresh();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bento p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Identified Annual Savings
          </div>
          <div className="num text-2xl font-bold text-[var(--success)] mt-1.5">
            {fmtUsd(s.total_identified_annual_savings_usd)}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            {fmtUsd(s.transport_expedite_savings_usd, true)} expedite +{" "}
            {fmtUsd(s.carrying_reduction_savings_usd, true)} carrying
          </div>
        </div>

        <div className="bento p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Net Working Capital Impact
          </div>
          <div className="num text-2xl font-bold text-[var(--accent)] mt-1.5">
            {s.net_working_capital_impact_usd < 0 ? "-" : "+"}
            {fmtUsd(Math.abs(s.net_working_capital_impact_usd))}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Freed {fmtUsd(s.working_capital_freed_usd, true)} vs. Needed {fmtUsd(s.working_capital_required_usd, true)}
          </div>
        </div>

        <div className="bento p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Actionable SKU-Hub Pairs
          </div>
          <div className="num text-2xl font-bold text-[var(--text-primary)] mt-1.5">
            {s.add_buffer_opportunities + s.reduce_excess_opportunities}
            <span className="text-sm font-normal text-[var(--text-muted)]"> / {s.total_sku_hub_pairs}</span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            {s.add_buffer_opportunities} Add FSL Buffer · {s.reduce_excess_opportunities} Trim Excess
          </div>
        </div>

        <div className="bento p-4 border-l-4 border-l-[var(--accent)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Staged for S&amp;OP Sign-Off
            </span>
            <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
          </div>
          <div className="num text-2xl font-bold text-[var(--accent)] mt-1.5">
            {fmtUsd(s.staged_savings_usd)}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            {s.staged_count} decision(s) staged · WC delta{" "}
            <span className="num font-medium">
              {s.staged_wc_delta_usd >= 0 ? "+" : ""}
              {fmtUsd(s.staged_wc_delta_usd, true)}
            </span>
          </div>
        </div>
      </div>

      {/* Live What-If Sensitivity Bar */}
      <div className="bento p-4 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
          <span>Live Cost Sensitivity Controls</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <label className="flex items-center gap-2.5">
            <span className="text-[var(--text-secondary)]">Air Expedite Rate</span>
            <input
              type="range"
              min={0.7}
              max={1.6}
              step={0.05}
              value={airMult}
              onChange={(e) =>
                onChangeParams({ holdingMult, airMult: Number(e.target.value), includeSla })
              }
              className="w-28 accent-[var(--accent)]"
            />
            <span className="num font-semibold w-10 text-right">{airMult.toFixed(2)}x</span>
          </label>

          <label className="flex items-center gap-2.5">
            <span className="text-[var(--text-secondary)]">Holding Cost Rate</span>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={holdingMult}
              onChange={(e) =>
                onChangeParams({ holdingMult: Number(e.target.value), airMult, includeSla })
              }
              className="w-28 accent-[var(--accent)]"
            />
            <span className="num font-semibold w-10 text-right">{holdingMult.toFixed(2)}x</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSla}
              onChange={(e) =>
                onChangeParams({ holdingMult, airMult, includeSla: e.target.checked })
              }
              className="rounded accent-[var(--accent)]"
            />
            <span className="text-[var(--text-secondary)]">Include SLA Penalties</span>
          </label>
        </div>
      </div>

      {/* Stocking Decision Queue Table */}
      <div className="bento overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Service Parts Stocking vs. Air-Expedite Recommendations
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Stage decisions to project combined Cost-to-Serve and Working Capital impact on the Executive Overview.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {[
              ["ACTIONABLE", "Actionable"],
              ["ADD_FSL_BUFFER", "Add Buffer"],
              ["REDUCE_EXCESS_STOCK", "Trim Excess"],
              ["STAGED", `Staged (${s.staged_count})`],
              ["ALL", "All SKUs"],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilterAction(id)}
                className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                  filterAction === id
                    ? "bg-[var(--accent)] text-white"
                    : "subtle-surface text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <th className="text-left font-medium px-5 py-2.5">SKU / Part &amp; Hub</th>
                <th className="text-center font-medium px-2 py-2.5">ABC-VED</th>
                <th className="text-right font-medium px-3 py-2.5">Turns / DIO</th>
                <th className="text-right font-medium px-3 py-2.5">SLA %</th>
                <th className="text-right font-medium px-3 py-2.5">Expedites</th>
                <th className="text-left font-medium px-3 py-2.5">Recommendation</th>
                <th className="text-right font-medium px-3 py-2.5">Net Savings/Yr</th>
                <th className="text-right font-medium px-5 py-2.5">S&amp;OP Queue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    No recommendations match this filter.
                  </td>
                </tr>
              ) : (
                list.map((item: any) => {
                  const key = `${item.hub_id}-${item.sku}`;
                  const isAdd = item.action === "ADD_FSL_BUFFER";
                  const isReduce = item.action === "REDUCE_EXCESS_STOCK";
                  return (
                    <tr key={key} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="num font-semibold text-[var(--text-primary)]">{item.sku}</span>
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                            {item.hub_id}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{item.part_name}</div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.rationale}</div>
                      </td>
                      <td className="px-2 py-3 text-center">
                        <span className="num text-[11px] font-semibold px-1.5 py-0.5 rounded subtle-surface">
                          {item.abc_ved}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="num font-medium">{item.inventory_turns}x</div>
                        <div className="num text-[11px] text-[var(--text-muted)]">{item.dio_days}d</div>
                      </td>
                      <td className="px-3 py-3 text-right num">{fmtPct(item.sla_pct, 1)}</td>
                      <td className="px-3 py-3 text-right">
                        <div className={`num font-semibold ${item.expedite_count > 0 ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}`}>
                          {item.expedite_count}
                        </div>
                        <div className="num text-[11px] text-[var(--text-muted)]">
                          {fmtUsd(item.air_expedite_cost_usd, true)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {isAdd ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                            <PlusCircle className="w-3 h-3" /> +{item.recommended_delta_qty} Local FSL
                          </span>
                        ) : isReduce ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--success-soft)] text-[var(--success)]">
                            <MinusCircle className="w-3 h-3" /> {item.recommended_delta_qty} Trim Excess
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">Balanced</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="num font-bold text-[var(--success)]">
                          {item.net_annual_savings_usd > 0 ? fmtUsd(item.net_annual_savings_usd) : "—"}
                        </div>
                        {item.working_capital_delta_usd !== 0 && (
                          <div className="num text-[11px] text-[var(--text-muted)]">
                            WC {item.working_capital_delta_usd > 0 ? "+" : ""}
                            {fmtUsd(item.working_capital_delta_usd, true)}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {item.action !== "HOLD_OPTIMAL" ? (
                          <button
                            disabled={busyKey === key}
                            onClick={() => handleToggleStage(item)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                              item.is_staged
                                ? "bg-[var(--success-soft)] text-[var(--success)] border border-[var(--success)]/40"
                                : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white"
                            }`}
                          >
                            {item.is_staged ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" /> Staged
                              </>
                            ) : (
                              "Stage S&OP"
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
