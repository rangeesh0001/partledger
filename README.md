# PartLedger — Global Service Parts Cost, LSP Audit & n8n Control Platform

[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://python.org)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-111827?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-2.0-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Framer Motion](https://img.shields.io/badge/Framer%20Motion-Spring%20UI-FF5A36)](https://www.framer.com/motion/)
[![n8n Workflows](https://img.shields.io/badge/n8n-4%20Live%20Workflows-FF5A36?logo=n8n&logoColor=white)](n8n/)
[![Pytest](https://img.shields.io/badge/Pytest-7%2F7%20Passing-16A34A)](tests/test_partledger.py)

**PartLedger** is a standalone, n8n-orchestrated enterprise supply chain product built to solve the three biggest cost leaks in global IT/cloud aftermarket service-parts networks (4-hour & Next-Business-Day SLAs):

1. **Wrong parts in the wrong regional hub** → forcing costly emergency air-freight expedites while slow-movers lock up working capital.
2. **3PL / LSP carrier billing leakage** → ~8% of carrier invoices contain fuel-cap drift, duplicate bills, unapproved accessorials, or missing ePODs.
3. **Upstream supplier lead-time drift** → chronically late vendor POs triggering downstream hub stockouts and SLA breach penalties.

---

## Live Application Output Screenshots

### 1. AI → Smart Service Parts Hub (Overview Bento)
![PartLedger Smart Service Parts Hub](docs/screenshots/01_smart_hub_overview.png)

### 2. Service Parts Stocking vs. Air-Expedite Optimizer (S&OP Staging)
![Stocking Optimizer](docs/screenshots/02_stocking_optimizer.png)

### 3. LSP Carrier QBR Scorecard & Slide-Over 3-Way Match Audit Drawer
![LSP & Freight Audit Drawer](docs/screenshots/03_lsp_freight_audit_drawer.png)

### 4. Upstream Supplier Lead-Time Drift & Expedite Root-Cause Trace
![Supplier Root Cause](docs/screenshots/04_supplier_root_cause.png)

### 5. Closed-Loop n8n Automations Control Center
![n8n Automations Hub](docs/screenshots/05_n8n_automations_hub.png)

### 6. Tactile Upload Animation V2 & Live Google Sheet ERP Sync
![Upload V2 & Google Sheet Sync](docs/screenshots/06_upload_v2_google_sheets.png)

### 7. Live Local n8n Workflow Execution Monitor (`localhost:5678`)
![Live n8n Engine :5678](docs/screenshots/07_live_n8n_engine_5678.png)

---

## System Architecture & n8n Flowchart

![PartLedger System & n8n Architecture Flowchart](docs/architecture/partledger_architecture_flowchart.png)

---

## Cross-Functional Operational Process Flow (4 Swimlanes)

![PartLedger Operational Process Flow](docs/architecture/partledger_process_flow.png)

---

## Lean Value Stream Map (VSM) — Before vs. After

![PartLedger Lean VSM Before vs After](docs/architecture/partledger_vsm_before_after.png)

### Verified FY2026 Simulation Impact (Before vs. After)

Modeled across **5 global regional hubs** (Bengaluru, Singapore FSL, Frankfurt, London FSL, Dallas-Fort Worth), **30 enterprise IT spare parts**, **8 suppliers**, **543 vendor POs**, **3,964 service orders**, and **4,003 carrier invoices** (grounded in published 19–24% spare-parts carrying cost and 3–7% freight leakage benchmarks):

| Metric | Before (Manual Ops) | After (PartLedger + n8n) | Verified Impact |
| :--- | :---: | :---: | :---: |
| **Annual Cost-to-Serve** | `$1,469,325` (`+13.5%` over `$1.295M` budget) | **`$1,079,321`** *(projected)* | **`-$390,004 / yr` (`-26.5%`)** |
| **Stocking & Expedite Optimization** | `777` reactive air expedites | `16` FSL buffers + `7` slow-mover trims | **`$356,724 / yr` (`24.3%`) savings** |
| **Net Working Capital** | `$1.04M` stock (`6.76x` turns / `54.0d` DIO) | Rebalanced across 5 hubs | **`$235,050` net WC freed** |
| **3-Way Freight Audit Coverage** | ~`15%` manual spot checks | **`100%`** pre-payment n8n audit (`WF-01`) | **`7.99%` defects (`$33,281` / `4.36%` leakage)** |
| **Audit-to-Dispute Cycle Time** | `16.5 days` (`13h` VA / `16d` NVA wait) | **`< 15 minutes`** (`WF-01` + `WF-02`) | **`-99.9%` lead time** |
| **PO-Delay Stockout Traceability** | Untracked firefighting | Daily `WF-03` vendor drift sweep (`>= +4d`) | **`360` expedites traced to late POs** |

---

## Live n8n Workflow Suite (`n8n/`)

Every core button in the web app executes synchronously through real n8n webhook workflows:

| Workflow | File | Live Webhook Path | Responsibility |
| :--- | :--- | :--- | :--- |
| **WF-01** | [01_freight_invoice_auto_audit.json](n8n/01_freight_invoice_auto_audit.json) | `POST /webhook/partledger-invoice-intake` | Parses Google Sheet / CSV bills, runs JS 3-way rate-card + ePOD audit, places AP Hold, commits to SQLite |
| **WF-02** | [02_carrier_dispute_chase_loop.json](n8n/02_carrier_dispute_chase_loop.json) | `POST /webhook/partledger-carrier-dispute` | Policy gate (`P1/P2`), drafts Carrier Claim Memo with Exec ID, arms 10-day credit-memo SLA chase |
| **WF-03** | [03_supplier_drift_early_warning.json](n8n/03_supplier_drift_early_warning.json) | `POST /webhook/partledger-supplier-sweep` | Isolates vendors drifting `>= +4.0d` late and generates pre-stockout procurement escalations |
| **WF-04** | [04_weekly_cfo_cost_pack.json](n8n/04_weekly_cfo_cost_pack.json) | `POST /webhook/partledger-ai-agent` | Powers Floating AI Sidebar (`Ctrl+J`) & Top Prompt Bar with 0%-hallucination SQL-grounded answers |

---

## Deep-Dive Documentation

* **[End-to-End Architecture & n8n Framework](docs/PARTLEDGER_FRAMEWORK.md)** — relational schema, closed-loop automation design & commercial SaaS value model
* **[Lean VSM, 8-Waste & Before/After Analysis](docs/VSM_AND_BEFORE_AFTER.md)** — Current vs. Future State VSM, DOWNTIME wastes & ECRS breakdown
* **[Complete File-by-File Code Breakdown](docs/CODE_BREAKDOWN.md)** — full technical walkthrough of backend engines, n8n workflows, frontend motion UI & unit tests

---

## Quick Start (3 Live Services)

```bash
# 1. Install Python dependencies, seed FY2026 SQLite database & run all 7 tests
pip install -r backend/requirements.txt
python -m backend.seed_db
python -m pytest -v tests/test_partledger.py

# 2. Terminal 1 — Start Live n8n Workflow Execution Runtime (:5678)
node n8n-runtime/server.mjs

# 3. Terminal 2 — Start FastAPI Backend (:8000)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

# 4. Terminal 3 — Start Next.js 15 Enterprise SaaS Frontend (:3000)
cd frontend && npm install && npm run build && npm run start
```

On Windows, double-click **`start_partledger.bat`** and open:
* **PartLedger Web App:** `http://localhost:3000`
* **Live n8n Execution Monitor:** `http://localhost:5678`

---

## Author
**Rangeesh S.R** — MBA (Lean Operations), CHRIST (Deemed to be University), Bengaluru · B.Tech (Honours) AI & Data Science, Anna University  
GitHub: [@rangeesh0001](https://github.com/rangeesh0001)
