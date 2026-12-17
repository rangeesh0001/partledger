"""FastAPI REST API for PartLedger — n8n-First Global Service Parts Control Platform."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, Response
from pydantic import BaseModel

from .automations import (
    call_n8n_webhook_sync,
    check_n8n_health,
    commit_n8n_audit_batch,
    commit_n8n_dispute,
    ensure_automations_tables,
    execute_workflow,
    get_copilot_snapshot,
    get_n8n_blueprint_json,
    list_automations,
    record_n8n_run,
    update_automation_config,
)
from .database import get_connection, get_db_path
from .seed_db import seed_database
from .services import (
    answer_ai_query,
    apply_invoice_action,
    build_excel_pack,
    get_audit_trail,
    get_carrier_scorecards,
    get_filters_meta,
    get_invoice_detail,
    get_overview,
    get_sample_dirty_csv,
    get_stocking_analysis,
    get_suppliers_analysis,
    global_search,
    ingest_invoice_csv,
    list_audit_invoices,
    reset_demo_database,
    toggle_stage_stocking,
    trace_expedites,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if not get_db_path().exists():
        seed_database(reset=True)
    conn = get_connection()
    try:
        ensure_automations_tables(conn)
    finally:
        conn.close()
    yield


app = FastAPI(
    title="PartLedger API (n8n-Driven)",
    description="Global Service Parts Cost-to-Serve, Carrier (LSP) Audit & Inventory Control Platform orchestrated via live n8n workflows",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _db():
    return get_connection()


class StageStockingRequest(BaseModel):
    hub_id: str
    sku: str
    stage: bool
    note: str = ""


class InvoiceActionRequest(BaseModel):
    action: str
    note: str = ""


class IngestCsvRequest(BaseModel):
    csv_text: str
    batch_label: str = "CSV_UPLOAD"


class AiAskRequest(BaseModel):
    question: str
    region: str = "ALL"
    hub_id: str = "ALL"
    window: str = "12m"


class AutomationConfigRequest(BaseModel):
    is_active: bool | None = None
    webhook_url: str | None = None


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "partledger-api", "n8n": check_n8n_health()}


@app.get("/api/n8n/status")
def n8n_status():
    return check_n8n_health()


# ==================== n8n INTERNAL WORKFLOW CALLBACK ENDPOINTS ====================

@app.get("/api/n8n/audit-context")
def n8n_audit_context():
    conn = _db()
    try:
        rate_cards = [dict(r) for r in conn.execute("SELECT * FROM carrier_rate_cards").fetchall()]
        existing_shipments = [r[0] for r in conn.execute("SELECT shipment_id FROM shipments_invoices").fetchall()]
        return {"rate_cards": rate_cards, "existing_shipments": existing_shipments}
    finally:
        conn.close()


@app.post("/api/n8n/commit-audit")
def n8n_commit_audit(payload: dict[str, Any]):
    conn = _db()
    try:
        return commit_n8n_audit_batch(conn, payload)
    finally:
        conn.close()


@app.post("/api/n8n/commit-dispute")
def n8n_commit_dispute(payload: dict[str, Any]):
    conn = _db()
    try:
        return commit_n8n_dispute(conn, payload)
    finally:
        conn.close()


@app.get("/api/n8n/copilot-snapshot")
def n8n_copilot_snapshot(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    window: str = Query("12m"),
):
    conn = _db()
    try:
        return get_copilot_snapshot(conn, region=region, hub_id=hub_id, window=window)
    finally:
        conn.close()


@app.post("/api/n8n/log-run")
def n8n_log_run(payload: dict[str, Any]):
    conn = _db()
    try:
        wf_id = str(payload.get("workflow_id", "WF-03"))
        record_n8n_run(
            conn,
            workflow_id=wf_id,
            triggered_by="LIVE_N8N_WORKFLOW",
            execution_mode="LIVE_N8N_WEBHOOK",
            duration_ms=int(payload.get("duration_ms", 85)),
            value_impact_usd=float(payload.get("value_impact_usd", 0.0)),
            summary=str(payload.get("summary", "Executed via live n8n.")),
            steps=payload.get("steps", []),
            payload=payload,
        )
        return {"status": "logged", "workflow_id": wf_id}
    finally:
        conn.close()


# ==================== CORE APPLICATION ENDPOINTS (n8n-FIRST!) ====================

@app.get("/api/meta")
def meta():
    conn = _db()
    try:
        res = get_filters_meta(conn)
        res["n8n"] = check_n8n_health()
        return res
    finally:
        conn.close()


@app.get("/api/overview")
def overview(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    window: str = Query("12m"),
):
    conn = _db()
    try:
        return get_overview(conn, region=region, hub_id=hub_id, window=window)
    finally:
        conn.close()


@app.get("/api/stocking")
def stocking(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    holding_rate_mult: float = Query(1.0, ge=0.5, le=2.0),
    air_freight_mult: float = Query(1.0, ge=0.5, le=2.0),
    include_sla_penalty: bool = Query(True),
):
    conn = _db()
    try:
        return get_stocking_analysis(
            conn,
            region=region,
            hub_id=hub_id,
            holding_rate_mult=holding_rate_mult,
            air_freight_mult=air_freight_mult,
            include_sla_penalty=include_sla_penalty,
        )
    finally:
        conn.close()


@app.post("/api/stocking/stage")
def stage_stocking(req: StageStockingRequest):
    conn = _db()
    try:
        return toggle_stage_stocking(conn, req.hub_id, req.sku, req.stage, req.note)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        conn.close()


@app.get("/api/audit/carriers")
def audit_carriers(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    window: str = Query("12m"),
):
    conn = _db()
    try:
        return get_carrier_scorecards(conn, region=region, hub_id=hub_id, window=window)
    finally:
        conn.close()


@app.get("/api/audit/invoices")
def audit_invoices(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    window: str = Query("12m"),
    defect_type: str = Query("FLAGGED"),
    audit_status: str = Query("ALL"),
    carrier_id: str = Query("ALL"),
    search: str = Query(""),
    limit: int = Query(80, ge=1, le=500),
):
    conn = _db()
    try:
        return list_audit_invoices(
            conn,
            region=region,
            hub_id=hub_id,
            window=window,
            defect_type=defect_type,
            audit_status=audit_status,
            carrier_id=carrier_id,
            search=search,
            limit=limit,
        )
    finally:
        conn.close()


@app.get("/api/audit/invoices/{invoice_id}")
def invoice_detail(invoice_id: str):
    conn = _db()
    try:
        return get_invoice_detail(conn, invoice_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        conn.close()


@app.post("/api/audit/invoices/{invoice_id}/action")
def invoice_action(invoice_id: str, req: InvoiceActionRequest):
    """Routes invoice Approve/Dispute/Escalate LIVE through n8n WF-02 first."""
    conn = _db()
    try:
        ok, resp, _ = call_n8n_webhook_sync(
            conn,
            "WF-02",
            {"invoice_id": invoice_id, "action": req.action, "note": req.note},
        )
        if ok and resp and "invoice" in resp:
            return resp
        return apply_invoice_action(conn, invoice_id, req.action, req.note)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        conn.close()


@app.get("/api/audit/sample-dirty-csv", response_class=PlainTextResponse)
def sample_dirty_csv():
    return get_sample_dirty_csv()


@app.post("/api/audit/ingest-csv")
def ingest_csv(req: IngestCsvRequest):
    """Routes CSV 3-way freight auditing LIVE through n8n WF-01 first."""
    conn = _db()
    try:
        ok, resp, _ = call_n8n_webhook_sync(
            conn,
            "WF-01",
            {"csv_text": req.csv_text, "batch_label": req.batch_label},
        )
        if ok and resp and "rows" in resp:
            return resp
        res = ingest_invoice_csv(conn, req.csv_text, req.batch_label)
        res["engine"] = "LOCAL_FALLBACK"
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        conn.close()


@app.get("/api/suppliers")
def suppliers(region: str = Query("ALL"), hub_id: str = Query("ALL")):
    conn = _db()
    try:
        return get_suppliers_analysis(conn, region=region, hub_id=hub_id)
    finally:
        conn.close()


@app.get("/api/trace/expedites")
def expedites(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    root_cause: str = Query("ALL"),
    supplier_id: str = Query("ALL"),
    limit: int = Query(60, ge=1, le=200),
):
    conn = _db()
    try:
        return {"expedites": trace_expedites(conn, region, hub_id, root_cause, supplier_id, limit)}
    finally:
        conn.close()


@app.get("/api/search")
def search(q: str = Query("")):
    conn = _db()
    try:
        return {"results": global_search(conn, q)}
    finally:
        conn.close()


@app.get("/api/audit-trail")
def audit_trail(limit: int = Query(50, ge=1, le=200)):
    conn = _db()
    try:
        return {"logs": get_audit_trail(conn, limit=limit)}
    finally:
        conn.close()


@app.get("/api/export/excel")
def export_excel(
    region: str = Query("ALL"),
    hub_id: str = Query("ALL"),
    window: str = Query("12m"),
):
    conn = _db()
    try:
        payload = build_excel_pack(conn, region=region, hub_id=hub_id, window=window)
        return Response(
            content=payload,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="PartLedger_FY2026_{region}_{window}.xlsx"'},
        )
    finally:
        conn.close()


@app.post("/api/ai/ask")
def ai_ask(req: AiAskRequest):
    """Routes AI Copilot questions LIVE through n8n WF-04 first."""
    conn = _db()
    try:
        ok, resp, _ = call_n8n_webhook_sync(
            conn,
            "WF-04",
            {
                "question": req.question,
                "region": req.region,
                "hub_id": req.hub_id,
                "window": req.window,
            },
        )
        if ok and resp and "answer" in resp:
            return resp
        return answer_ai_query(conn, req.question, region=req.region, hub_id=req.hub_id, window=req.window)
    finally:
        conn.close()


@app.get("/api/automations")
def automations_list():
    conn = _db()
    try:
        return list_automations(conn)
    finally:
        conn.close()


@app.post("/api/automations/{workflow_id}/config")
def automations_config(workflow_id: str, req: AutomationConfigRequest):
    conn = _db()
    try:
        return update_automation_config(conn, workflow_id, req.is_active, req.webhook_url)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        conn.close()


@app.post("/api/automations/{workflow_id}/run")
def automations_run(workflow_id: str):
    conn = _db()
    try:
        return execute_workflow(conn, workflow_id, triggered_by="MANUAL_PLAYBOOK_RUN")
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        conn.close()


@app.get("/api/automations/{workflow_id}/export-n8n")
def automations_export_n8n(workflow_id: str):
    conn = _db()
    try:
        fname, raw = get_n8n_blueprint_json(conn, workflow_id)
        return Response(
            content=raw,
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{fname}"'},
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    finally:
        conn.close()


LIVE_SHEET_ID = "1_c58pBMpupZCBDvfczL8Lk7LlU89vHrb1WEj5dgJBO0"
LIVE_SHEET_URL = f"https://docs.google.com/spreadsheets/d/{LIVE_SHEET_ID}/edit"


@app.get("/api/sheets/info")
def sheets_info():
    sync_file = get_db_path().parent / "live_google_sheet_sync.csv"
    row_count = 0
    if sync_file.exists():
        lines = [ln for ln in sync_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
        row_count = max(0, len(lines) - 1)
    return {
        "spreadsheet_id": LIVE_SHEET_ID,
        "url": LIVE_SHEET_URL,
        "title": "PartLedger - Live ERP & Carrier Invoice Feed",
        "tab": "Live_Carrier_Invoices",
        "synced_rows": row_count,
    }


@app.post("/api/sheets/sync")
def sheets_sync():
    """Pull live Google Sheet rows and route them through n8n WF-01 for real-time 3-way auditing."""
    import subprocess

    sync_file = get_db_path().parent / "live_google_sheet_sync.csv"
    # Attempt live refresh via gsheets CLI when available; keep latest synced file otherwise
    try:
        subprocess.run(
            ["gsheets", "readonly", "export", LIVE_SHEET_ID, str(sync_file), "--format", "csv", "--sheet", "Live_Carrier_Invoices"],
            check=True,
            timeout=12,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        pass

    if not sync_file.exists():
        raise HTTPException(status_code=404, detail="Live Google Sheet sync file not found.")

    csv_text = sync_file.read_text(encoding="utf-8")
    conn = _db()
    try:
        ok, resp, _ = call_n8n_webhook_sync(
            conn,
            "WF-01",
            {"csv_text": csv_text, "batch_label": "GSHEETS_ERP_SYNC"},
        )
        if ok and resp and "rows" in resp:
            resp["source"] = "GOOGLE_SHEETS_LIVE"
            resp["spreadsheet_url"] = LIVE_SHEET_URL
            return resp
        res = ingest_invoice_csv(conn, csv_text, "GSHEETS_ERP_SYNC")
        res["engine"] = "LOCAL_FALLBACK"
        res["source"] = "GOOGLE_SHEETS_LIVE"
        res["spreadsheet_url"] = LIVE_SHEET_URL
        return res
    finally:
        conn.close()


@app.post("/api/reset")
def reset_demo():
    summary = reset_demo_database()
    conn = _db()
    try:
        ensure_automations_tables(conn)
    finally:
        conn.close()
    return {"status": "reset_complete", "summary": summary}
