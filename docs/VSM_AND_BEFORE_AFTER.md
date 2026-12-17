# PartLedger — Lean Value Stream Map (VSM) & Before vs. After Analysis

![Lean Value Stream Map — Before vs. After PartLedger + n8n](architecture/partledger_vsm_before_after.png)

---

## 1. Before vs. After Executive Impact Summary (FY2026 Simulation)

> *All figures below are verified by automated unit tests (`pytest -v tests/test_partledger.py`) on the benchmark-grounded FY2026 global service-parts simulation (5 regional hubs · 30 IT spare parts · 8 suppliers · 3,964 service orders · 4,003 carrier invoices).*

| Operational / Financial Dimension | Before (Manual Spreadsheet Ops) | After (PartLedger + Live n8n) | Quantified Improvement |
| :--- | :---: | :---: | :---: |
| **Annual Cost-to-Serve** | `$1,469,325` (`+13.5%` over `$1.295M` budget) | **`$1,079,321`** *(projected post-action)* | **`-$390,004 / yr` (`-26.5%`) — back under budget** |
| **Stocking & Transport Optimization** | Reactive emergency air flights (`777` expedites) | `16` FSL buffer adds + `7` slow-mover trims | **`$356,724 / yr`** (`24.3%` CTS savings) |
| **Net Working Capital Impact** | `$1,041,973` tied in misallocated stock (`6.76x` turns) | Excess slow-mover stock rebalanced (`$295K` freed vs `$60K` added) | **`$235,050`** net working capital freed |
| **Freight Invoice Audit Coverage** | ~`15%` manual Excel spot-check | **`100%`** automated pre-payment 3-way match (`WF-01`) | **`+85 pp` audit coverage** |
| **Freight Billing Leakage Caught** | `$0` caught pre-pay (`4.36%` leaked silently) | **`$33,281`** (`7.99%` / `320` bills flagged pre-pay) | **100% of 4 defect classes intercepted** |
| **Audit-to-Dispute Lead Time** | `16.5 days` (`13 hrs` VA / `16.0d` NVA wait) | **`< 15 minutes`** (`WF-01` + `WF-02` closed loop) | **`-99.9%` cycle lead time** |
| **Supplier Delay Visibility** | Discovered after 4-hr client SLA breaches | Daily `07:00 UTC` n8n sweep (`WF-03`, drift `>= +4.0d`) | **Proactive trace across `360` PO-delay expedites** |
| **Executive CFO Reporting** | `4 hrs/week` manual Excel stitching | **1-click 6-tab formula Excel pack (`openpyxl`)** | **`~200 hrs/yr`** analyst time reclaimed |

---

## 2. Lean 8-Waste (DOWNTIME) Elimination Breakdown

| Lean Waste | Current State ("Before") | Kaizen Countermeasure in PartLedger ("After") |
| :--- | :--- | :--- |
| **Defects** | `7.99%` of carrier bills overcharged (fuel cap drift, duplicate shipment IDs, unauthorized detention, missing ePOD) | Automated **n8n `WF-01` 3-Way Match Gate** validates 100% of invoices against contracted rate cards before AP release |
| **Waiting** | `16.0 days` inter-stage queue wait between bill receipt, spot check, dispute email, and CFO reporting | Event-driven **n8n webhooks (`WF-01`–`WF-04`)** execute in `< 100 ms` with automatic 10-day credit-memo SLA timers |
| **Inventory (Excess & Shortage)** | Simultaneous understocking on `16` critical 4-Hr SKU-hubs and overstocking on `7` slow-movers (`< 2x` turns) | **Stocking vs. Air-Expedite Optimizer** balances local carrying cost vs. emergency air premium + SLA penalty |
| **Motion / Over-processing** | Specialists toggling across 4 disconnected spreadsheets (ERP stock, 3PL PDFs, vendor POs, finance variance) | Unified **Next.js Control Workspace**, `Ctrl+K` Command Search, live **Google Sheets ERP Sync**, and `Ctrl+J` SQL Copilot |
| **Unused Talent** | Supply chain analysts doing manual `VLOOKUP` reconciliation instead of vendor & carrier negotiations | Automated auditing & dispute claim drafting frees analysts for QBR carrier reallocation & supplier dual-sourcing |

---

## 3. ECRS Process Redesign Summary

* **Eliminate:** Manual invoice spot-checks, copy-pasted dispute emails, and manual CSV re-typing (eliminated via Google Sheets sync + `WF-01` / `WF-02`).
* **Combine:** Unified Cost-to-Serve Waterfall, Inventory Turns/DIO, LSP Carrier QBRs, and Upstream Supplier Root-Cause Lineage into one relational SQLite ledger.
* **Rearrange:** Shifted freight auditing **upstream before Accounts Payable release** (pre-payment AP Hold instead of post-payment chase).
* **Simplify:** Replaced 4 spreadsheets with 1-click **Stage S&OP**, 1-click **Dispute & Claim Memo**, and 1-click **6-Tab Formula Excel/Power BI Pack**.
