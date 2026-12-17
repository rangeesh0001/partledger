# PartLedger — End-to-End Product & n8n Automation Framework

## 1. Where the Data Lives
* **Live Relational Database:** `data/partledger.db` (SQLite in WAL mode — zero external server needed, persists all user decisions).
* **Deterministic Benchmark Seeder:** `backend/seed_db.py` (reconstructs FY2026 deterministically on 1-click Reset).
* **Schema (11 Relational Tables):**
  1. `regional_hubs` (5 global hubs across APAC/EMEA/Americas with time zones & budgets)
  2. `parts_master` (30 enterprise IT spare parts: Servers, Storage, Power, Networking, Security)
  3. `suppliers` (8 hardware suppliers with contracted lead times & risk flags)
  4. `purchase_orders` (543 vendor POs with promised vs. actual lead-time drift & price variance)
  5. `inventory_snapshots` (1,800 monthly Hub × SKU COGS, average stock value, and carrying cost rows)
  6. `carriers` & `carrier_rate_cards` (5 global 3PL/LSP carriers with contracted base/per-kg/fuel-cap/accessorial rules)
  7. `service_orders` (3,964 client dispatches with 4-Hr/NBD SLAs, stockout root causes, and linked late POs)
  8. `shipments_invoices` (4,003 carrier bills with 3-way match audit findings & dispute memos)
  9. `staged_stocking_decisions` (persistent S&OP staging queue)
  10. `audit_trail` (immutable compliance log of every user & automation action)
  11. `automation_workflows` & `automation_runs` (live n8n webhook bindings + execution trace history)

---

## 2. End-to-End Product & n8n Closed-Loop Architecture

```mermaid
flowchart LR
  subgraph Sources["1. Operational & External Feeds"]
    S1["Carrier CSV / Email Bills"]
    S2["ERP / WMS Stock & Orders"]
    S3["Vendor PO Receipts"]
  end

  subgraph Core["2. PartLedger Core Engine (FastAPI + SQLite)"]
    DB[("SQLite WAL Ledger\n11 Relational Tables")]
    E1["3-Way Freight Audit Engine"]
    E2["Stocking vs. Air-Expedite Optimizer"]
    E3["Supplier Root-Cause Tracer"]
    E4["Grounded SQL AI Assistant"]
    E5["6-Tab Formula Excel Pack"]
  end

  subgraph N8N["3. n8n Closed-Loop Automation Layer"]
    W1["WF-01: Auto-Audit Gate\n(AP Hold vs. Auto-Release)"]
    W2["WF-02: Carrier Dispute Loop\n(Claim Email + 10-Day Chase)"]
    W3["WF-03: Supplier Drift Early Warning\n(Daily 07:00 UTC Escalation)"]
    W4["WF-04: Weekly CFO Brief\n(Monday Digest + XLSX)"]
  end

  subgraph UI["4. Commercial SaaS Workspace (Next.js)"]
    U1["Smart Hub Bento + AI Copilot"]
    U2["Actionable Audit Drawer"]
    U3["S&OP Stocking Staging"]
    U4["n8n Automations Control Center"]
  end

  S1 --> W1 --> E1 --> DB
  S2 --> DB
  S3 --> DB
  DB --> E2 & E3 & E4 & E5
  E1 & E2 & E3 & E4 & E5 --> UI
  U2 -- "Click Dispute" --> W2
  W3 -- "Daily Cron" --> E3
  W4 -- "Weekly Cron" --> E5
```

---

## 3. Why Customers Pay for This (Dashboard vs. Sellable Product)
| Plain Analytics Dashboard | PartLedger + n8n Closed-Loop Product |
| :--- | :--- |
| Shows past freight overcharges on a chart | **WF-01** intercepts dirty carrier bills *before* AP payment and places automated holds (`$33.3K` leakage) |
| Specialist manually writes dispute emails | **WF-02** fires formal Carrier Claim Memos on 1 click and auto-chases overdue credit memos after 10 business days |
| Planner discovers vendor delays after SLA breaches | **WF-03** sweeps supplier lead-time drift daily at 07:00 UTC and alerts Procurement & Hubs *before* stockouts hit |
| Analyst spends 6 hrs/week stitching Excel reports | **WF-04** compiles and emails the 6-tab formula-driven CFO Cost-to-Serve workbook every Monday at 08:00 UTC |
| Generic ROI claims | Live **Commercial Value Tracker**: `$390K/yr` total addressable savings (`$356.7K` Stocking + `$33.3K` Audit) with real-time captured `$` tracking |

---

## 4. Importing the 4 Workflows into n8n
All 4 production-ready n8n blueprints are stored in `n8n/`:
1. `n8n/01_freight_invoice_auto_audit.json`
2. `n8n/02_carrier_dispute_chase_loop.json`
3. `n8n/03_supplier_drift_early_warning.json`
4. `n8n/04_weekly_cfo_cost_pack.json`

Import any JSON file directly in n8n (**Workflows → Import from File**), paste its live Webhook URL inside PartLedger's **Automations (n8n)** tab, or run any playbook immediately using PartLedger's built-in local n8n execution engine.
