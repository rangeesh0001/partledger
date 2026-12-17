"""Core analytics, stocking optimization, 3-way freight audit, and Excel export engines."""
from __future__ import annotations

import csv
import io
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from .database import get_connection
from .seed_db import MONTHS_2026, seed_database


def _resolve_months(window: str | None) -> list[str]:
    if window == "30d":
        return MONTHS_2026[-1:]
    if window == "90d":
        return MONTHS_2026[-3:]
    return MONTHS_2026


def _scope_clause(
    region: str | None,
    hub_id: str | None,
    months: list[str],
    alias: str = "",
) -> tuple[str, list[Any]]:
    pfx = f"{alias}." if alias else ""
    clauses = []
    params: list[Any] = []
    if months:
        ph = ",".join("?" for _ in months)
        clauses.append(f"{pfx}month IN ({ph})")
        params.extend(months)
    if region and region != "ALL":
        clauses.append(f"{pfx}region = ?")
        params.append(region)
    if hub_id and hub_id != "ALL":
        clauses.append(f"{pfx}hub_id = ?")
        params.append(hub_id)
    where = " AND ".join(clauses) if clauses else "1=1"
    return where, params


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def get_filters_meta(conn: sqlite3.Connection) -> dict[str, Any]:
    hubs = [dict(r) for r in conn.execute("SELECT * FROM regional_hubs ORDER BY region, hub_id")]
    carriers = [dict(r) for r in conn.execute("SELECT * FROM carriers ORDER BY carrier_name")]
    suppliers = [dict(r) for r in conn.execute("SELECT * FROM suppliers ORDER BY supplier_name")]
    return {
        "regions": ["ALL", "APAC", "EMEA", "Americas"],
        "hubs": hubs,
        "carriers": carriers,
        "suppliers": suppliers,
        "windows": [
            {"id": "12m", "label": "FY 2026 (12M)"},
            {"id": "90d", "label": "Q4 2026 (90D)"},
            {"id": "30d", "label": "Dec 2026 (30D)"},
        ],
    }


def get_overview(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    window: str = "12m",
) -> dict[str, Any]:
    months = _resolve_months(window)
    month_scale = len(months) / 12.0

    # Budget scoped to hubs
    hub_where = []
    hub_params: list[Any] = []
    if region and region != "ALL":
        hub_where.append("region = ?")
        hub_params.append(region)
    if hub_id and hub_id != "ALL":
        hub_where.append("hub_id = ?")
        hub_params.append(hub_id)
    hub_sql = " AND ".join(hub_where) if hub_where else "1=1"
    hubs_rows = conn.execute(f"SELECT * FROM regional_hubs WHERE {hub_sql}", hub_params).fetchall()
    total_budget = round(sum(r["annual_budget_usd"] for r in hubs_rows) * month_scale, 2)

    # Inventory snapshots (join regional_hubs for region filter)
    ph_m = ",".join("?" for _ in months)
    inv_clauses = [f"s.month IN ({ph_m})"]
    inv_params: list[Any] = list(months)
    if region and region != "ALL":
        inv_clauses.append("h.region = ?")
        inv_params.append(region)
    if hub_id and hub_id != "ALL":
        inv_clauses.append("s.hub_id = ?")
        inv_params.append(hub_id)
    inv_where = " AND ".join(inv_clauses)

    inv_agg = conn.execute(
        f"""
        SELECT
            COALESCE(SUM(s.carrying_cost_usd), 0) AS carrying_cost,
            COALESCE(SUM(s.monthly_cogs_usd), 0) AS period_cogs,
            COALESCE(SUM(s.avg_inventory_value_usd) / NULLIF(COUNT(DISTINCT s.month), 0), 0) AS avg_inv_value
        FROM inventory_snapshots s
        JOIN regional_hubs h ON h.hub_id = s.hub_id
        WHERE {inv_where}
        """,
        inv_params,
    ).fetchone()

    carrying_cost = round(float(inv_agg["carrying_cost"]), 2)
    period_cogs = float(inv_agg["period_cogs"])
    avg_inv_val = float(inv_agg["avg_inv_value"])
    annualized_cogs = period_cogs / month_scale if month_scale > 0 else 0.0
    inv_turns = round(annualized_cogs / avg_inv_val, 2) if avg_inv_val > 0 else 0.0
    dio_days = round(365.0 / inv_turns, 1) if inv_turns > 0 else 0.0

    # Service orders (SLA, expedites, penalties)
    so_where, so_params = _scope_clause(region, hub_id, months)
    so_agg = conn.execute(
        f"""
        SELECT
            COUNT(*) AS total_orders,
            COALESCE(SUM(sla_met), 0) AS sla_met_count,
            COALESCE(SUM(CASE WHEN fulfillment_mode = 'AIR_EXPEDITE' THEN 1 ELSE 0 END), 0) AS expedite_count,
            COALESCE(SUM(CASE WHEN root_cause = 'SUPPLIER_PO_DELAY' THEN 1 ELSE 0 END), 0) AS po_delay_stockouts,
            COALESCE(SUM(sla_penalty_incurred_usd), 0) AS sla_penalties
        FROM service_orders
        WHERE {so_where}
        """,
        so_params,
    ).fetchone()

    total_orders = int(so_agg["total_orders"])
    sla_pct = round(100.0 * int(so_agg["sla_met_count"]) / total_orders, 2) if total_orders else 100.0
    sla_penalties = round(float(so_agg["sla_penalties"]), 2)

    # Shipments & Invoices (Standard freight, Air expedite freight, Billing leakage, OTIF)
    si_where, si_params = _scope_clause(region, hub_id, months)
    si_agg = conn.execute(
        f"""
        SELECT
            COUNT(*) AS total_invoices,
            COALESCE(SUM(CASE WHEN defect_type != 'DUPLICATE_INVOICE' THEN 1 ELSE 0 END), 0) AS unique_shipments,
            COALESCE(SUM(CASE WHEN defect_type != 'DUPLICATE_INVOICE' AND otif_met = 1 THEN 1 ELSE 0 END), 0) AS otif_ok,
            COALESCE(SUM(CASE WHEN mode != 'AIR_EXPEDITE' THEN contract_total_usd ELSE 0 END), 0) AS std_freight_contract,
            COALESCE(SUM(CASE WHEN mode = 'AIR_EXPEDITE' THEN contract_total_usd ELSE 0 END), 0) AS air_expedite_contract,
            COALESCE(SUM(billed_total_usd), 0) AS total_billed_freight,
            COALESCE(SUM(CASE WHEN defect_type != 'CLEAN' THEN 1 ELSE 0 END), 0) AS defective_invoices,
            COALESCE(SUM(variance_usd), 0) AS total_leakage,
            COALESCE(SUM(CASE WHEN audit_status = 'DISPUTED' THEN variance_usd ELSE 0 END), 0) AS disputed_recovery,
            COALESCE(SUM(CASE WHEN audit_status = 'OPEN' AND defect_type != 'CLEAN' THEN variance_usd ELSE 0 END), 0) AS open_leakage
        FROM shipments_invoices
        WHERE {si_where}
        """,
        si_params,
    ).fetchone()

    std_freight = round(float(si_agg["std_freight_contract"]), 2)
    air_expedite_freight = round(float(si_agg["air_expedite_contract"]), 2)
    billing_leakage = round(float(si_agg["total_leakage"]), 2)
    disputed_recovery = round(float(si_agg["disputed_recovery"]), 2)
    open_leakage = round(float(si_agg["open_leakage"]), 2)
    unique_ships = int(si_agg["unique_shipments"])
    otif_pct = round(100.0 * int(si_agg["otif_ok"]) / unique_ships, 2) if unique_ships else 100.0
    total_invoices = int(si_agg["total_invoices"])
    defect_rate_pct = round(100.0 * int(si_agg["defective_invoices"]) / total_invoices, 2) if total_invoices else 0.0
    total_billed_freight = round(float(si_agg["total_billed_freight"]), 2)
    leakage_pct_of_freight = round(100.0 * billing_leakage / total_billed_freight, 2) if total_billed_freight else 0.0

    # Staged S&OP Stocking savings (scaled to selected window)
    st_clauses = ["d.status = 'STAGED'"]
    st_params: list[Any] = []
    if region and region != "ALL":
        st_clauses.append("h.region = ?")
        st_params.append(region)
    if hub_id and hub_id != "ALL":
        st_clauses.append("d.hub_id = ?")
        st_params.append(hub_id)
    st_where = " AND ".join(st_clauses)
    st_agg = conn.execute(
        f"""
        SELECT
            COUNT(*) AS staged_count,
            COALESCE(SUM(d.projected_annual_savings_usd), 0) AS annual_savings,
            COALESCE(SUM(d.working_capital_delta_usd), 0) AS wc_delta
        FROM staged_stocking_decisions d
        JOIN regional_hubs h ON h.hub_id = d.hub_id
        WHERE {st_where}
        """,
        st_params,
    ).fetchone()

    staged_annual_savings = round(float(st_agg["annual_savings"]), 2)
    staged_period_savings = round(staged_annual_savings * month_scale, 2)
    staged_wc_delta = round(float(st_agg["wc_delta"]), 2)

    total_actual_cts = round(
        carrying_cost + std_freight + air_expedite_freight + billing_leakage + sla_penalties, 2
    )
    budget_var = round(total_actual_cts - total_budget, 2)
    budget_var_pct = round(100.0 * budget_var / total_budget, 2) if total_budget else 0.0
    projected_cts = round(max(0.0, total_actual_cts - disputed_recovery - staged_period_savings), 2)

    # Waterfall breakdown
    waterfall = [
        {"key": "carrying", "label": "Inventory Carrying", "amount": carrying_cost, "kind": "base", "drill_tab": "stocking"},
        {"key": "std_freight", "label": "Standard Freight", "amount": std_freight, "kind": "base", "drill_tab": "audit"},
        {"key": "air_expedite", "label": "Air Expedite", "amount": air_expedite_freight, "kind": "avoidable", "drill_tab": "trace"},
        {"key": "billing_leakage", "label": "Billing Leakage", "amount": billing_leakage, "kind": "avoidable", "drill_tab": "audit"},
        {"key": "sla_penalties", "label": "SLA Penalties", "amount": sla_penalties, "kind": "avoidable", "drill_tab": "trace"},
        {"key": "actual_total", "label": "Actual Cost-to-Serve", "amount": total_actual_cts, "kind": "total", "drill_tab": None},
        {"key": "projected_total", "label": "Post-Action Projected", "amount": projected_cts, "kind": "projected", "drill_tab": None},
    ]

    # Monthly trend
    trend = []
    for m_str in months:
        m_inv = conn.execute(
            f"""
            SELECT COALESCE(SUM(s.carrying_cost_usd), 0) AS c
            FROM inventory_snapshots s
            JOIN regional_hubs h ON h.hub_id = s.hub_id
            WHERE s.month = ? {'AND h.region = ?' if region != 'ALL' else ''} {'AND s.hub_id = ?' if hub_id != 'ALL' else ''}
            """,
            [m_str] + ([region] if region != "ALL" else []) + ([hub_id] if hub_id != "ALL" else []),
        ).fetchone()["c"]
        m_where, m_params = _scope_clause(region, hub_id, [m_str])
        m_si = conn.execute(
            f"""
            SELECT
                COALESCE(SUM(CASE WHEN mode != 'AIR_EXPEDITE' THEN contract_total_usd ELSE 0 END), 0) AS sf,
                COALESCE(SUM(CASE WHEN mode = 'AIR_EXPEDITE' THEN contract_total_usd ELSE 0 END), 0) AS af,
                COALESCE(SUM(variance_usd), 0) AS lk
            FROM shipments_invoices WHERE {m_where}
            """,
            m_params,
        ).fetchone()
        m_so = conn.execute(
            f"""
            SELECT
                COALESCE(SUM(sla_penalty_incurred_usd), 0) AS pen,
                COUNT(*) AS cnt,
                COALESCE(SUM(sla_met), 0) AS met
            FROM service_orders WHERE {m_where}
            """,
            m_params,
        ).fetchone()
        trend.append({
            "month": m_str,
            "label": datetime.strptime(m_str, "%Y-%m").strftime("%b"),
            "carrying": round(float(m_inv), 2),
            "std_freight": round(float(m_si["sf"]), 2),
            "air_expedite": round(float(m_si["af"]), 2),
            "leakage": round(float(m_si["lk"]), 2),
            "sla_penalties": round(float(m_so["pen"]), 2),
            "sla_pct": round(100.0 * m_so["met"] / m_so["cnt"], 1) if m_so["cnt"] else 100.0,
            "disruption": "APAC Typhoon" if m_str == "2026-05" else ("EMEA Customs" if m_str == "2026-10" else None),
        })

    # Hub summary cards
    hub_cards = []
    for h in hubs_rows:
        hid = h["hub_id"]
        hw_so, hp_so = _scope_clause("ALL", hid, months)
        hs_so = conn.execute(
            f"""
            SELECT COUNT(*) AS cnt, COALESCE(SUM(sla_met), 0) AS met,
                   COALESCE(SUM(CASE WHEN fulfillment_mode='AIR_EXPEDITE' THEN 1 ELSE 0 END), 0) AS exp,
                   COALESCE(SUM(sla_penalty_incurred_usd), 0) AS pen
            FROM service_orders WHERE {hw_so}
            """,
            hp_so,
        ).fetchone()
        hs_si = conn.execute(
            f"""
            SELECT COALESCE(SUM(contract_total_usd), 0) AS fr, COALESCE(SUM(variance_usd), 0) AS lk
            FROM shipments_invoices WHERE {hw_so}
            """,
            hp_so,
        ).fetchone()
        hs_inv = conn.execute(
            f"""
            SELECT COALESCE(SUM(carrying_cost_usd), 0) AS cc,
                   COALESCE(SUM(monthly_cogs_usd), 0) AS cogs,
                   COALESCE(SUM(avg_inventory_value_usd) / NULLIF(COUNT(DISTINCT month), 0), 0) AS aiv
            FROM inventory_snapshots WHERE hub_id = ? AND month IN ({ph_m})
            """,
            [hid] + list(months),
        ).fetchone()
        h_cts = round(float(hs_inv["cc"]) + float(hs_si["fr"]) + float(hs_si["lk"]) + float(hs_so["pen"]), 2)
        h_bud = round(h["annual_budget_usd"] * month_scale, 2)
        h_turns = round((float(hs_inv["cogs"]) / month_scale) / float(hs_inv["aiv"]), 2) if hs_inv["aiv"] else 0.0
        hub_cards.append({
            "hub_id": hid,
            "hub_name": h["hub_name"],
            "region": h["region"],
            "timezone": h["timezone"],
            "hub_type": h["hub_type"],
            "actual_cts_usd": h_cts,
            "budget_usd": h_bud,
            "variance_pct": round(100.0 * (h_cts - h_bud) / h_bud, 1) if h_bud else 0.0,
            "sla_pct": round(100.0 * hs_so["met"] / hs_so["cnt"], 1) if hs_so["cnt"] else 100.0,
            "expedite_count": int(hs_so["exp"]),
            "inventory_turns": h_turns,
            "leakage_usd": round(float(hs_si["lk"]), 2),
        })

    # Prioritized Weekly Exception Feed (top actionable items across Audit, Stocking, Suppliers)
    exceptions = []
    top_inv_rows = conn.execute(
        f"""
        SELECT i.invoice_id, i.carrier_id, c.carrier_name, i.hub_id, i.defect_type, i.variance_usd, i.audit_status, i.invoice_date
        FROM shipments_invoices i
        JOIN carriers c ON c.carrier_id = i.carrier_id
        WHERE {si_where.replace('month', 'i.month').replace('region', 'i.region').replace('hub_id', 'i.hub_id')}
          AND i.defect_type != 'CLEAN' AND i.audit_status = 'OPEN'
        ORDER BY i.variance_usd DESC LIMIT 4
        """,
        si_params,
    ).fetchall()
    for r in top_inv_rows:
        exceptions.append({
            "id": r["invoice_id"],
            "category": "FREIGHT_AUDIT",
            "severity": "HIGH" if r["variance_usd"] >= 250 else "MEDIUM",
            "title": f"{r['invoice_id']} · {r['defect_type'].replace('_', ' ').title()}",
            "subtitle": f"{r['carrier_name']} ({r['hub_id']}) · {r['invoice_date']}",
            "impact_usd": round(float(r["variance_usd"]), 2),
            "target_tab": "audit",
            "entity_id": r["invoice_id"],
        })

    # Top supplier delay root-cause alert
    top_sup = conn.execute(
        """
        SELECT p.supplier_id, s.supplier_name, COUNT(DISTINCT o.order_id) AS exp_orders,
               COALESCE(SUM(o.sla_penalty_incurred_usd), 0) AS pen,
               AVG(p.lead_time_drift_days) AS avg_drift
        FROM service_orders o
        JOIN purchase_orders p ON p.po_id = o.linked_po_id
        JOIN suppliers s ON s.supplier_id = p.supplier_id
        WHERE o.root_cause = 'SUPPLIER_PO_DELAY'
        GROUP BY p.supplier_id, s.supplier_name
        ORDER BY exp_orders DESC LIMIT 2
        """
    ).fetchall()
    for r in top_sup:
        exceptions.append({
            "id": r["supplier_id"],
            "category": "SUPPLIER_DELAY",
            "severity": "HIGH",
            "title": f"{r['supplier_name']} · +{r['avg_drift']:.1f}d avg PO drift",
            "subtitle": f"Triggered {r['exp_orders']} stockout air-expedites",
            "impact_usd": round(float(r["pen"]), 2),
            "target_tab": "suppliers",
            "entity_id": r["supplier_id"],
        })

    exceptions.sort(key=lambda x: x["impact_usd"], reverse=True)

    return {
        "kpis": {
            "total_cost_to_serve_usd": total_actual_cts,
            "budget_usd": total_budget,
            "budget_variance_usd": budget_var,
            "budget_variance_pct": budget_var_pct,
            "projected_cost_to_serve_usd": projected_cts,
            "inventory_turns": inv_turns,
            "dio_days": dio_days,
            "avg_inventory_value_usd": round(avg_inv_val, 2),
            "global_sla_adherence_pct": sla_pct,
            "carrier_otif_pct": otif_pct,
            "total_orders": total_orders,
            "expedite_orders": int(so_agg["expedite_count"]),
            "po_delay_stockouts": int(so_agg["po_delay_stockouts"]),
            "total_billed_freight_usd": total_billed_freight,
            "billing_leakage_usd": billing_leakage,
            "leakage_pct_of_freight": leakage_pct_of_freight,
            "audit_defect_rate_pct": defect_rate_pct,
            "disputed_recovery_usd": disputed_recovery,
            "open_leakage_usd": open_leakage,
            "staged_stocking_count": int(st_agg["staged_count"]),
            "staged_annual_savings_usd": staged_annual_savings,
            "staged_working_capital_delta_usd": staged_wc_delta,
        },
        "waterfall": waterfall,
        "monthly_trend": trend,
        "hubs": hub_cards,
        "exceptions": exceptions[:6],
    }


def get_stocking_analysis(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    holding_rate_mult: float = 1.0,
    air_freight_mult: float = 1.0,
    include_sla_penalty: bool = True,
) -> dict[str, Any]:
    """Compute SKU x Hub Inventory Turns, DIO, and Holding vs. Air-Expedite optimization."""
    clauses = ["1=1"]
    params: list[Any] = []
    if region and region != "ALL":
        clauses.append("h.region = ?")
        params.append(region)
    if hub_id and hub_id != "ALL":
        clauses.append("s.hub_id = ?")
        params.append(hub_id)
    where_sql = " AND ".join(clauses)

    rows = conn.execute(
        f"""
        SELECT
            s.hub_id,
            h.hub_name,
            h.region,
            s.sku,
            p.part_name,
            p.category,
            p.unit_cost_usd,
            p.abc_class,
            p.ved_class,
            p.sla_tier,
            p.holding_cost_rate,
            p.sla_penalty_usd,
            AVG(s.on_hand_qty) AS avg_on_hand,
            MAX(s.target_stock_qty) AS target_stock,
            SUM(s.monthly_demand_qty) AS annual_demand,
            SUM(s.monthly_cogs_usd) AS annual_cogs,
            AVG(s.avg_inventory_value_usd) AS avg_inv_value,
            SUM(s.carrying_cost_usd) AS annual_carrying_cost
        FROM inventory_snapshots s
        JOIN regional_hubs h ON h.hub_id = s.hub_id
        JOIN parts_master p ON p.sku = s.sku
        WHERE {where_sql}
        GROUP BY s.hub_id, s.sku
        """,
        params,
    ).fetchall()

    # Expedite stats per hub x sku
    exp_rows = conn.execute(
        """
        SELECT
            o.hub_id,
            o.sku,
            COUNT(*) AS total_orders,
            SUM(o.sla_met) AS sla_met_cnt,
            SUM(CASE WHEN o.fulfillment_mode = 'AIR_EXPEDITE' THEN 1 ELSE 0 END) AS expedite_cnt,
            SUM(CASE WHEN o.fulfillment_mode = 'AIR_EXPEDITE' AND o.root_cause != 'SUPPLIER_PO_DELAY' THEN 1 ELSE 0 END) AS stocking_fixable_exp,
            SUM(CASE WHEN o.root_cause = 'SUPPLIER_PO_DELAY' THEN 1 ELSE 0 END) AS po_delay_cnt,
            SUM(o.sla_penalty_incurred_usd) AS sla_penalties,
            COALESCE(SUM(CASE WHEN o.fulfillment_mode = 'AIR_EXPEDITE' THEN i.contract_total_usd ELSE 0 END), 0) AS air_freight_cost
        FROM service_orders o
        LEFT JOIN shipments_invoices i ON i.order_id = o.order_id AND i.defect_type != 'DUPLICATE_INVOICE'
        GROUP BY o.hub_id, o.sku
        """
    ).fetchall()
    exp_map = {(r["hub_id"], r["sku"]): dict(r) for r in exp_rows}

    staged_rows = conn.execute("SELECT * FROM staged_stocking_decisions WHERE status = 'STAGED'").fetchall()
    staged_map = {(r["hub_id"], r["sku"]): dict(r) for r in staged_rows}

    items = []
    total_add_savings = 0.0
    total_reduce_savings = 0.0
    total_wc_freed = 0.0
    total_wc_needed = 0.0
    staged_savings_total = 0.0
    staged_wc_total = 0.0

    for r in rows:
        key = (r["hub_id"], r["sku"])
        ex = exp_map.get(key, {})
        unit_cost = float(r["unit_cost_usd"])
        eff_hold_rate = float(r["holding_cost_rate"]) * holding_rate_mult
        annual_cogs = float(r["annual_cogs"])
        avg_inv_val = float(r["avg_inv_value"])
        turns = round(annual_cogs / avg_inv_val, 2) if avg_inv_val > 0 else 0.0
        dio = round(365.0 / turns, 1) if turns > 0 else 0.0

        tot_ord = int(ex.get("total_orders", 0))
        sla_pct = round(100.0 * int(ex.get("sla_met_cnt", 0)) / tot_ord, 1) if tot_ord else 100.0
        exp_cnt = int(ex.get("expedite_cnt", 0))
        fixable_exp = int(ex.get("stocking_fixable_exp", 0))
        po_delay_cnt = int(ex.get("po_delay_cnt", 0))
        air_cost = float(ex.get("air_freight_cost", 0.0)) * air_freight_mult
        sla_pen = float(ex.get("sla_penalties", 0.0)) if include_sla_penalty else 0.0

        # Evaluate stocking optimization trade-off
        avg_air_per_ship = (air_cost / exp_cnt) if exp_cnt > 0 else 0.0
        std_courier_est = 68.0
        # Avoidable premium per prevented expedite (air - standard courier + expected avoided SLA penalty)
        avg_pen_per_exp = (sla_pen / exp_cnt) if (exp_cnt > 0 and include_sla_penalty) else 0.0

        action = "HOLD_OPTIMAL"
        rec_delta_qty = 0
        net_savings = 0.0
        wc_delta = 0.0
        rationale = "Stock buffer aligns with service demand and expedite exposure."

        if fixable_exp >= 4:
            # Determine optimal additional local FSL buffer units (1 to 4 units)
            best_net = 0.0
            best_q = 0
            for q_add in (1, 2, 3, 4):
                # Diminishing capture curve for additional FSL units
                capture_frac = min(0.85, 0.42 + 0.16 * (q_add - 1))
                avoided_exps = fixable_exp * capture_frac
                gross_avoided = avoided_exps * max(0.0, avg_air_per_ship - std_courier_est + 0.7 * avg_pen_per_exp)
                incr_hold = q_add * unit_cost * eff_hold_rate
                net = gross_avoided - incr_hold
                if net > best_net:
                    best_net = net
                    best_q = q_add
            if best_net >= 1200.0 and best_q > 0:
                action = "ADD_FSL_BUFFER"
                rec_delta_qty = best_q
                net_savings = round(best_net, 2)
                wc_delta = round(best_q * unit_cost, 2)
                total_add_savings += net_savings
                total_wc_needed += wc_delta
                rationale = (
                    f"Stock +{best_q} unit(s) at {r['hub_id']} (+${best_q*unit_cost*eff_hold_rate:,.0f}/yr carry) "
                    f"to eliminate ~{int(round(fixable_exp * min(0.85, 0.42 + 0.16*(best_q-1))))} emergency air expedites."
                )

        if action == "HOLD_OPTIMAL" and turns < 2.0 and r["avg_on_hand"] >= 7 and exp_cnt == 0:
            # Overstocked slow mover -> trim excess buffer down toward 4-5 units
            trim_qty = max(2, int(round(r["avg_on_hand"] - 5)))
            carry_saved = round(trim_qty * unit_cost * eff_hold_rate, 2)
            wc_freed = round(-trim_qty * unit_cost, 2)
            if carry_saved >= 800.0:
                action = "REDUCE_EXCESS_STOCK"
                rec_delta_qty = -trim_qty
                net_savings = carry_saved
                wc_delta = wc_freed
                total_reduce_savings += carry_saved
                total_wc_freed += abs(wc_freed)
                rationale = (
                    f"Low turns ({turns}x, {dio:.0f}d DIO) with zero expedites; "
                    f"rebalance -{trim_qty} units to free ${abs(wc_freed):,.0f} working capital."
                )

        st = staged_map.get(key)
        is_staged = st is not None
        if is_staged:
            staged_savings_total += net_savings
            staged_wc_total += wc_delta

        items.append({
            "hub_id": r["hub_id"],
            "hub_name": r["hub_name"],
            "region": r["region"],
            "sku": r["sku"],
            "part_name": r["part_name"],
            "category": r["category"],
            "abc_ved": f"{r['abc_class']}-{r['ved_class']}",
            "sla_tier": r["sla_tier"],
            "unit_cost_usd": unit_cost,
            "avg_on_hand": round(float(r["avg_on_hand"]), 1),
            "annual_demand": int(r["annual_demand"]),
            "inventory_turns": turns,
            "dio_days": dio,
            "sla_pct": sla_pct,
            "expedite_count": exp_cnt,
            "po_delay_count": po_delay_cnt,
            "air_expedite_cost_usd": round(air_cost, 2),
            "sla_penalties_usd": round(sla_pen, 2),
            "carrying_cost_usd": round(float(r["annual_carrying_cost"]) * holding_rate_mult, 2),
            "action": action,
            "recommended_delta_qty": rec_delta_qty,
            "net_annual_savings_usd": net_savings,
            "working_capital_delta_usd": wc_delta,
            "rationale": rationale,
            "is_staged": is_staged,
        })

    items.sort(key=lambda x: x["net_annual_savings_usd"], reverse=True)
    actionable = [x for x in items if x["action"] != "HOLD_OPTIMAL"]

    return {
        "summary": {
            "total_sku_hub_pairs": len(items),
            "add_buffer_opportunities": sum(1 for x in items if x["action"] == "ADD_FSL_BUFFER"),
            "reduce_excess_opportunities": sum(1 for x in items if x["action"] == "REDUCE_EXCESS_STOCK"),
            "total_identified_annual_savings_usd": round(total_add_savings + total_reduce_savings, 2),
            "transport_expedite_savings_usd": round(total_add_savings, 2),
            "carrying_reduction_savings_usd": round(total_reduce_savings, 2),
            "working_capital_freed_usd": round(total_wc_freed, 2),
            "working_capital_required_usd": round(total_wc_needed, 2),
            "net_working_capital_impact_usd": round(total_wc_needed - total_wc_freed, 2),
            "staged_count": sum(1 for x in items if x["is_staged"]),
            "staged_savings_usd": round(staged_savings_total, 2),
            "staged_wc_delta_usd": round(staged_wc_total, 2),
        },
        "recommendations": actionable,
        "all_items": items[:60],
    }


def toggle_stage_stocking(
    conn: sqlite3.Connection,
    hub_id: str,
    sku: str,
    stage: bool,
    note: str = "",
) -> dict[str, Any]:
    analysis = get_stocking_analysis(conn, region="ALL", hub_id=hub_id)
    match = next((x for x in analysis["all_items"] if x["hub_id"] == hub_id and x["sku"] == sku), None)
    if not match:
        raise ValueError(f"SKU {sku} at {hub_id} not found.")

    dec_id = f"SOP-{hub_id}-{sku}"
    ts = _now_iso()
    if stage:
        conn.execute(
            """
            INSERT INTO staged_stocking_decisions
                (decision_id, hub_id, sku, recommended_delta_qty, projected_annual_savings_usd, working_capital_delta_usd, status, staged_at, note)
            VALUES (?,?,?,?,?,?,?,?,?)
            ON CONFLICT(hub_id, sku) DO UPDATE SET
                recommended_delta_qty=excluded.recommended_delta_qty,
                projected_annual_savings_usd=excluded.projected_annual_savings_usd,
                working_capital_delta_usd=excluded.working_capital_delta_usd,
                status='STAGED',
                staged_at=excluded.staged_at,
                note=excluded.note
            """,
            (
                dec_id,
                hub_id,
                sku,
                match["recommended_delta_qty"],
                match["net_annual_savings_usd"],
                match["working_capital_delta_usd"],
                "STAGED",
                ts,
                note or match["rationale"],
            ),
        )
        conn.execute(
            "INSERT INTO audit_trail (timestamp, entity_type, entity_id, action, previous_status, new_status, financial_impact_usd, note) VALUES (?,?,?,?,?,?,?,?)",
            (
                ts,
                "STOCKING_SOP",
                dec_id,
                "STAGED_FOR_SOP",
                "UNSTAGED",
                "STAGED",
                match["net_annual_savings_usd"],
                f"Staged {match['action']} ({match['recommended_delta_qty']:+d} units) for {sku} @ {hub_id}.",
            ),
        )
    else:
        conn.execute("DELETE FROM staged_stocking_decisions WHERE hub_id = ? AND sku = ?", (hub_id, sku))
        conn.execute(
            "INSERT INTO audit_trail (timestamp, entity_type, entity_id, action, previous_status, new_status, financial_impact_usd, note) VALUES (?,?,?,?,?,?,?,?)",
            (
                ts,
                "STOCKING_SOP",
                dec_id,
                "UNSTAGED_FROM_SOP",
                "STAGED",
                "UNSTAGED",
                -match["net_annual_savings_usd"],
                f"Removed {sku} @ {hub_id} from S&OP staging queue.",
            ),
        )
    conn.commit()
    return {"decision_id": dec_id, "hub_id": hub_id, "sku": sku, "is_staged": stage, "net_annual_savings_usd": match["net_annual_savings_usd"]}


def get_carrier_scorecards(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    window: str = "12m",
) -> dict[str, Any]:
    months = _resolve_months(window)
    where, params = _scope_clause(region, hub_id, months, alias="i")

    rows = conn.execute(
        f"""
        SELECT
            c.carrier_id,
            c.carrier_name,
            c.service_tier,
            c.contract_otif_target,
            c.contract_billing_acc_target,
            COUNT(*) AS total_invoices,
            SUM(CASE WHEN i.defect_type != 'DUPLICATE_INVOICE' THEN 1 ELSE 0 END) AS shipments,
            SUM(CASE WHEN i.defect_type != 'DUPLICATE_INVOICE' AND i.otif_met = 1 THEN 1 ELSE 0 END) AS otif_ok,
            SUM(CASE WHEN i.defect_type != 'DUPLICATE_INVOICE' AND i.epod_verified = 1 THEN 1 ELSE 0 END) AS epod_ok,
            SUM(CASE WHEN i.defect_type = 'CLEAN' THEN 1 ELSE 0 END) AS clean_invoices,
            AVG(CASE WHEN i.defect_type != 'DUPLICATE_INVOICE' THEN i.actual_transit_hours - i.promised_transit_hours END) AS avg_transit_var_hrs,
            COALESCE(SUM(i.billed_total_usd), 0) AS total_billed_usd,
            COALESCE(SUM(i.contract_total_usd), 0) AS total_contract_usd,
            COALESCE(SUM(i.variance_usd), 0) AS total_leakage_usd,
            COALESCE(SUM(CASE WHEN i.audit_status = 'DISPUTED' THEN i.variance_usd ELSE 0 END), 0) AS disputed_usd
        FROM carriers c
        LEFT JOIN shipments_invoices i ON i.carrier_id = c.carrier_id AND {where}
        GROUP BY c.carrier_id
        ORDER BY total_billed_usd DESC
        """,
        params,
    ).fetchall()

    cards = []
    for r in rows:
        ships = int(r["shipments"] or 0)
        invs = int(r["total_invoices"] or 0)
        otif = round(100.0 * int(r["otif_ok"] or 0) / ships, 2) if ships else 0.0
        epod = round(100.0 * int(r["epod_ok"] or 0) / ships, 2) if ships else 0.0
        bill_acc = round(100.0 * int(r["clean_invoices"] or 0) / invs, 2) if invs else 0.0
        otif_tgt = round(float(r["contract_otif_target"]) * 100.0, 1)
        bill_tgt = round(float(r["contract_billing_acc_target"]) * 100.0, 1)
        # Composite QBR Score (45% OTIF, 35% Billing Accuracy, 20% ePOD)
        qbr_score = round(0.45 * otif + 0.35 * bill_acc + 0.20 * epod, 1)
        tier_grade = "A" if qbr_score >= 95.5 else ("B" if qbr_score >= 91.5 else "C")
        cards.append({
            "carrier_id": r["carrier_id"],
            "carrier_name": r["carrier_name"],
            "service_tier": r["service_tier"],
            "shipments": ships,
            "total_invoices": invs,
            "otif_pct": otif,
            "otif_target_pct": otif_tgt,
            "epod_pct": epod,
            "billing_accuracy_pct": bill_acc,
            "billing_target_pct": bill_tgt,
            "avg_transit_variance_hrs": round(float(r["avg_transit_var_hrs"] or 0.0), 2),
            "total_billed_usd": round(float(r["total_billed_usd"] or 0.0), 2),
            "total_leakage_usd": round(float(r["total_leakage_usd"] or 0.0), 2),
            "disputed_usd": round(float(r["disputed_usd"] or 0.0), 2),
            "qbr_score": qbr_score,
            "grade": tier_grade,
        })

    # Lane reallocation opportunity: shifting 35% of Grade-C carrier spend to compliant Tier-1 saves leakage + SLA misses
    weak = [c for c in cards if c["grade"] == "C"]
    reallocation_savings = round(sum(c["total_leakage_usd"] * 0.65 for c in weak), 2)

    # Defect breakdown across selected scope
    d_rows = conn.execute(
        f"""
        SELECT defect_type, COUNT(*) AS cnt, COALESCE(SUM(variance_usd), 0) AS total_var
        FROM shipments_invoices i
        WHERE {where} AND defect_type != 'CLEAN'
        GROUP BY defect_type
        ORDER BY total_var DESC
        """,
        params,
    ).fetchall()
    defect_breakdown = [
        {"defect_type": r["defect_type"], "count": int(r["cnt"]), "variance_usd": round(float(r["total_var"]), 2)}
        for r in d_rows
    ]

    return {
        "carriers": cards,
        "defect_breakdown": defect_breakdown,
        "lane_reallocation_savings_usd": reallocation_savings,
    }


def list_audit_invoices(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    window: str = "12m",
    defect_type: str = "FLAGGED",
    audit_status: str = "ALL",
    carrier_id: str = "ALL",
    search: str = "",
    limit: int = 80,
) -> dict[str, Any]:
    months = _resolve_months(window)
    where, params = _scope_clause(region, hub_id, months, alias="i")
    clauses = [where]

    if defect_type == "FLAGGED":
        clauses.append("i.defect_type != 'CLEAN'")
    elif defect_type != "ALL":
        clauses.append("i.defect_type = ?")
        params.append(defect_type)

    if audit_status and audit_status != "ALL":
        clauses.append("i.audit_status = ?")
        params.append(audit_status)

    if carrier_id and carrier_id != "ALL":
        clauses.append("i.carrier_id = ?")
        params.append(carrier_id)

    if search.strip():
        q = f"%{search.strip()}%"
        clauses.append("(i.invoice_id LIKE ? OR i.shipment_id LIKE ? OR i.order_id LIKE ? OR c.carrier_name LIKE ?)")
        params.extend([q, q, q, q])

    full_where = " AND ".join(clauses)
    rows = conn.execute(
        f"""
        SELECT
            i.*,
            c.carrier_name,
            o.sku,
            o.root_cause,
            o.linked_po_id,
            p.part_name
        FROM shipments_invoices i
        JOIN carriers c ON c.carrier_id = i.carrier_id
        JOIN service_orders o ON o.order_id = i.order_id
        JOIN parts_master p ON p.sku = o.sku
        WHERE {full_where}
        ORDER BY
            CASE i.audit_status WHEN 'OPEN' THEN 0 WHEN 'ESCALATED' THEN 1 WHEN 'DISPUTED' THEN 2 ELSE 3 END,
            i.variance_usd DESC,
            i.invoice_date DESC
        LIMIT ?
        """,
        params + [limit],
    ).fetchall()

    totals = conn.execute(
        f"""
        SELECT
            COUNT(*) AS cnt,
            COALESCE(SUM(i.variance_usd), 0) AS total_var,
            COALESCE(SUM(CASE WHEN i.audit_status = 'OPEN' THEN i.variance_usd ELSE 0 END), 0) AS open_var,
            COALESCE(SUM(CASE WHEN i.audit_status = 'DISPUTED' THEN i.variance_usd ELSE 0 END), 0) AS disputed_var
        FROM shipments_invoices i
        JOIN carriers c ON c.carrier_id = i.carrier_id
        WHERE {full_where}
        """,
        params,
    ).fetchone()

    return {
        "summary": {
            "matching_count": int(totals["cnt"]),
            "total_variance_usd": round(float(totals["total_var"]), 2),
            "open_variance_usd": round(float(totals["open_var"]), 2),
            "disputed_variance_usd": round(float(totals["disputed_var"]), 2),
        },
        "invoices": [dict(r) for r in rows],
    }


def get_invoice_detail(conn: sqlite3.Connection, invoice_id: str) -> dict[str, Any]:
    row = conn.execute(
        """
        SELECT
            i.*,
            c.carrier_name,
            c.service_tier,
            h.hub_name,
            h.country,
            o.sku,
            o.qty,
            o.sla_tier,
            o.root_cause,
            o.linked_po_id,
            o.sla_met,
            o.sla_penalty_incurred_usd,
            o.disruption_tag,
            p.part_name,
            p.category
        FROM shipments_invoices i
        JOIN carriers c ON c.carrier_id = i.carrier_id
        JOIN regional_hubs h ON h.hub_id = i.hub_id
        JOIN service_orders o ON o.order_id = i.order_id
        JOIN parts_master p ON p.sku = o.sku
        WHERE i.invoice_id = ?
        """,
        (invoice_id,),
    ).fetchone()
    if not row:
        raise ValueError(f"Invoice {invoice_id} not found.")

    inv = dict(row)
    rc = conn.execute(
        "SELECT * FROM carrier_rate_cards WHERE carrier_id = ? AND region = ? AND mode = ?",
        (inv["carrier_id"], inv["region"], inv["mode"]),
    ).fetchone()
    history = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM audit_trail WHERE entity_id = ? ORDER BY log_id DESC",
            (invoice_id,),
        ).fetchall()
    ]
    linked_po = None
    if inv.get("linked_po_id"):
        po_row = conn.execute(
            """
            SELECT po.*, s.supplier_name
            FROM purchase_orders po
            JOIN suppliers s ON s.supplier_id = po.supplier_id
            WHERE po.po_id = ?
            """,
            (inv["linked_po_id"],),
        ).fetchone()
        if po_row:
            linked_po = dict(po_row)

    return {
        "invoice": inv,
        "rate_card": dict(rc) if rc else None,
        "linked_po": linked_po,
        "history": history,
    }


def apply_invoice_action(
    conn: sqlite3.Connection,
    invoice_id: str,
    action: str,
    note: str = "",
) -> dict[str, Any]:
    action_u = action.upper()
    valid = {
        "APPROVE": "APPROVED",
        "DISPUTE": "DISPUTED",
        "ESCALATE": "ESCALATED",
        "REOPEN": "OPEN",
    }
    if action_u not in valid:
        raise ValueError(f"Invalid action: {action}")

    detail = get_invoice_detail(conn, invoice_id)
    inv = detail["invoice"]
    rc = detail["rate_card"]
    prev_status = inv["audit_status"]
    new_status = valid[action_u]
    ts = _now_iso()

    dispute_memo = inv.get("dispute_memo")
    if action_u == "DISPUTE":
        rc_id = rc["rate_id"] if rc else "CONTRACT-MASTER"
        dispute_memo = (
            f"FORMAL FREIGHT BILLING DISPUTE — {invoice_id}\n"
            f"Carrier: {inv['carrier_name']} | Shipment: {inv['shipment_id']} | Order: {inv['order_id']}\n"
            f"Hub / Lane: {inv['hub_name']} ({inv['region']}) · Mode: {inv['mode']} · Rate Card: {rc_id}\n"
            f"Defect Class: {inv['defect_type']}\n"
            f"Finding: {inv['defect_detail']}\n"
            f"Contracted Total: ${inv['contract_total_usd']:,.2f} | Billed Total: ${inv['billed_total_usd']:,.2f} | "
            f"Claim / Credit Requested: ${inv['variance_usd']:,.2f}\n"
            f"Reviewer Note: {note or '3-way match audit failed; please issue credit memo within 10 business days.'}"
        )

    conn.execute(
        "UPDATE shipments_invoices SET audit_status = ?, dispute_memo = ? WHERE invoice_id = ?",
        (new_status, dispute_memo, invoice_id),
    )
    impact = float(inv["variance_usd"]) if new_status == "DISPUTED" else 0.0
    conn.execute(
        "INSERT INTO audit_trail (timestamp, entity_type, entity_id, action, previous_status, new_status, financial_impact_usd, note) VALUES (?,?,?,?,?,?,?,?)",
        (
            ts,
            "FREIGHT_INVOICE",
            invoice_id,
            f"INVOICE_{action_u}",
            prev_status,
            new_status,
            impact,
            note or f"Marked {invoice_id} ({inv['carrier_name']}) as {new_status} (${inv['variance_usd']:,.2f} variance).",
        ),
    )
    conn.commit()
    return get_invoice_detail(conn, invoice_id)


def get_sample_dirty_csv() -> str:
    """Return a realistic 6-row sample carrier invoice CSV with seeded audit errors for live demos."""
    return "\n".join([
        "invoice_id,shipment_id,order_id,invoice_date,hub_id,region,carrier_id,mode,weight_kg,billed_base_usd,billed_fuel_usd,billed_accessorial_usd,epod_verified",
        "INV-UPL-9001,SHP-UPL-01,SO-26-10001,2026-12-16,HUB-SIN,APAC,CAR-DBS,AIR_EXPEDITE,3.5,642.00,148.00,0.00,1",
        "INV-UPL-9002,SHP-UPL-02,SO-26-10002,2026-12-16,HUB-FRA,EMEA,CAR-KNE,STANDARD_GROUND,4.0,104.22,15.63,185.00,1",
        "INV-UPL-9003,SHP-UPL-03,SO-26-10003,2026-12-17,HUB-DFW,Americas,CAR-FDX,AIR_EXPEDITE,2.2,519.10,124.58,0.00,1",
        "INV-UPL-9004,SHP-UPL-01,SO-26-10001,2026-12-17,HUB-SIN,APAC,CAR-DBS,AIR_EXPEDITE,3.5,465.00,67.42,0.00,1",
        "INV-UPL-9005,SHP-UPL-05,SO-26-10005,2026-12-17,HUB-LON,EMEA,CAR-DHL,LOCAL_COURIER,1.2,57.45,8.90,0.00,0",
        "INV-UPL-9006,SHP-UPL-06,SO-26-10006,2026-12-17,HUB-BLR,APAC,CAR-UPS,LOCAL_COURIER,1.0,49.35,7.65,0.00,1",
    ])


def ingest_invoice_csv(conn: sqlite3.Connection, csv_text: str, batch_label: str = "CSV_UPLOAD") -> dict[str, Any]:
    """Validate uploaded carrier invoice CSV, run live 3-way rate-card audit, and persist to SQLite."""
    required_cols = {
        "invoice_id", "shipment_id", "order_id", "invoice_date", "hub_id",
        "region", "carrier_id", "mode", "weight_kg",
        "billed_base_usd", "billed_fuel_usd", "billed_accessorial_usd", "epod_verified",
    }
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames or not required_cols.issubset(set(reader.fieldnames)):
        missing = sorted(required_cols - set(reader.fieldnames or []))
        raise ValueError(f"CSV schema invalid. Missing columns: {', '.join(missing)}")

    # Ensure fallback order_id exists if sample references one
    first_order = conn.execute("SELECT order_id FROM service_orders LIMIT 1").fetchone()["order_id"]
    existing_orders = {r[0] for r in conn.execute("SELECT order_id FROM service_orders")}
    seen_shipments = {r[0] for r in conn.execute("SELECT shipment_id FROM shipments_invoices")}

    rc_rows = conn.execute("SELECT * FROM carrier_rate_cards").fetchall()
    rc_map = {(r["carrier_id"], r["region"], r["mode"]): dict(r) for r in rc_rows}

    ts = _now_iso()
    batch_id = f"{batch_label}_{datetime.now(timezone.utc).strftime('%H%M%S')}"
    results = []
    flagged_count = 0
    total_flagged_usd = 0.0

    for row in reader:
        inv_id = row["invoice_id"].strip()
        ship_id = row["shipment_id"].strip()
        order_id = row["order_id"].strip()
        if order_id not in existing_orders:
            order_id = first_order
        inv_date = row["invoice_date"].strip()
        m_str = inv_date[:7] if len(inv_date) >= 7 else "2026-12"
        hub_id = row["hub_id"].strip()
        region = row["region"].strip()
        carrier_id = row["carrier_id"].strip()
        mode = row["mode"].strip()
        wt = float(row["weight_kg"])
        b_base = round(float(row["billed_base_usd"]), 2)
        b_fuel = round(float(row["billed_fuel_usd"]), 2)
        b_acc = round(float(row["billed_accessorial_usd"]), 2)
        b_total = round(b_base + b_fuel + b_acc, 2)
        epod = int(row["epod_verified"])

        rc = rc_map.get((carrier_id, region, mode))
        if not rc:
            # Fallback to any rate card for mode
            rc = next((v for (_, _, m), v in rc_map.items() if m == mode), None)

        c_base = round(rc["base_rate_usd"] + rc["per_kg_rate_usd"] * wt, 2) if rc else b_base
        c_fuel = round(c_base * rc["fuel_surcharge_cap_pct"], 2) if rc else b_fuel
        max_acc = float(rc["max_accessorial_usd"]) if rc else 60.0
        c_acc = min(b_acc, max_acc)
        c_total = round(c_base + c_fuel + c_acc, 2)
        promised_hrs = int(rc["guaranteed_transit_hours"]) if rc else 24

        defect_type = "CLEAN"
        defect_detail = "3-way match passed against contracted rate card."
        variance = 0.0

        if ship_id in seen_shipments:
            defect_type = "DUPLICATE_INVOICE"
            c_base, c_fuel, c_acc, c_total = 0.0, 0.0, 0.0, 0.0
            variance = b_total
            defect_detail = f"Duplicate billing detected for shipment {ship_id} during batch ingestion."
        elif b_acc > max_acc + 1.0:
            defect_type = "UNAPPROVED_ACCESSORIAL"
            variance = round(b_acc - max_acc, 2)
            defect_detail = f"Accessorial ${b_acc:,.2f} exceeds contracted max ${max_acc:,.2f} without approval."
        elif b_base > c_base * 1.03 or b_fuel > c_fuel * 1.04:
            defect_type = "RATE_CARD_OVERCHARGE"
            variance = round(max(0.0, b_total - c_total), 2)
            defect_detail = f"Billed ${b_total:,.2f} exceeds contracted rate card ${c_total:,.2f} ({rc['rate_id'] if rc else 'N/A'})."
        elif epod == 0:
            defect_type = "MISSING_EPOD"
            variance = round(b_total * 0.25, 2)
            defect_detail = f"Missing ePOD verification on billed invoice ${b_total:,.2f}; payment held."

        seen_shipments.add(ship_id)
        status = "VERIFIED" if defect_type == "CLEAN" else "OPEN"
        if defect_type != "CLEAN":
            flagged_count += 1
            total_flagged_usd += variance

        # Upsert invoice cleanly so re-running sample batch works idempotently
        conn.execute("DELETE FROM shipments_invoices WHERE invoice_id = ?", (inv_id,))
        conn.execute(
            "INSERT INTO shipments_invoices VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                inv_id, ship_id, order_id, inv_date, m_str, hub_id, region,
                carrier_id, mode, wt, promised_hrs, round(promised_hrs * 0.9, 1),
                1, epod, c_base, c_fuel, c_acc, c_total,
                b_base, b_fuel, b_acc, b_total, variance,
                defect_type, defect_detail, status, None, batch_id,
            ),
        )
        results.append({
            "invoice_id": inv_id,
            "shipment_id": ship_id,
            "carrier_id": carrier_id,
            "billed_total_usd": b_total,
            "contract_total_usd": c_total,
            "variance_usd": variance,
            "defect_type": defect_type,
            "defect_detail": defect_detail,
        })

    conn.execute(
        "INSERT INTO audit_trail (timestamp, entity_type, entity_id, action, previous_status, new_status, financial_impact_usd, note) VALUES (?,?,?,?,?,?,?,?)",
        (
            ts,
            "CSV_BATCH",
            batch_id,
            "INGESTED_AND_AUDITED",
            None,
            "COMPLETED",
            round(total_flagged_usd, 2),
            f"Ingested {len(results)} invoices; flagged {flagged_count} billing defects (${total_flagged_usd:,.2f} variance).",
        ),
    )
    conn.commit()
    return {
        "batch_id": batch_id,
        "processed_count": len(results),
        "flagged_count": flagged_count,
        "clean_count": len(results) - flagged_count,
        "total_flagged_usd": round(total_flagged_usd, 2),
        "rows": results,
    }


def get_suppliers_analysis(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
) -> dict[str, Any]:
    po_clauses = ["1=1"]
    po_params: list[Any] = []
    if region and region != "ALL":
        po_clauses.append("h.region = ?")
        po_params.append(region)
    if hub_id and hub_id != "ALL":
        po_clauses.append("po.hub_id = ?")
        po_params.append(hub_id)
    po_where = " AND ".join(po_clauses)

    rows = conn.execute(
        f"""
        SELECT
            s.supplier_id,
            s.supplier_name,
            s.region,
            s.tier,
            s.risk_flag,
            s.contracted_lead_days,
            COUNT(po.po_id) AS total_pos,
            SUM(po.on_time) AS on_time_pos,
            SUM(po.in_full) AS in_full_pos,
            SUM(CASE WHEN po.on_time = 1 AND po.in_full = 1 THEN 1 ELSE 0 END) AS otif_pos,
            AVG(po.actual_lead_days) AS avg_actual_lt,
            AVG(po.lead_time_drift_days) AS avg_drift_days,
            COALESCE(SUM((po.invoiced_unit_cost - po.contract_unit_cost) * po.received_qty), 0) AS price_variance_usd
        FROM suppliers s
        LEFT JOIN purchase_orders po ON po.supplier_id = s.supplier_id
        LEFT JOIN regional_hubs h ON h.hub_id = po.hub_id
        WHERE po.po_id IS NULL OR ({po_where})
        GROUP BY s.supplier_id
        ORDER BY avg_drift_days DESC
        """,
        po_params,
    ).fetchall()

    # Downstream impact per supplier (stockouts -> air expedites & SLA penalties)
    down_rows = conn.execute(
        """
        SELECT
            po.supplier_id,
            COUNT(DISTINCT o.order_id) AS triggered_stockouts,
            COALESCE(SUM(o.sla_penalty_incurred_usd), 0) AS downstream_sla_penalties,
            COALESCE(SUM(CASE WHEN o.fulfillment_mode = 'AIR_EXPEDITE' THEN i.contract_total_usd ELSE 0 END), 0) AS downstream_expedite_freight
        FROM service_orders o
        JOIN purchase_orders po ON po.po_id = o.linked_po_id
        LEFT JOIN shipments_invoices i ON i.order_id = o.order_id AND i.defect_type != 'DUPLICATE_INVOICE'
        WHERE o.root_cause = 'SUPPLIER_PO_DELAY'
        GROUP BY po.supplier_id
        """
    ).fetchall()
    down_map = {r["supplier_id"]: dict(r) for r in down_rows}

    suppliers = []
    for r in rows:
        tot = int(r["total_pos"] or 0)
        if tot == 0:
            continue
        dn = down_map.get(r["supplier_id"], {})
        dn_exp = round(float(dn.get("downstream_expedite_freight", 0.0)), 2)
        dn_pen = round(float(dn.get("downstream_sla_penalties", 0.0)), 2)
        suppliers.append({
            "supplier_id": r["supplier_id"],
            "supplier_name": r["supplier_name"],
            "region": r["region"],
            "tier": r["tier"],
            "risk_flag": r["risk_flag"],
            "contracted_lead_days": int(r["contracted_lead_days"]),
            "total_pos": tot,
            "otif_pct": round(100.0 * int(r["otif_pos"] or 0) / tot, 1),
            "on_time_pct": round(100.0 * int(r["on_time_pos"] or 0) / tot, 1),
            "in_full_pct": round(100.0 * int(r["in_full_pos"] or 0) / tot, 1),
            "avg_actual_lead_days": round(float(r["avg_actual_lt"] or 0.0), 1),
            "avg_drift_days": round(float(r["avg_drift_days"] or 0.0), 1),
            "price_variance_usd": round(float(r["price_variance_usd"] or 0.0), 2),
            "triggered_stockouts": int(dn.get("triggered_stockouts", 0)),
            "downstream_expedite_freight_usd": dn_exp,
            "downstream_sla_penalties_usd": dn_pen,
            "total_downstream_cost_usd": round(dn_exp + dn_pen, 2),
        })

    # Root cause distribution of ALL air expedites
    rc_rows = conn.execute(
        """
        SELECT
            o.root_cause,
            COUNT(*) AS order_count,
            COALESCE(SUM(o.sla_penalty_incurred_usd), 0) AS penalties_usd,
            COALESCE(SUM(i.contract_total_usd), 0) AS freight_usd
        FROM service_orders o
        LEFT JOIN shipments_invoices i ON i.order_id = o.order_id AND i.defect_type != 'DUPLICATE_INVOICE'
        WHERE o.fulfillment_mode = 'AIR_EXPEDITE'
        GROUP BY o.root_cause
        ORDER BY order_count DESC
        """
    ).fetchall()

    return {
        "suppliers": suppliers,
        "expedite_root_causes": [
            {
                "root_cause": r["root_cause"],
                "order_count": int(r["order_count"]),
                "freight_usd": round(float(r["freight_usd"]), 2),
                "penalties_usd": round(float(r["penalties_usd"]), 2),
                "total_cost_usd": round(float(r["freight_usd"]) + float(r["penalties_usd"]), 2),
            }
            for r in rc_rows
        ],
    }


def trace_expedites(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    root_cause: str = "ALL",
    supplier_id: str = "ALL",
    limit: int = 60,
) -> list[dict[str, Any]]:
    clauses = ["o.fulfillment_mode = 'AIR_EXPEDITE'"]
    params: list[Any] = []
    if region and region != "ALL":
        clauses.append("o.region = ?")
        params.append(region)
    if hub_id and hub_id != "ALL":
        clauses.append("o.hub_id = ?")
        params.append(hub_id)
    if root_cause and root_cause != "ALL":
        clauses.append("o.root_cause = ?")
        params.append(root_cause)
    if supplier_id and supplier_id != "ALL":
        clauses.append("po.supplier_id = ?")
        params.append(supplier_id)

    where = " AND ".join(clauses)
    rows = conn.execute(
        f"""
        SELECT
            o.order_id, o.order_date, o.hub_id, o.region, o.sku, p.part_name,
            o.sla_tier, o.root_cause, o.linked_po_id, o.sla_met, o.sla_penalty_incurred_usd, o.disruption_tag,
            i.invoice_id, i.carrier_id, c.carrier_name, i.contract_total_usd AS freight_cost_usd,
            po.supplier_id, s.supplier_name, po.lead_time_drift_days
        FROM service_orders o
        JOIN parts_master p ON p.sku = o.sku
        LEFT JOIN shipments_invoices i ON i.order_id = o.order_id AND i.defect_type != 'DUPLICATE_INVOICE'
        LEFT JOIN carriers c ON c.carrier_id = i.carrier_id
        LEFT JOIN purchase_orders po ON po.po_id = o.linked_po_id
        LEFT JOIN suppliers s ON s.supplier_id = po.supplier_id
        WHERE {where}
        ORDER BY (COALESCE(i.contract_total_usd, 0) + o.sla_penalty_incurred_usd) DESC, o.order_date DESC
        LIMIT ?
        """,
        params + [limit],
    ).fetchall()
    return [dict(r) for r in rows]


def global_search(conn: sqlite3.Connection, q: str) -> list[dict[str, Any]]:
    term = q.strip()
    if not term:
        return []
    like = f"%{term}%"
    hits: list[dict[str, Any]] = []

    for r in conn.execute(
        "SELECT invoice_id, carrier_id, defect_type, variance_usd, hub_id FROM shipments_invoices WHERE invoice_id LIKE ? OR shipment_id LIKE ? LIMIT 6",
        (like, like),
    ):
        hits.append({
            "type": "INVOICE",
            "id": r["invoice_id"],
            "title": f"{r['invoice_id']} ({r['hub_id']})",
            "subtitle": f"{r['defect_type']} · ${r['variance_usd']:,.2f} variance",
            "tab": "audit",
        })

    for r in conn.execute(
        "SELECT sku, part_name, category, unit_cost_usd FROM parts_master WHERE sku LIKE ? OR part_name LIKE ? LIMIT 6",
        (like, like),
    ):
        hits.append({
            "type": "SKU",
            "id": r["sku"],
            "title": f"{r['sku']} — {r['part_name']}",
            "subtitle": f"{r['category']} · ${r['unit_cost_usd']:,.0f} unit cost",
            "tab": "stocking",
        })

    for r in conn.execute(
        "SELECT supplier_id, supplier_name, region, risk_flag FROM suppliers WHERE supplier_id LIKE ? OR supplier_name LIKE ? LIMIT 4",
        (like, like),
    ):
        hits.append({
            "type": "SUPPLIER",
            "id": r["supplier_id"],
            "title": r["supplier_name"],
            "subtitle": f"{r['region']} · Risk: {r['risk_flag']}",
            "tab": "suppliers",
        })

    for r in conn.execute(
        "SELECT carrier_id, carrier_name, service_tier FROM carriers WHERE carrier_id LIKE ? OR carrier_name LIKE ? LIMIT 4",
        (like, like),
    ):
        hits.append({
            "type": "CARRIER",
            "id": r["carrier_id"],
            "title": r["carrier_name"],
            "subtitle": f"LSP Carrier · {r['service_tier']}",
            "tab": "audit",
        })

    return hits


def get_audit_trail(conn: sqlite3.Connection, limit: int = 50) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM audit_trail ORDER BY log_id DESC LIMIT ?", (limit,)
    ).fetchall()
    return [dict(r) for r in rows]


def build_excel_pack(
    conn: sqlite3.Connection,
    region: str = "ALL",
    hub_id: str = "ALL",
    window: str = "12m",
) -> bytes:
    """Generate a CFO-ready multi-tab Excel workbook with live formulas for Excel & Power BI."""
    wb = Workbook()
    navy_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    cobalt_fill = PatternFill(start_color="0F62FE", end_color="0F62FE", fill_type="solid")
    soft_fill = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")
    white_bold = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    bold_font = Font(name="Calibri", size=11, bold=True, color="0F172A")
    title_font = Font(name="Calibri", size=14, bold=True, color="0F172A")
    thin_border = Border(
        bottom=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
    )

    def style_header(ws, row_idx: int, ncols: int, fill=navy_fill):
        for c in range(1, ncols + 1):
            cell = ws.cell(row=row_idx, column=c)
            cell.fill = fill
            cell.font = white_bold
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border

    def auto_width(ws):
        for col in ws.columns:
            max_len = 0
            col_letter = get_column_letter(col[0].column)
            for cell in col:
                val = str(cell.value or "")
                if val.startswith("="):
                    val = "$1,234,567.00"
                max_len = max(max_len, len(val))
            ws.column_dimensions[col_letter].width = min(44, max(12, max_len + 3))

    ov = get_overview(conn, region=region, hub_id=hub_id, window=window)
    st = get_stocking_analysis(conn, region=region, hub_id=hub_id)
    ca = get_carrier_scorecards(conn, region=region, hub_id=hub_id, window=window)
    inv_data = list_audit_invoices(conn, region=region, hub_id=hub_id, window=window, defect_type="FLAGGED", limit=500)
    sup = get_suppliers_analysis(conn, region=region, hub_id=hub_id)
    logs = get_audit_trail(conn, limit=100)

    # 1. Executive Summary
    ws1 = wb.active
    ws1.title = "Executive_Summary"
    ws1["A1"] = f"PartLedger — Global Service Parts Cost-to-Serve Pack ({region} / {hub_id} / {window.upper()})"
    ws1["A1"].font = title_font
    ws1["A3"] = "Cost Component"
    ws1["B3"] = "Actual Spend (USD)"
    ws1["C3"] = "Category"
    style_header(ws1, 3, 3, fill=cobalt_fill)

    wf_items = [w for w in ov["waterfall"] if w["kind"] in ("base", "avoidable")]
    for idx, w in enumerate(wf_items, start=4):
        ws1.cell(row=idx, column=1, value=w["label"])
        c = ws1.cell(row=idx, column=2, value=w["amount"])
        c.number_format = "$#,##0.00"
        ws1.cell(row=idx, column=3, value=w["kind"].upper())

    tot_row = 4 + len(wf_items)
    ws1.cell(row=tot_row, column=1, value="Total Actual Cost-to-Serve").font = bold_font
    c_tot = ws1.cell(row=tot_row, column=2, value=f"=SUM(B4:B{tot_row-1})")
    c_tot.font = bold_font
    c_tot.number_format = "$#,##0.00"
    ws1.cell(row=tot_row + 1, column=1, value="Approved Budget")
    c_bud = ws1.cell(row=tot_row + 1, column=2, value=ov["kpis"]["budget_usd"])
    c_bud.number_format = "$#,##0.00"
    ws1.cell(row=tot_row + 2, column=1, value="Budget Variance (Actual - Budget)").font = bold_font
    c_var = ws1.cell(row=tot_row + 2, column=2, value=f"=B{tot_row}-B{tot_row+1}")
    c_var.font = bold_font
    c_var.number_format = "$#,##0.00"
    ws1.cell(row=tot_row + 3, column=1, value="Disputed Audit Recovery")
    c_dis = ws1.cell(row=tot_row + 3, column=2, value=ov["kpis"]["disputed_recovery_usd"])
    c_dis.number_format = "$#,##0.00"
    ws1.cell(row=tot_row + 4, column=1, value="Staged S&OP Stocking Savings (Annualized)")
    c_st = ws1.cell(row=tot_row + 4, column=2, value=ov["kpis"]["staged_annual_savings_usd"])
    c_st.number_format = "$#,##0.00"
    ws1.cell(row=tot_row + 5, column=1, value="Inventory Turns / DIO (Days)")
    ws1.cell(row=tot_row + 5, column=2, value=f"{ov['kpis']['inventory_turns']}x / {ov['kpis']['dio_days']}d")
    auto_width(ws1)

    # 2. Stocking Optimization
    ws2 = wb.create_sheet("Stocking_Optimization")
    headers2 = [
        "Hub", "Region", "SKU", "Part Name", "ABC-VED", "Avg On-Hand", "Annual Demand",
        "Inventory Turns", "DIO (Days)", "SLA %", "Expedites", "Air Expedite Cost",
        "Action", "Delta Units", "Projected Annual Savings", "Working Capital Delta", "Staged"
    ]
    ws2.append(headers2)
    style_header(ws2, 1, len(headers2))
    for item in st["recommendations"]:
        ws2.append([
            item["hub_id"], item["region"], item["sku"], item["part_name"], item["abc_ved"],
            item["avg_on_hand"], item["annual_demand"], item["inventory_turns"], item["dio_days"],
            item["sla_pct"] / 100.0, item["expedite_count"], item["air_expedite_cost_usd"],
            item["action"], item["recommended_delta_qty"], item["net_annual_savings_usd"],
            item["working_capital_delta_usd"], "YES" if item["is_staged"] else "NO"
        ])
    last2 = ws2.max_row
    if last2 >= 2:
        for r in range(2, last2 + 1):
            ws2.cell(r, 10).number_format = "0.0%"
            ws2.cell(r, 12).number_format = "$#,##0.00"
            ws2.cell(r, 15).number_format = "$#,##0.00"
            ws2.cell(r, 16).number_format = "$#,##0.00"
        ws2.cell(last2 + 1, 1, "TOTAL").font = bold_font
        c_s = ws2.cell(last2 + 1, 15, f"=SUM(O2:O{last2})")
        c_s.font = bold_font
        c_s.number_format = "$#,##0.00"
        c_w = ws2.cell(last2 + 1, 16, f"=SUM(P2:P{last2})")
        c_w.font = bold_font
        c_w.number_format = "$#,##0.00"
    auto_width(ws2)

    # 3. Freight Invoice Audit
    ws3 = wb.create_sheet("Freight_Invoice_Audit")
    headers3 = [
        "Invoice ID", "Shipment ID", "Date", "Hub", "Carrier", "Mode",
        "Defect Class", "Audit Status", "Contract Total", "Billed Total", "Variance (Formula)", "Detail"
    ]
    ws3.append(headers3)
    style_header(ws3, 1, len(headers3))
    for idx, inv in enumerate(inv_data["invoices"], start=2):
        ws3.append([
            inv["invoice_id"], inv["shipment_id"], inv["invoice_date"], inv["hub_id"],
            inv["carrier_name"], inv["mode"], inv["defect_type"], inv["audit_status"],
            inv["contract_total_usd"], inv["billed_total_usd"],
            inv["variance_usd"] if inv["defect_type"] == "MISSING_EPOD" else f"=MAX(0,J{idx}-I{idx})",
            inv["defect_detail"],
        ])
        ws3.cell(idx, 9).number_format = "$#,##0.00"
        ws3.cell(idx, 10).number_format = "$#,##0.00"
        ws3.cell(idx, 11).number_format = "$#,##0.00"
    last3 = ws3.max_row
    if last3 >= 2:
        ws3.cell(last3 + 1, 1, "TOTAL FLAGGED VARIANCE").font = bold_font
        c_v = ws3.cell(last3 + 1, 11, f"=SUM(K2:K{last3})")
        c_v.font = bold_font
        c_v.number_format = "$#,##0.00"
    auto_width(ws3)

    # 4. LSP Carrier Scorecard
    ws4 = wb.create_sheet("LSP_Carrier_Scorecard")
    headers4 = [
        "Carrier", "Tier", "Shipments", "OTIF %", "OTIF Target", "Billing Accuracy %",
        "ePOD %", "Avg Transit Var (Hrs)", "Total Billed", "Flagged Leakage", "QBR Score", "Grade"
    ]
    ws4.append(headers4)
    style_header(ws4, 1, len(headers4))
    for c in ca["carriers"]:
        ws4.append([
            c["carrier_name"], c["service_tier"], c["shipments"], c["otif_pct"] / 100.0,
            c["otif_target_pct"] / 100.0, c["billing_accuracy_pct"] / 100.0, c["epod_pct"] / 100.0,
            c["avg_transit_variance_hrs"], c["total_billed_usd"], c["total_leakage_usd"],
            c["qbr_score"], c["grade"]
        ])
    for r in range(2, ws4.max_row + 1):
        for col_i in (4, 5, 6, 7):
            ws4.cell(r, col_i).number_format = "0.0%"
        ws4.cell(r, 9).number_format = "$#,##0.00"
        ws4.cell(r, 10).number_format = "$#,##0.00"
    auto_width(ws4)

    # 5. Supplier Root Cause
    ws5 = wb.create_sheet("Supplier_Root_Cause")
    headers5 = [
        "Supplier", "Region", "Tier", "Total POs", "Supplier OTIF %", "Promised LT (d)",
        "Actual LT (d)", "Avg Drift (d)", "Triggered Stockouts", "Downstream Expedite + SLA Cost"
    ]
    ws5.append(headers5)
    style_header(ws5, 1, len(headers5))
    for s in sup["suppliers"]:
        ws5.append([
            s["supplier_name"], s["region"], s["tier"], s["total_pos"], s["otif_pct"] / 100.0,
            s["contracted_lead_days"], s["avg_actual_lead_days"], s["avg_drift_days"],
            s["triggered_stockouts"], s["total_downstream_cost_usd"]
        ])
    for r in range(2, ws5.max_row + 1):
        ws5.cell(r, 5).number_format = "0.0%"
        ws5.cell(r, 10).number_format = "$#,##0.00"
    auto_width(ws5)

    # 6. Audit Trail Log
    ws6 = wb.create_sheet("Audit_Trail_Log")
    headers6 = ["Log ID", "Timestamp", "Entity Type", "Entity ID", "Action", "Prev Status", "New Status", "Impact ($)", "Note"]
    ws6.append(headers6)
    style_header(ws6, 1, len(headers6))
    for lg in logs:
        ws6.append([
            lg["log_id"], lg["timestamp"], lg["entity_type"], lg["entity_id"],
            lg["action"], lg["previous_status"] or "-", lg["new_status"] or "-",
            lg["financial_impact_usd"], lg["note"]
        ])
        ws6.cell(ws6.max_row, 8).number_format = "$#,##0.00"
    auto_width(ws6)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def answer_ai_query(
    conn: sqlite3.Connection,
    question: str,
    region: str = "ALL",
    hub_id: str = "ALL",
    window: str = "12m",
) -> dict[str, Any]:
    """Deterministic, 0%-hallucination SQL-grounded assistant for the AI Sidebar & top prompt bar."""
    q = question.strip().lower()
    ov = get_overview(conn, region=region, hub_id=hub_id, window=window)
    k = ov["kpis"]
    st = get_stocking_analysis(conn, region=region, hub_id=hub_id)
    ca = get_carrier_scorecards(conn, region=region, hub_id=hub_id, window=window)
    su = get_suppliers_analysis(conn, region=region, hub_id=hub_id)
    invs = list_audit_invoices(conn, region=region, hub_id=hub_id, window=window, defect_type="FLAGGED", limit=5)

    # Check if user asked about a specific Invoice ID
    if "inv-" in q or "track" in q:
        hits = global_search(conn, question.replace("track", "").replace("invoice", "").strip())
        inv_hits = [h for h in hits if h["type"] == "INVOICE"]
        if inv_hits:
            top = inv_hits[0]
            return {
                "answer": f"Found {top['title']}: {top['subtitle']}. Click below to open the full 3-Way Match Audit Drawer.",
                "highlights": [
                    {"label": "Invoice", "value": top["id"]},
                    {"label": "Finding", "value": top["subtitle"]},
                ],
                "action": {"label": f"Inspect {top['id']}", "type": "INVOICE", "id": top["id"], "tab": "audit"},
            }

    if any(w in q for w in ("supplier", "vendor", "po", "drift", "delay", "root cause")):
        worst = su["suppliers"][0] if su["suppliers"] else None
        if worst:
            return {
                "answer": (
                    f"{worst['supplier_name']} is the #1 upstream root cause of stockout expedites: "
                    f"+{worst['avg_drift_days']}d avg lead-time drift ({worst['otif_pct']}% OTIF), triggering "
                    f"{worst['triggered_stockouts']} stockout air-expedites costing ${worst['total_downstream_cost_usd']:,.0f}."
                ),
                "highlights": [
                    {"label": "Worst Supplier", "value": worst["supplier_name"]},
                    {"label": "Avg PO Drift", "value": f"+{worst['avg_drift_days']} days"},
                    {"label": "Downstream Cost", "value": f"${worst['total_downstream_cost_usd']:,.0f}"},
                ],
                "action": {"label": "Open Supplier Root Cause", "type": "TAB", "id": worst["supplier_id"], "tab": "suppliers"},
            }

    if any(w in q for w in ("carrier", "lsp", "3pl", "otif", "freight", "leakage", "audit", "invoice", "overcharge", "billing")):
        worst_c = sorted(ca["carriers"], key=lambda x: x["qbr_score"])[0] if ca["carriers"] else None
        top_inv = invs["invoices"][0] if invs["invoices"] else None
        return {
            "answer": (
                f"3-way freight audit flagged {k['audit_defect_rate_pct']}% of invoices totaling "
                f"${k['billing_leakage_usd']:,.0f} ({k['leakage_pct_of_freight']}% of freight spend). "
                f"{worst_c['carrier_name']} has the lowest QBR score ({worst_c['qbr_score']}, Grade {worst_c['grade']}) "
                f"with ${worst_c['total_leakage_usd']:,.0f} in billing leakage."
            ),
            "highlights": [
                {"label": "Billing Leakage", "value": f"${k['billing_leakage_usd']:,.0f}"},
                {"label": "Defect Rate", "value": f"{k['audit_defect_rate_pct']}%"},
                {"label": "Lowest Carrier", "value": f"{worst_c['carrier_name']} ({worst_c['grade']})"},
            ],
            "action": (
                {"label": f"Inspect Top Bill ({top_inv['invoice_id']})", "type": "INVOICE", "id": top_inv["invoice_id"], "tab": "audit"}
                if top_inv
                else {"label": "Open Freight Audit", "type": "TAB", "id": "audit", "tab": "audit"}
            ),
        }

    if any(w in q for w in ("stock", "save", "saving", "turn", "dio", "working capital", "buffer", "fsl", "expedite", "optimize")):
        s = st["summary"]
        top_rec = st["recommendations"][0] if st["recommendations"] else None
        return {
            "answer": (
                f"Stocking optimization identifies ${s['total_identified_annual_savings_usd']:,.0f}/yr in net savings "
                f"({s['add_buffer_opportunities']} FSL buffer adds saving ${s['transport_expedite_savings_usd']:,.0f} in expedites + "
                f"{s['reduce_excess_opportunities']} slow-mover trims freeing ${s['working_capital_freed_usd']:,.0f} working capital). "
                + (f"Top opportunity: {top_rec['sku']} @ {top_rec['hub_id']} (${top_rec['net_annual_savings_usd']:,.0f}/yr)." if top_rec else "")
            ),
            "highlights": [
                {"label": "Annual Savings", "value": f"${s['total_identified_annual_savings_usd']:,.0f}"},
                {"label": "Net WC Impact", "value": f"-${abs(s['net_working_capital_impact_usd']):,.0f}"},
                {"label": "Inventory Turns", "value": f"{k['inventory_turns']}x ({k['dio_days']}d DIO)"},
            ],
            "action": {"label": "Open Stocking Optimizer", "type": "TAB", "id": "stocking", "tab": "stocking"},
        }

    # Default executive brief
    return {
        "answer": (
            f"FY2026 Cost-to-Serve is ${k['total_cost_to_serve_usd']:,.0f} vs. ${k['budget_usd']:,.0f} budget "
            f"(+{k['budget_variance_pct']}% over budget). You can recover ${k['billing_leakage_usd']:,.0f} via freight audit "
            f"and save ${st['summary']['total_identified_annual_savings_usd']:,.0f}/yr via FSL stocking optimization to bring the network under budget."
        ),
        "highlights": [
            {"label": "Actual CTS", "value": f"${k['total_cost_to_serve_usd']:,.0f}"},
            {"label": "Budget Variance", "value": f"+{k['budget_variance_pct']}%"},
            {"label": "Global SLA", "value": f"{k['global_sla_adherence_pct']}%"},
        ],
        "action": {"label": "Open Stocking Optimizer", "type": "TAB", "id": "stocking", "tab": "stocking"},
    }


def reset_demo_database(db_path: Path | None = None) -> dict[str, Any]:
    return seed_database(db_path=db_path, reset=True)
