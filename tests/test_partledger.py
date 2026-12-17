"""Unit and integration tests verifying PartLedger financial math, 3-way audit, and stateful workflows."""
from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from backend.database import get_connection
from backend.main import app
from backend.seed_db import seed_database
from backend.services import (
    apply_invoice_action,
    build_excel_pack,
    get_carrier_scorecards,
    get_overview,
    get_sample_dirty_csv,
    get_stocking_analysis,
    get_suppliers_analysis,
    ingest_invoice_csv,
    list_audit_invoices,
    toggle_stage_stocking,
)


@pytest.fixture()
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_partledger.db"
    monkeypatch.setenv("PARTLEDGER_DB_PATH", str(db_file))
    seed_database(db_path=db_file, reset=True)
    conn = get_connection(db_file)
    yield conn
    conn.close()


def test_overview_waterfall_reconciles_to_exact_cent(temp_db):
    ov = get_overview(temp_db, region="ALL", hub_id="ALL", window="12m")
    kpis = ov["kpis"]
    components = [w["amount"] for w in ov["waterfall"] if w["kind"] in ("base", "avoidable")]
    assert round(sum(components), 2) == pytest.approx(kpis["total_cost_to_serve_usd"], abs=0.02)
    assert kpis["inventory_turns"] > 2.0
    assert 0.0 < kpis["audit_defect_rate_pct"] < 15.0
    assert 1.5 < kpis["leakage_pct_of_freight"] < 10.0
    assert kpis["global_sla_adherence_pct"] > 70.0


def test_stocking_optimizer_identifies_both_add_and_reduce_and_stages_persistently(temp_db):
    st = get_stocking_analysis(temp_db)
    s = st["summary"]
    assert s["add_buffer_opportunities"] >= 8
    assert s["reduce_excess_opportunities"] >= 4
    assert s["total_identified_annual_savings_usd"] > 50_000

    first_rec = st["recommendations"][0]
    res = toggle_stage_stocking(temp_db, first_rec["hub_id"], first_rec["sku"], stage=True, note="Q1 S&OP approved")
    assert res["is_staged"] is True

    ov_after = get_overview(temp_db)
    assert ov_after["kpis"]["staged_stocking_count"] == 1
    assert ov_after["kpis"]["staged_annual_savings_usd"] == pytest.approx(first_rec["net_annual_savings_usd"], abs=0.02)
    assert ov_after["kpis"]["projected_cost_to_serve_usd"] < ov_after["kpis"]["total_cost_to_serve_usd"]

    toggle_stage_stocking(temp_db, first_rec["hub_id"], first_rec["sku"], stage=False)
    ov_un = get_overview(temp_db)
    assert ov_un["kpis"]["staged_stocking_count"] == 0


def test_freight_audit_dispute_workflow_and_memo_generation(temp_db):
    invs = list_audit_invoices(temp_db, defect_type="FLAGGED", audit_status="OPEN", limit=5)
    assert len(invs["invoices"]) > 0
    target = invs["invoices"][0]
    iid = target["invoice_id"]

    updated = apply_invoice_action(temp_db, iid, "DISPUTE", note="Contract fuel cap exceeded")
    assert updated["invoice"]["audit_status"] == "DISPUTED"
    assert "FORMAL FREIGHT BILLING DISPUTE" in updated["invoice"]["dispute_memo"]
    assert len(updated["history"]) >= 1

    ov = get_overview(temp_db)
    assert ov["kpis"]["disputed_recovery_usd"] == pytest.approx(target["variance_usd"], abs=0.02)


def test_live_csv_ingestion_catches_all_four_defect_classes(temp_db):
    sample = get_sample_dirty_csv()
    res = ingest_invoice_csv(temp_db, sample, batch_label="TEST_BATCH")
    assert res["processed_count"] == 6
    assert res["flagged_count"] == 5
    assert res["clean_count"] == 1
    defect_types = {r["defect_type"] for r in res["rows"]}
    assert {
        "RATE_CARD_OVERCHARGE",
        "UNAPPROVED_ACCESSORIAL",
        "DUPLICATE_INVOICE",
        "MISSING_EPOD",
        "CLEAN",
    }.issubset(defect_types)


def test_supplier_root_cause_links_to_downstream_expedites(temp_db):
    sup = get_suppliers_analysis(temp_db)
    assert len(sup["suppliers"]) == 8
    total_triggered = sum(s["triggered_stockouts"] for s in sup["suppliers"])
    assert total_triggered > 20
    # Worst lead-time drift supplier should be Shenzhen LinkOptics or Midwest Chassis
    top_drift_ids = {sup["suppliers"][0]["supplier_id"], sup["suppliers"][1]["supplier_id"]}
    assert "SUP-SLO" in top_drift_ids


def test_excel_pack_contains_all_six_tabs_and_live_formulas(temp_db):
    raw = build_excel_pack(temp_db)
    wb = load_workbook(io.BytesIO(raw), data_only=False)
    assert wb.sheetnames == [
        "Executive_Summary",
        "Stocking_Optimization",
        "Freight_Invoice_Audit",
        "LSP_Carrier_Scorecard",
        "Supplier_Root_Cause",
        "Audit_Trail_Log",
    ]
    ws1 = wb["Executive_Summary"]
    formulas = [cell.value for row in ws1.iter_rows() for cell in row if isinstance(cell.value, str) and cell.value.startswith("=")]
    assert any(f.startswith("=SUM(") for f in formulas)


def test_fastapi_endpoints_smoke(temp_db):
    client = TestClient(app)
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/meta").status_code == 200
    assert client.get("/api/overview").status_code == 200
    assert client.get("/api/stocking").status_code == 200
    assert client.get("/api/audit/carriers").status_code == 200
    assert client.get("/api/suppliers").status_code == 200
    assert client.get("/api/search?q=NVMe").status_code == 200
    assert client.get("/api/export/excel").status_code == 200
    assert client.post("/api/ai/ask", json={"question": "worst supplier"}).status_code == 200

    # Verify n8n automation hub endpoints, blueprint export & live execution
    auto_res = client.get("/api/automations")
    assert auto_res.status_code == 200
    assert len(auto_res.json()["workflows"]) == 4

    run_res = client.post("/api/automations/WF-03/run")
    assert run_res.status_code == 200
    assert run_res.json()["status"] == "SUCCESS"
    assert len(run_res.json()["steps"]) == 4

    exp_res = client.get("/api/automations/WF-01/export-n8n")
    assert exp_res.status_code == 200
    assert "n8n-nodes-base" in exp_res.text
