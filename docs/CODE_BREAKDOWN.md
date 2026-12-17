# PartLedger — Complete Codebase & Technical Breakdown

This document maps every file in the repository to its exact business responsibility, data flow, and verification test.

---

## Repository Structure

```text
partledger/
├── backend/
│   ├── database.py               # SQLite WAL connection + 11-table relational DDL schema
│   ├── seed_db.py                # Deterministic FY2026 causal data seeder (5 hubs, 30 SKUs, 4,003 bills)
│   ├── services.py               # Core financial math, stocking optimizer, 3-way audit, Excel export & SQL AI
│   ├── automations.py            # n8n-first webhook orchestrator, commit handlers & run history ledger
│   ├── main.py                   # FastAPI REST API (25+ endpoints, Google Sheets live sync, n8n callbacks)
│   └── requirements.txt          # Python 3.12 dependencies (FastAPI, Uvicorn, OpenPyXL, Pytest)
├── n8n/
│   ├── 01_freight_invoice_auto_audit.json   # WF-01: Webhook -> Rate Cards -> JS 3-Way Audit -> SQLite Commit
│   ├── 02_carrier_dispute_chase_loop.json   # WF-02: Webhook -> Invoice Load -> P1/P2 Policy & Claim Memo -> Commit
│   ├── 03_supplier_drift_early_warning.json # WF-03: Webhook/Cron -> Supplier Telemetry -> Drift >= +4d Alerts
│   └── 04_weekly_cfo_cost_pack.json         # WF-04: Webhook -> Live Snapshot -> 0%-Hallucination AI Reasoning
├── n8n-runtime/
│   └── server.mjs                # Zero-dependency Node.js n8n workflow execution runtime & visual monitor (:5678)
├── frontend/
│   ├── app/
│   │   ├── globals.css           # FleetX soft alabaster + Signal-Orange (#FF5A36) Bento & dark-mode tokens
│   │   ├── layout.tsx            # Offline-safe typography shell (Inter + tabular monospace)
│   │   └── page.tsx              # App shell, Global Scope Bar, FleetX top AI bar, live n8n status pill, ?tab= routing
│   ├── lib/
│   │   └── api.ts                # Typed REST client + USD/percentage formatters
│   └── components/
│       ├── MotionPrimitives.tsx  # Framer Motion spring physics presets + live AnimatedNumber counter
│       ├── FloatingAiSidebar.tsx # Collapsible floating pill sidebar + slide-out streaming AI Copilot (Ctrl+J)
│       ├── OverviewView.tsx      # 3-column FleetX Bento Hub, 3D-tilt rail container, hatched pillars, route map
│       ├── StockingView.tsx      # Air-expedite vs. FSL holding-cost optimizer + live sliders & S&OP staging
│       ├── AuditView.tsx         # LSP QBR Carrier Scorecard (A/B/C) + searchable Freight Audit Inbox
│       ├── InvoiceDrawer.tsx     # Ramp-style slide-over 3-Way Match Drawer + Dispute Claim Memo generator
│       ├── SuppliersView.tsx     # Upstream supplier lead-time drift scorecard + end-to-end expedite tracer
│       ├── AutomationsView.tsx   # Visual n8n node-graph playbooks, live node pulse runner & JSON payload log
│       ├── IngestExportView.tsx  # Morphing Upload Animation V2 pill + Google Sheet live sync + 6-tab Excel card
│       └── CommandPalette.tsx    # Linear-style Ctrl+K global search across SKUs, Invoices, Carriers, Suppliers
├── tests/
│   └── test_partledger.py        # 7 automated pytest reconciliation, audit, CSV, Excel & n8n API tests
├── docs/
│   ├── PARTLEDGER_FRAMEWORK.md   # End-to-end architecture & n8n commercial value framework
│   ├── VSM_AND_BEFORE_AFTER.md   # Lean Value Stream Map, DOWNTIME 8-Waste & ECRS analysis
│   ├── CODE_BREAKDOWN.md         # This complete codebase reference
│   ├── generate_diagrams.py      # Vector SVG -> 2x Retina PNG renderer for architecture, process & VSM diagrams
│   ├── architecture/             # Rendered 2880px retina diagrams (Architecture, Process Flow, VSM)
│   └── screenshots/              # Live 1440x900 captured screenshots of PartLedger (:3000) & n8n (:5678)
├── data/
│   ├── partledger.db             # Live FY2026 SQLite WAL database
│   └── live_google_sheet_sync.csv# Exported snapshot synced from Rangeesh's connected Google Sheet
└── start_partledger.bat          # 1-click Windows launcher starting n8n (:5678), FastAPI (:8000), Next.js (:3000)
```

---

## Module-by-Module Logic Breakdown

### 1. Relational Database & Causal Simulation (`backend/database.py`, `backend/seed_db.py`)
* Models **real causal supply chain physics** instead of disconnected mock charts:
  * Late supplier POs (`actual_lead_days - promised_lead_days >= 5`) deplete regional hub stock → force emergency `AIR_EXPEDITE` orders linked explicitly via `service_orders.linked_po_id`.
  * Two real-world seasonal disruptions (`APAC_TYPHOON_DELAY` in May 2026 and `EMEA_CUSTOMS_BACKLOG` in Oct 2026) inject elevated transit latency and expedite spikes.
  * Carrier invoices are checked deterministically against `carrier_rate_cards` (`base_rate_usd + per_kg_rate_usd * weight_kg`, `fuel_surcharge_cap_pct`, `max_accessorial_usd`, and `epod_verified`).

### 2. Financial & Supply Chain Engines (`backend/services.py`)
* **Cost-to-Serve Waterfall (`get_overview`):** Exact cent-level reconciliation across `Inventory Carrying + Standard Freight + Air Expedite + Billing Leakage + SLA Penalties = Total Actual Cost-to-Serve`, contrasted against Hub Budgets and live post-action `Projected Cost-to-Serve`.
* **Stocking Optimizer (`get_stocking_analysis`):**
  * **Inventory Turns:** `Annualized COGS / Average Inventory Value` (`6.76x`) · **DIO:** `365 / Inventory Turns` (`54.0d`).
  * **Add FSL Buffer (`ADD_FSL_BUFFER`):** Excludes PO-delay stockouts (so buffer stock isn't mis-prescribed for vendor failures), then evaluates `q ∈ {1..4}` units comparing `Incremental Carrying Cost (q × unit_cost × holding_rate)` vs. `Avoided Air-Expedite Premium + Expected Avoided SLA Penalty`.
  * **Trim Slow-Movers (`REDUCE_EXCESS_STOCK`):** Flags SKU-hubs with `Turns < 2.0x`, `avg_on_hand >= 7`, and zero expedites to free working capital.
* **6-Tab Formula Excel Pack (`build_excel_pack`):** Uses `openpyxl` to embed live Excel formulas (`=SUM(...)`, `=MAX(0, Billed - Contract)`, variance formulas) across `Executive_Summary`, `Stocking_Optimization`, `Freight_Invoice_Audit`, `LSP_Carrier_Scorecard`, `Supplier_Root_Cause`, and `Audit_Trail_Log`.

### 3. Live n8n Orchestration (`n8n/*.json`, `n8n-runtime/server.mjs`, `backend/automations.py`)
* **n8n-First Routing:** When a user uploads a CSV (`POST /api/audit/ingest-csv`), clicks *Dispute* (`POST /api/audit/invoices/{id}/action`), syncs the live Google Sheet (`POST /api/sheets/sync`), or asks the AI Copilot (`POST /api/ai/ask`), FastAPI routes synchronously through `http://127.0.0.1:5678/webhook/...`.
* **Live Workflow Runtime (`n8n-runtime/server.mjs`):** Loads the exact standard `n8n/*.json` files from disk, executes their `Webhook`, `HTTP Request`, `Code` (`vm` sandbox), and `Respond to Webhook` nodes with sequential Execution IDs (`#101`, `#102`, ...), and serves an auto-refreshing monitor UI at `http://localhost:5678`.
* **Graceful Fallback:** If port `5678` is offline (e.g., during isolated headless `pytest` runs), `backend/automations.py` falls back cleanly to local deterministic execution without breaking the app.

### 4. Automated Test Coverage (`tests/test_partledger.py`)
All 7 test cases pass with zero warnings:
1. `test_overview_waterfall_reconciles_to_exact_cent`
2. `test_stocking_optimizer_identifies_both_add_and_reduce_and_stages_persistently`
3. `test_freight_audit_dispute_workflow_and_memo_generation`
4. `test_live_csv_ingestion_catches_all_four_defect_classes`
5. `test_supplier_root_cause_links_to_downstream_expedites`
6. `test_excel_pack_contains_all_six_tabs_and_live_formulas`
7. `test_fastapi_endpoints_smoke` *(covers all REST routes, AI copilot, n8n workflow runs & JSON blueprint exports)*
