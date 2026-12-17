"""Database connection helpers and schema initialization for PartLedger."""
from __future__ import annotations

import os
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DEFAULT_DB_PATH = DATA_DIR / "partledger.db"


def get_db_path() -> Path:
    env_path = os.environ.get("PARTLEDGER_DB_PATH")
    if env_path:
        return Path(env_path)
    return DEFAULT_DB_PATH


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    path = db_path or get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS regional_hubs (
    hub_id TEXT PRIMARY KEY,
    hub_name TEXT NOT NULL,
    region TEXT NOT NULL,
    country TEXT NOT NULL,
    timezone TEXT NOT NULL,
    hub_type TEXT NOT NULL,
    annual_budget_usd REAL NOT NULL,
    storage_cost_per_unit_month REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS parts_master (
    sku TEXT PRIMARY KEY,
    part_name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit_cost_usd REAL NOT NULL,
    weight_kg REAL NOT NULL,
    abc_class TEXT NOT NULL,
    ved_class TEXT NOT NULL,
    sla_tier TEXT NOT NULL,
    holding_cost_rate REAL NOT NULL,
    sla_penalty_usd REAL NOT NULL,
    primary_supplier_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suppliers (
    supplier_id TEXT PRIMARY KEY,
    supplier_name TEXT NOT NULL,
    region TEXT NOT NULL,
    contracted_lead_days INTEGER NOT NULL,
    tier TEXT NOT NULL,
    risk_flag TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    po_id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL,
    hub_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    order_date TEXT NOT NULL,
    promised_date TEXT NOT NULL,
    actual_receipt_date TEXT NOT NULL,
    promised_lead_days INTEGER NOT NULL,
    actual_lead_days INTEGER NOT NULL,
    lead_time_drift_days INTEGER NOT NULL,
    ordered_qty INTEGER NOT NULL,
    received_qty INTEGER NOT NULL,
    contract_unit_cost REAL NOT NULL,
    invoiced_unit_cost REAL NOT NULL,
    on_time INTEGER NOT NULL,
    in_full INTEGER NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (hub_id) REFERENCES regional_hubs(hub_id),
    FOREIGN KEY (sku) REFERENCES parts_master(sku)
);

CREATE TABLE IF NOT EXISTS inventory_snapshots (
    snapshot_id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    hub_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    on_hand_qty INTEGER NOT NULL,
    target_stock_qty INTEGER NOT NULL,
    monthly_demand_qty INTEGER NOT NULL,
    monthly_cogs_usd REAL NOT NULL,
    avg_inventory_value_usd REAL NOT NULL,
    carrying_cost_usd REAL NOT NULL,
    UNIQUE(month, hub_id, sku),
    FOREIGN KEY (hub_id) REFERENCES regional_hubs(hub_id),
    FOREIGN KEY (sku) REFERENCES parts_master(sku)
);

CREATE TABLE IF NOT EXISTS carriers (
    carrier_id TEXT PRIMARY KEY,
    carrier_name TEXT NOT NULL,
    service_tier TEXT NOT NULL,
    regions_served TEXT NOT NULL,
    contract_otif_target REAL NOT NULL,
    contract_billing_acc_target REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS carrier_rate_cards (
    rate_id TEXT PRIMARY KEY,
    carrier_id TEXT NOT NULL,
    region TEXT NOT NULL,
    mode TEXT NOT NULL,
    base_rate_usd REAL NOT NULL,
    per_kg_rate_usd REAL NOT NULL,
    fuel_surcharge_cap_pct REAL NOT NULL,
    max_accessorial_usd REAL NOT NULL,
    guaranteed_transit_hours INTEGER NOT NULL,
    FOREIGN KEY (carrier_id) REFERENCES carriers(carrier_id)
);

CREATE TABLE IF NOT EXISTS service_orders (
    order_id TEXT PRIMARY KEY,
    order_date TEXT NOT NULL,
    month TEXT NOT NULL,
    hub_id TEXT NOT NULL,
    region TEXT NOT NULL,
    sku TEXT NOT NULL,
    qty INTEGER NOT NULL,
    sla_tier TEXT NOT NULL,
    local_stock_available INTEGER NOT NULL,
    fulfillment_mode TEXT NOT NULL,
    root_cause TEXT NOT NULL,
    linked_po_id TEXT,
    sla_met INTEGER NOT NULL,
    sla_penalty_incurred_usd REAL NOT NULL,
    disruption_tag TEXT,
    FOREIGN KEY (hub_id) REFERENCES regional_hubs(hub_id),
    FOREIGN KEY (sku) REFERENCES parts_master(sku)
);

CREATE TABLE IF NOT EXISTS shipments_invoices (
    invoice_id TEXT PRIMARY KEY,
    shipment_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    invoice_date TEXT NOT NULL,
    month TEXT NOT NULL,
    hub_id TEXT NOT NULL,
    region TEXT NOT NULL,
    carrier_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    promised_transit_hours INTEGER NOT NULL,
    actual_transit_hours REAL NOT NULL,
    otif_met INTEGER NOT NULL,
    epod_verified INTEGER NOT NULL,
    contract_base_usd REAL NOT NULL,
    contract_fuel_usd REAL NOT NULL,
    contract_accessorial_usd REAL NOT NULL,
    contract_total_usd REAL NOT NULL,
    billed_base_usd REAL NOT NULL,
    billed_fuel_usd REAL NOT NULL,
    billed_accessorial_usd REAL NOT NULL,
    billed_total_usd REAL NOT NULL,
    variance_usd REAL NOT NULL,
    defect_type TEXT NOT NULL,
    defect_detail TEXT NOT NULL,
    audit_status TEXT NOT NULL DEFAULT 'OPEN',
    dispute_memo TEXT,
    source_batch TEXT NOT NULL DEFAULT 'SEED_FY2026',
    FOREIGN KEY (order_id) REFERENCES service_orders(order_id),
    FOREIGN KEY (carrier_id) REFERENCES carriers(carrier_id)
);

CREATE TABLE IF NOT EXISTS audit_trail (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    previous_status TEXT,
    new_status TEXT,
    financial_impact_usd REAL NOT NULL DEFAULT 0.0,
    note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staged_stocking_decisions (
    decision_id TEXT PRIMARY KEY,
    hub_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    recommended_delta_qty INTEGER NOT NULL,
    projected_annual_savings_usd REAL NOT NULL,
    working_capital_delta_usd REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'STAGED',
    staged_at TEXT NOT NULL,
    note TEXT,
    UNIQUE(hub_id, sku)
);
"""


def init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(SCHEMA_SQL)
    conn.commit()
