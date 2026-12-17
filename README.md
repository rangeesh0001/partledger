# PartLedger — Global Service Parts Cost, LSP Audit & n8n Control Platform

[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://python.org)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-111827?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-2.0-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Framer Motion](https://img.shields.io/badge/Framer%20Motion-Spring%20UI-FF5A36)](https://www.framer.com/motion/)
[![n8n Workflows](https://img.shields.io/badge/n8n-4%20Live%20Workflows-FF5A36?logo=n8n&logoColor=white)](n8n/)
[![Pytest](https://img.shields.io/badge/Pytest-7%2F7%20Passing-16A34A)](tests/test_partledger.py)

---

## Why This Project Exists (The Real-World Problem)

Imagine a bank's production server in Singapore fails at 2:00 AM, and its IT infrastructure provider has a strict **4-hour replacement SLA**. To meet that commitment, global service-parts teams maintain regional depots and Forward Stocking Locations (FSLs) across time zones (APAC, EMEA, Americas) stocked with high-value enterprise spares — NVMe drives, power supplies, RAID controllers, and system planar boards.

In practice, these teams quietly bleed margin across **three interconnected failure modes** that almost always sit in separate spreadsheets:

1. **Misplaced Inventory & Panic Expediting:** When a local FSL runs out of a critical spare, the hub has to fly a replacement from another region via emergency air freight — paying 8–10× standard courier cost and still risking a contractual SLA penalty if customs or transit runs late. Meanwhile, expensive slow-moving parts sit untouched in other hubs for months, tying up working capital and dragging down Inventory Turns.
2. **Silent 3PL / Carrier Billing Leakage:** Global logistics operations process thousands of carrier invoices every year across multiple Logistics Service Providers (DHL, FedEx, Kuehne+Nagel, DB Schenker, UPS). Industry studies show **5%–15% of freight invoices contain billing discrepancies** — outdated fuel surcharges, duplicate bills on the same shipment, unapproved detention/handling fees, or invoices submitted without proof of delivery. Manual spot-checking catches only a fraction; the rest gets paid automatically by Accounts Payable.
3. **Misdiagnosed Root Causes:** When emergency air-freight spend spikes, planners often react by blindly raising safety stock everywhere. In reality, many hub stockouts are not stocking-policy mistakes at all — they happen because an upstream component supplier delivered replenishment Purchase Orders **7 to 15 days late**.

**PartLedger** brings all three problems into one unified, n8n-driven control workspace built for a **Global Supply Chain Specialist** — turning fragmented ERP stock sheets, 3PL bills, and vendor PO logs into automated pre-payment audits, defensible S&OP stocking decisions, and CFO-ready financial reporting.

---

## Core Design Principles (Operations & Lean Thinking)

* **Separate Vendor Failures from Stocking Policy:** PartLedger explicitly links emergency air dispatches back to late supplier Purchase Orders before recommending safety-stock changes. Adding local inventory won't fix a chronically late vendor; fixing the supplier (or dual-sourcing) will.
* **Audit Upstream Before Cash Leaves the Building:** Instead of chasing carrier refunds months after payment, PartLedger shifts 3-way matching (Contracted Rate Card ↔ Shipment/ePOD ↔ Carrier Invoice) ahead of Accounts Payable release using an automated `n8n` gate (`WF-01`).
* **Active System of Action, Not a Passive Dashboard:** Dashboards report yesterday's losses. By routing CSV/Google Sheet ingestion, carrier disputes, supplier drift sweeps, and grounded AI queries through live **n8n workflows**, PartLedger automates the repetitive operational steps that normally consume 10+ hours of analyst time every week.

---

## Module-by-Module Product Walkthrough

### 1. AI → Smart Service Parts Hub (Executive Overview)
The main control view gives a Supply Chain Specialist an instant read on global network health across all 5 regional hubs (`Bengaluru`, `Singapore FSL`, `Frankfurt`, `London FSL`, `Dallas-Fort Worth`). Every metric and chart filters dynamically by Region, Hub, or Time Window (`30D / 90D / FY2026`). Users can cycle through regional hubs on the interactive Hub Visual, toggle directly into the **Budget-vs.-Actual Cost-to-Serve Waterfall**, scan the four core KPI pillars (`Carrier OTIF`, `Global SLA`, `Billing Accuracy`, `Budget Efficiency`), inspect live global dispatch corridors on the **Route Map**, or click straight into open flagged invoices on the right rail.

![PartLedger Smart Service Parts Hub](docs/screenshots/01_smart_hub_overview.png)

---

### 2. Service Parts Stocking vs. Air-Expedite Optimizer
Instead of guessing where to hold spare stock, this screen compares the **annual carrying cost** of keeping extra units at a local Forward Stocking Location against the **emergency air-freight premium and SLA breach penalties** incurred when that hub stocks out. Planners can adjust live sensitivity sliders (*Air Expedite Rate*, *Holding Cost Rate*, *Include SLA Penalties*) to stress-test assumptions, identify slow-moving overstocked parts (`Inventory Turns < 2x`) to free working capital, and click **Stage S&OP** to commit recommendations — immediately updating the projected Cost-to-Serve on the Executive Overview.

![Stocking Optimizer](docs/screenshots/02_stocking_optimizer.png)

---

### 3. LSP Carrier QBR Scorecard & Slide-Over 3-Way Match Audit Drawer
Logistics managers use the top **Carrier QBR Scorecard** to compare 3PL/LSP partners objectively on **OTIF vs. Contract Target**, **Billing Accuracy**, **ePOD Compliance**, and **Flagged Leakage** — assigning clear `A / B / C` performance grades and estimating savings from reallocating lanes off underperforming carriers. Clicking any flagged bill opens the **Slide-Over 3-Way Match Audit Drawer**, displaying a line-by-line comparison of contracted rate cards against billed charges (base freight, fuel surcharge, accessorials), ePOD verification, and any linked late supplier PO. Clicking **Dispute & Generate Claim Memo** fires live n8n workflow **`WF-02`**, drafts a formal carrier credit claim stamped with an Execution ID, and logs the action in the immutable audit trail.

![LSP & Freight Audit Drawer](docs/screenshots/03_lsp_freight_audit_drawer.png)

---

### 4. Upstream Supplier Lead-Time Drift & Expedite Root-Cause Trace
When Cost-to-Serve runs over budget, Finance and Operations need to know *why*. This view breaks emergency air expedites into three root causes (**Understocked FSL Policy**, **Supplier PO Delay**, and **Demand Spike**) and ranks all 8 hardware component suppliers by promised-vs.-actual lead-time drift and Supplier OTIF. Clicking any supplier filters the bottom traceability ledger to show the exact chain: **Late Vendor PO → Regional Hub Stockout → Emergency Air Shipment → Carrier Invoice**.

![Supplier Root Cause](docs/screenshots/04_supplier_root_cause.png)

---

### 5. Closed-Loop n8n Automations Control Center
To bridge analytics and real-world execution, PartLedger includes an embedded **n8n Automations Hub** showing all four active workflows as interactive node pipelines. Operators can toggle any playbook **Armed / Paused**, bind a custom live n8n webhook URL, export any workflow as a standard `.json` file for n8n import, or click **Test Run** to watch the execution pulse traverse each node live and inspect the exact dispatched JSON payload in the execution ledger below.

![n8n Automations Hub](docs/screenshots/05_n8n_automations_hub.png)

---

### 6. Live Google Sheet ERP Sync, Upload V2 & CFO Excel Pack
Real supply chain teams live in spreadsheets. This workspace connects directly to a live **Google Sheet** (`Live_Carrier_Invoices` and `Live_Dispute_Log`) alongside a tactile drag-and-drop CSV intake pill. Syncing the Google Sheet or dropping a carrier batch triggers **n8n `WF-01`**, auditing every row against contracted rate cards in milliseconds and displaying caught defects immediately. On the right, a 1-click export builds a **6-tab formula-driven Excel workbook (`openpyxl`)** with live `=SUM` and variance formulas ready for Finance review or Power BI ingestion, followed by the full SQLite compliance audit trail.

![Upload V2 & Google Sheet Sync](docs/screenshots/06_upload_v2_google_sheets.png)

---

### 7. Live Local n8n Workflow Execution Monitor (`localhost:5678`)
Every live button press in PartLedger — Google Sheet sync, CSV upload, invoice dispute, supplier sweep, and AI Copilot query — routes synchronously through the local n8n runtime on port `5678`. Opening `http://localhost:5678` alongside the web app shows every standard `n8n/*.json` workflow executing in real time with sequential Execution IDs and node-by-node latency traces.

![Live n8n Engine :5678](docs/screenshots/07_live_n8n_engine_5678.png)

---

## System Architecture & n8n Flowchart

The platform is organized into four cleanly separated layers: **Operational Data Sources** (Live Google Sheets, CSV batches, benchmark-grounded global spares data) → **Live n8n Automation Engine (`:5678`)** → **FastAPI + SQLite WAL Core (`:8000`)** → **Next.js 15 + Framer Motion Workspace (`:3000`)**.

![PartLedger System & n8n Architecture Flowchart](docs/architecture/partledger_architecture_flowchart.png)

---

## Cross-Functional Operational Process Flow (4 Swimlanes)

The swimlane diagram below illustrates how work flows across external **Carriers & Suppliers**, the **n8n Automation Engine**, the **Supply Chain Specialist**, and **Finance / Accounts Payable** — closing the loop from invoice arrival to pre-payment AP Hold, dispute claim recovery, S&OP buffer staging, and executive reporting.

![PartLedger Operational Process Flow](docs/architecture/partledger_process_flow.png)

---

## Lean Value Stream Map (VSM) — Before vs. After

Using Lean Operations Value Stream Mapping, PartLedger contrasts the traditional **Current-State manual process** (4 disconnected Excel sheets, 15% spot-check coverage, 16.5-day audit-to-dispute cycle, reactive air expediting) against the **Future-State automated flow** (100% pre-payment 3-way match in under a second, proactive supplier drift sweeps, and <15-minute dispute resolution).

![PartLedger Lean VSM Before vs After](docs/architecture/partledger_vsm_before_after.png)

### Verified FY2026 Simulation Impact (Before vs. After)

Modeled across **5 global regional hubs**, **30 enterprise IT spare parts**, **8 suppliers**, **543 vendor POs**, **3,964 service orders**, and **4,003 carrier invoices** (grounded in published 19%–24% spare-parts carrying cost and 3%–7% freight leakage benchmarks, verified by `7/7` passing `pytest` tests):

| Operational / Financial Dimension | Before (Manual Ops) | After (PartLedger + n8n) | Verified Impact |
| :--- | :---: | :---: | :---: |
| **Annual Cost-to-Serve** | `$1,469,325` (`+13.5%` over `$1.295M` budget) | **`$1,079,321`** *(projected)* | **`-$390,004 / yr` (`-26.5%`) — under budget** |
| **Stocking & Expedite Optimization** | `777` reactive air expedites | `16` FSL buffers + `7` slow-mover trims | **`$356,724 / yr` (`24.3%`) savings** |
| **Net Working Capital** | `$1.04M` stock (`6.76x` turns / `54.0d` DIO) | Rebalanced across 5 regional hubs | **`$235,050` net WC freed** |
| **3-Way Freight Audit Coverage** | ~`15%` manual spot checks | **`100%`** pre-payment n8n audit (`WF-01`) | **`7.99%` defects (`$33,281` / `4.36%` leakage)** |
| **Audit-to-Dispute Cycle Time** | `16.5 days` (`13h` VA / `16d` NVA wait) | **`< 15 minutes`** (`WF-01` + `WF-02`) | **`-99.9%` cycle lead time** |
| **PO-Delay Stockout Traceability** | Untracked firefighting | Daily `WF-03` vendor drift sweep (`>= +4d`) | **`360` expedites traced to late POs** |

---

## Live n8n Workflow Suite (`n8n/`)

All four workflows are stored as standard importable n8n JSON files and execute synchronously behind the web UI:

| Workflow | Blueprint File | Live Webhook Path | Operational Role |
| :--- | :--- | :--- | :--- |
| **WF-01** | [01_freight_invoice_auto_audit.json](n8n/01_freight_invoice_auto_audit.json) | `POST /webhook/partledger-invoice-intake` | Parses Google Sheet / CSV bills, runs JS 3-way rate-card + ePOD audit, places AP Hold, commits to SQLite |
| **WF-02** | [02_carrier_dispute_chase_loop.json](n8n/02_carrier_dispute_chase_loop.json) | `POST /webhook/partledger-carrier-dispute` | Runs P1/P2 policy gate, drafts formal Carrier Claim Memo with Exec ID, arms 10-day credit-memo SLA chase |
| **WF-03** | [03_supplier_drift_early_warning.json](n8n/03_supplier_drift_early_warning.json) | `POST /webhook/partledger-supplier-sweep` | Isolates suppliers drifting `>= +4.0d` late and escalates pre-stockout procurement actions |
| **WF-04** | [04_weekly_cfo_cost_pack.json](n8n/04_weekly_cfo_cost_pack.json) | `POST /webhook/partledger-ai-agent` | Powers Floating AI Sidebar (`Ctrl+J`) & Top Prompt Bar with 0%-hallucination SQL-grounded answers |

---

## Assumptions, Limitations & Enterprise Production Roadmap

* **Simulated vs. Live Data:** The FY2026 ledger is a deterministic, benchmark-grounded simulation built for transparent portfolio evaluation (no proprietary company data is used), paired with a real editable Google Sheet feed to demonstrate live ingestion.
* **Enterprise Rollout Path:** In a production corporate environment (e.g., IBM TLS / SAP landscape), the SQLite/Google Sheet connectors swap cleanly to **SAP MM/TM or Kinaxis** exports and **EDI 210/214** carrier invoice feeds, adding multi-currency FX conversion, Incoterms/customs clearance milestones, and role-based approval tiers for AP holds and S&OP buffer changes.

---

## Deep-Dive Documentation

* **[End-to-End Architecture & n8n Framework](docs/PARTLEDGER_FRAMEWORK.md)** — relational schema, closed-loop automation design & commercial SaaS value model
* **[Lean VSM, 8-Waste & Before/After Analysis](docs/VSM_AND_BEFORE_AFTER.md)** — Current vs. Future State VSM, DOWNTIME 8-waste & ECRS breakdown
* **[Complete File-by-File Code Breakdown](docs/CODE_BREAKDOWN.md)** — full technical walkthrough of backend engines, n8n workflows, frontend motion UI & automated tests

---

## Quick Start (3 Live Services)

```bash
# 1. Install Python dependencies, seed FY2026 SQLite database & run all 7 unit tests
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
