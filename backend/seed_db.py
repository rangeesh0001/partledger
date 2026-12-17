"""Deterministic, benchmark-grounded FY2026 Global Service Parts dataset generator.

Grounds all parameters in real enterprise supply chain benchmarks:
- Holding cost rate: 19% - 24% annually of inventory value
- Freight billing error rate: ~7% - 10% of invoices (~4% - 6.5% freight spend leakage)
- Realistic causal links:
  1. Late vendor POs trigger hub stockouts -> emergency air-freight expedites + SLA breaches
  2. May APAC Typhoon & Oct EMEA Customs Congestion produce visible seasonal spikes
  3. 12 targeted understocked critical SKU-hubs create real stocking-vs-expedite savings opportunities
  4. 4 deterministic freight billing defect classes match rate cards to the exact cent
"""
from __future__ import annotations

import random
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

from .database import get_connection, init_schema

MONTHS_2026 = [f"2026-{m:02d}" for m in range(1, 13)]

HUBS = [
    ("HUB-BLR", "Bengaluru Tech Hub", "APAC", "India", "UTC+05:30", "Regional Hub", 255_000.0, 14.0),
    ("HUB-SIN", "Singapore Changi FSL", "APAC", "Singapore", "UTC+08:00", "Forward Stocking", 235_000.0, 22.0),
    ("HUB-FRA", "Frankfurt Rhine-Main Hub", "EMEA", "Germany", "UTC+01:00", "Regional Hub", 285_000.0, 20.0),
    ("HUB-LON", "London Slough FSL", "EMEA", "UK", "UTC+00:00", "Forward Stocking", 240_000.0, 24.0),
    ("HUB-DFW", "Dallas-Fort Worth Hub", "Americas", "USA", "UTC-06:00", "Regional Hub", 280_000.0, 18.0),
]

SUPPLIERS = [
    ("SUP-NMS", "Nippon MicroSystems", "APAC", 12, "Tier-1", "LOW"),
    ("SUP-BPP", "Bavaria Precision Power", "EMEA", 14, "Tier-1", "LOW"),
    ("SUP-AST", "Apex Silicon Taiwan", "APAC", 16, "Tier-1", "MEDIUM"),
    ("SUP-SLO", "Shenzhen LinkOptics Ltd", "APAC", 14, "Tier-2", "HIGH"),
    ("SUP-MCC", "Midwest Chassis Corp", "Americas", 10, "Tier-2", "HIGH"),
    ("SUP-NDS", "Nordic Data Storage AB", "EMEA", 15, "Tier-1", "LOW"),
    ("SUP-VNT", "Vertex Network Tech", "Americas", 12, "Tier-1", "MEDIUM"),
    ("SUP-KSP", "Korea Server Photonics", "APAC", 13, "Tier-1", "LOW"),
]

# (sku, name, category, unit_cost, weight_kg, abc, ved, sla_tier, hold_rate, sla_penalty, supplier_id)
PARTS = [
    ("SRV-PLN-9400", "Power10 System Planar Board", "Server Compute", 5800.0, 4.8, "A", "V", "4-Hr Critical", 0.22, 1500.0, "SUP-AST"),
    ("SRV-CPU-8200", "64-Core Server Processor Module", "Server Compute", 4400.0, 1.4, "A", "V", "4-Hr Critical", 0.23, 1400.0, "SUP-AST"),
    ("SRV-MEM-256G", "256GB DDR5 ECC RDIMM Kit", "Server Compute", 1650.0, 0.5, "A", "V", "4-Hr Critical", 0.21, 950.0, "SUP-NMS"),
    ("SRV-BMC-410", "Baseboard Management Controller", "Server Compute", 620.0, 0.6, "B", "E", "NBD Standard", 0.20, 450.0, "SUP-NMS"),
    ("SRV-RIS-16X", "PCIe Gen5 Riser Assembly", "Server Compute", 480.0, 1.1, "C", "E", "NBD Standard", 0.19, 350.0, "SUP-MCC"),
    ("SRV-BKP-24B", "24-Bay NVMe Server Backplane", "Server Compute", 1380.0, 3.2, "B", "V", "4-Hr Critical", 0.21, 900.0, "SUP-MCC"),
    ("STR-NVM-768", "Enterprise 7.68TB U.3 NVMe SSD", "Storage", 1420.0, 0.4, "A", "V", "4-Hr Critical", 0.24, 1100.0, "SUP-NDS"),
    ("STR-NVM-384", "Enterprise 3.84TB U.3 NVMe SSD", "Storage", 890.0, 0.4, "A", "V", "4-Hr Critical", 0.23, 850.0, "SUP-NDS"),
    ("STR-RID-940", "12Gb/s Tri-Mode RAID Controller", "Storage", 1180.0, 0.7, "A", "V", "4-Hr Critical", 0.22, 1050.0, "SUP-SLO"),
    ("STR-FCM-192", "FlashCore Module 19.2TB", "Storage", 4950.0, 0.9, "A", "V", "4-Hr Critical", 0.24, 1500.0, "SUP-NDS"),
    ("STR-SAS-18T", "18TB 7.2K Nearline SAS HDD", "Storage", 540.0, 0.8, "B", "E", "NBD Standard", 0.20, 400.0, "SUP-NMS"),
    ("STR-EXP-48P", "48-Port SAS Storage Expander", "Storage", 980.0, 1.6, "B", "E", "NBD Standard", 0.21, 550.0, "SUP-SLO"),
    ("STR-CCH-BBU", "RAID Cache Vault SuperCap", "Storage", 310.0, 0.3, "C", "E", "NBD Standard", 0.22, 300.0, "SUP-BPP"),
    ("PWR-PSU-1600", "1600W 80+ Platinum Redundant PSU", "Power & Cooling", 640.0, 2.6, "A", "V", "4-Hr Critical", 0.20, 800.0, "SUP-BPP"),
    ("PWR-PSU-2400", "2400W Titanium Cloud Rack PSU", "Power & Cooling", 960.0, 3.4, "A", "V", "4-Hr Critical", 0.21, 950.0, "SUP-BPP"),
    ("PWR-PDU-3PH", "3-Phase Switched Rack PDU", "Power & Cooling", 1450.0, 8.5, "B", "E", "NBD Standard", 0.19, 600.0, "SUP-MCC"),
    ("PWR-FAN-HS4", "Hot-Swap Dual-Rotor Fan Module", "Power & Cooling", 210.0, 0.9, "C", "E", "4-Hr Critical", 0.19, 450.0, "SUP-MCC"),
    ("PWR-LIQ-PMP", "Direct-Liquid Coldplate Pump", "Power & Cooling", 1850.0, 5.1, "B", "V", "4-Hr Critical", 0.22, 1100.0, "SUP-BPP"),
    ("PWR-VRM-48V", "48V DC Voltage Regulator Module", "Power & Cooling", 430.0, 0.7, "C", "E", "NBD Standard", 0.20, 350.0, "SUP-BPP"),
    ("NET-NIC-25G", "Dual-Port 25GbE SFP28 SmartNIC", "Networking", 780.0, 0.5, "A", "V", "4-Hr Critical", 0.22, 850.0, "SUP-VNT"),
    ("NET-NIC-100", "Dual-Port 100GbE QSFP28 Adapter", "Networking", 1620.0, 0.6, "A", "V", "4-Hr Critical", 0.23, 1200.0, "SUP-VNT"),
    ("NET-OPT-100", "100GBASE-LR4 Optical Transceiver", "Networking", 590.0, 0.2, "B", "V", "4-Hr Critical", 0.23, 750.0, "SUP-SLO"),
    ("NET-OPT-25G", "25GBASE-SR SFP28 Transceiver Pack", "Networking", 240.0, 0.2, "C", "E", "NBD Standard", 0.21, 300.0, "SUP-KSP"),
    ("NET-TOR-32P", "32-Port 100GbE ToR Switch Module", "Networking", 5200.0, 9.8, "A", "V", "4-Hr Critical", 0.22, 1500.0, "SUP-VNT"),
    ("NET-HBA-32G", "32Gb Dual-Port Fibre Channel HBA", "Networking", 1120.0, 0.5, "B", "E", "NBD Standard", 0.21, 550.0, "SUP-KSP"),
    ("NET-DAC-3M", "100GbE 3m Active Optical Cable", "Networking", 175.0, 0.4, "C", "D", "NBD Standard", 0.19, 200.0, "SUP-SLO"),
    ("CHS-SLD-2U", "2U Tool-less Rack Slide Rail Kit", "Chassis & Mechanical", 165.0, 4.2, "C", "D", "NBD Standard", 0.19, 150.0, "SUP-MCC"),
    ("CHS-BZL-SEC", "Security Bezel with Tamper Sensor", "Chassis & Mechanical", 145.0, 1.3, "C", "D", "NBD Standard", 0.19, 150.0, "SUP-MCC"),
    ("CHS-CBL-ARM", "Cable Management Arm Assembly", "Chassis & Mechanical", 155.0, 1.8, "C", "D", "NBD Standard", 0.19, 150.0, "SUP-MCC"),
    ("SEC-HSM-PCI", "FIPS 140-3 Hardware Security Module", "Server Compute", 6400.0, 0.9, "A", "V", "4-Hr Critical", 0.24, 1500.0, "SUP-VNT"),
]

CARRIERS = [
    ("CAR-DHL", "DHL Critical Express", "Premier Spares", "APAC,EMEA,Americas", 0.97, 0.98),
    ("CAR-FDX", "FedEx Custom Critical", "Premier Spares", "Americas,EMEA,APAC", 0.96, 0.97),
    ("CAR-KNE", "Kuehne+Nagel Spares", "Global 3PL", "EMEA,APAC,Americas", 0.95, 0.96),
    ("CAR-DBS", "DB Schenker Logistics", "Regional 3PL", "EMEA,APAC", 0.94, 0.95),
    ("CAR-UPS", "UPS Supply Chain Solutions", "Global 3PL", "Americas,EMEA,APAC", 0.96, 0.97),
]

# Contracted rate cards by carrier, region, mode
MODE_SPECS = {
    "LOCAL_COURIER": (48.0, 3.2, 4),
    "STANDARD_GROUND": (85.0, 4.5, 24),
    "AIR_EXPEDITE": (460.0, 18.5, 10),
}

# Targeted understocked SKU-Hub pairs (high expedite burn vs. cheap local stocking!)
UNDERSTOCKED_HOTSPOTS = {
    ("HUB-SIN", "STR-NVM-768"),
    ("HUB-SIN", "STR-RID-940"),
    ("HUB-SIN", "NET-OPT-100"),
    ("HUB-BLR", "PWR-PSU-1600"),
    ("HUB-BLR", "STR-NVM-384"),
    ("HUB-BLR", "NET-NIC-25G"),
    ("HUB-LON", "PWR-PSU-1600"),
    ("HUB-LON", "STR-RID-940"),
    ("HUB-LON", "NET-NIC-100"),
    ("HUB-FRA", "PWR-FAN-HS4"),
    ("HUB-FRA", "STR-NVM-768"),
    ("HUB-DFW", "PWR-PSU-2400"),
    ("HUB-DFW", "NET-OPT-100"),
    ("HUB-DFW", "SRV-MEM-256G"),
}

# Targeted overstocked slow-movers (bloated working capital, low turns)
OVERSTOCKED_SLOWMOVERS = {
    ("HUB-FRA", "SRV-PLN-9400"),
    ("HUB-DFW", "NET-TOR-32P"),
    ("HUB-BLR", "SEC-HSM-PCI"),
    ("HUB-FRA", "STR-FCM-192"),
    ("HUB-DFW", "SRV-CPU-8200"),
    ("HUB-SIN", "PWR-LIQ-PMP"),
    ("HUB-LON", "PWR-PDU-3PH"),
}


def _month_date_range(month_str: str) -> tuple[date, int]:
    y, m = map(int, month_str.split("-"))
    start = date(y, m, 1)
    if m == 12:
        nxt = date(y + 1, 1, 1)
    else:
        nxt = date(y, m + 1, 1)
    return start, (nxt - start).days


def seed_database(db_path: Path | None = None, reset: bool = True) -> dict:
    """Create and seed the FY2026 PartLedger SQLite database deterministically."""
    rng = random.Random(20260108)
    conn = get_connection(db_path)

    if reset:
        for tbl in [
            "audit_trail",
            "staged_stocking_decisions",
            "shipments_invoices",
            "service_orders",
            "carrier_rate_cards",
            "carriers",
            "inventory_snapshots",
            "purchase_orders",
            "parts_master",
            "suppliers",
            "regional_hubs",
        ]:
            conn.execute(f"DROP TABLE IF EXISTS {tbl};")
        conn.commit()

    init_schema(conn)

    # 1. Insert Hubs, Suppliers, Parts, Carriers
    conn.executemany(
        "INSERT INTO regional_hubs VALUES (?,?,?,?,?,?,?,?)", HUBS
    )
    conn.executemany(
        "INSERT INTO suppliers VALUES (?,?,?,?,?,?)", SUPPLIERS
    )
    conn.executemany(
        "INSERT INTO parts_master VALUES (?,?,?,?,?,?,?,?,?,?,?)", PARTS
    )
    conn.executemany(
        "INSERT INTO carriers VALUES (?,?,?,?,?,?)", CARRIERS
    )

    # 2. Insert Carrier Rate Cards
    rate_cards_map: dict[tuple[str, str, str], dict] = {}
    rate_rows = []
    carrier_mult = {
        "CAR-DHL": (1.06, 0.155, 65.0),
        "CAR-FDX": (1.04, 0.160, 60.0),
        "CAR-KNE": (0.96, 0.150, 55.0),
        "CAR-DBS": (0.93, 0.145, 50.0),
        "CAR-UPS": (1.00, 0.155, 60.0),
    }
    region_mult = {"APAC": 0.94, "EMEA": 1.05, "Americas": 1.00}

    for cid, _, _, regions_csv, _, _ in CARRIERS:
        cm, fuel_cap, max_acc = carrier_mult[cid]
        for reg in regions_csv.split(","):
            rm = region_mult[reg]
            for mode, (base, per_kg, hrs) in MODE_SPECS.items():
                rid = f"RC-{cid.split('-')[1]}-{reg[:2].upper()}-{mode[:3]}"
                b_rate = round(base * cm * rm, 2)
                k_rate = round(per_kg * cm * rm, 2)
                rate_rows.append((rid, cid, reg, mode, b_rate, k_rate, fuel_cap, max_acc, hrs))
                rate_cards_map[(cid, reg, mode)] = {
                    "rate_id": rid,
                    "base_rate": b_rate,
                    "per_kg_rate": k_rate,
                    "fuel_cap": fuel_cap,
                    "max_acc": max_acc,
                    "transit_hrs": hrs,
                }
    conn.executemany(
        "INSERT INTO carrier_rate_cards VALUES (?,?,?,?,?,?,?,?,?)", rate_rows
    )

    hub_region = {h[0]: h[2] for h in HUBS}
    part_map = {p[0]: p for p in PARTS}
    supplier_map = {s[0]: s for s in SUPPLIERS}
    region_carriers = {
        "APAC": ["CAR-DHL", "CAR-KNE", "CAR-DBS", "CAR-UPS", "CAR-FDX"],
        "EMEA": ["CAR-DHL", "CAR-KNE", "CAR-DBS", "CAR-FDX", "CAR-UPS"],
        "Americas": ["CAR-FDX", "CAR-UPS", "CAR-DHL", "CAR-KNE"],
    }

    # 3. Generate Purchase Orders (Upstream Procurement) — ~450 POs across FY2026
    po_rows = []
    late_pos_by_hub_sku_month: dict[tuple[str, str, str], list[str]] = {}
    po_seq = 1001

    for month_idx, m_str in enumerate(MONTHS_2026):
        m_start, m_days = _month_date_range(m_str)
        for hub_id, _, region, _, _, _, _, _ in HUBS:
            # Replenish ~7-8 active parts per hub per month
            sample_parts = rng.sample(PARTS, k=8)
            # Ensure hotspots always get replenishment POs periodically
            for h_id, h_sku in UNDERSTOCKED_HOTSPOTS:
                if h_id == hub_id and month_idx % 2 == 0:
                    p_obj = part_map[h_sku]
                    if p_obj not in sample_parts:
                        sample_parts.append(p_obj)

            for p in sample_parts:
                sku, _, _, unit_cost, _, abc, ved, _, _, _, sup_id = p
                sup = supplier_map[sup_id]
                promised_lt = sup[3]
                # Realistic supplier lead-time behavior
                if sup_id == "SUP-SLO":
                    # Shenzhen LinkOptics drifts heavily in Q2-Q4
                    drift = rng.choices([0, 2, 7, 11, 15], weights=[15, 15, 30, 25, 15])[0]
                    if month_idx >= 5:
                        drift += rng.randint(2, 5)
                elif sup_id == "SUP-MCC":
                    drift = rng.choices([-1, 0, 4, 8, 12], weights=[10, 25, 25, 25, 15])[0]
                elif sup_id in ("SUP-AST", "SUP-VNT"):
                    drift = rng.choices([-1, 0, 1, 3, 6], weights=[15, 45, 20, 12, 8])[0]
                else:
                    drift = rng.choices([-2, -1, 0, 1, 3], weights=[15, 25, 42, 13, 5])[0]

                # APAC May typhoon adds transit delay
                if region == "APAC" and m_str == "2026-05":
                    drift += rng.randint(3, 6)
                # EMEA Oct customs congestion
                if region == "EMEA" and m_str == "2026-10":
                    drift += rng.randint(2, 5)

                actual_lt = max(4, promised_lt + drift)
                o_date = m_start + timedelta(days=rng.randint(0, m_days - 1))
                p_date = o_date + timedelta(days=promised_lt)
                a_date = o_date + timedelta(days=actual_lt)
                qty = rng.randint(6, 28) if abc in ("B", "C") else rng.randint(3, 14)
                short_ship = 1 if (sup_id in ("SUP-SLO", "SUP-MCC") and rng.random() < 0.22) else 0
                rec_qty = max(1, qty - rng.randint(1, max(1, qty // 4))) if short_ship else qty
                in_full = 1 if rec_qty == qty else 0
                on_time = 1 if actual_lt <= promised_lt + 1 else 0
                price_var = round(unit_cost * (1 + (rng.uniform(0.02, 0.06) if sup_id == "SUP-MCC" and rng.random() < 0.35 else 0.0)), 2)

                po_id = f"PO-26-{po_seq}"
                po_seq += 1
                po_rows.append((
                    po_id, sup_id, hub_id, sku,
                    o_date.isoformat(), p_date.isoformat(), a_date.isoformat(),
                    promised_lt, actual_lt, actual_lt - promised_lt,
                    qty, rec_qty, unit_cost, price_var, on_time, in_full
                ))
                if actual_lt - promised_lt >= 5:
                    # Late PO affects receipt month & following month
                    rec_m = a_date.strftime("%Y-%m")
                    if rec_m in MONTHS_2026:
                        late_pos_by_hub_sku_month.setdefault((hub_id, sku, rec_m), []).append(po_id)
                    late_pos_by_hub_sku_month.setdefault((hub_id, sku, m_str), []).append(po_id)

    conn.executemany(
        "INSERT INTO purchase_orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", po_rows
    )

    # 4. Generate Service Orders, Inventory Snapshots & Shipments/Invoices
    order_rows = []
    inv_snap_rows = []
    shipment_rows = []
    order_seq = 10001
    ship_seq = 50001
    inv_seq = 80001

    # Carrier defect propensity (DB Schenker & K+N have higher billing/OTIF issues for realistic differentiation)
    carrier_defect_prob = {
        "CAR-DHL": 0.045,
        "CAR-FDX": 0.055,
        "CAR-UPS": 0.065,
        "CAR-KNE": 0.115,
        "CAR-DBS": 0.145,
    }
    carrier_late_prob = {
        "CAR-DHL": 0.025,
        "CAR-FDX": 0.035,
        "CAR-UPS": 0.045,
        "CAR-KNE": 0.075,
        "CAR-DBS": 0.095,
    }

    for month_idx, m_str in enumerate(MONTHS_2026):
        m_start, m_days = _month_date_range(m_str)
        # Q4 enterprise peak season multiplier
        seasonal_mult = 1.24 if month_idx >= 9 else (1.08 if month_idx in (4, 5) else 1.0)

        for hub_id, _, region, _, _, hub_type, _, _ in HUBS:
            for p in PARTS:
                sku, _, cat, unit_cost, weight_kg, abc, ved, sla_tier, hold_rate, sla_penalty, sup_id = p
                is_hotspot = (hub_id, sku) in UNDERSTOCKED_HOTSPOTS
                is_overstocked = (hub_id, sku) in OVERSTOCKED_SLOWMOVERS

                # Monthly demand volume (lumpy spare parts)
                base_lambda = 2.6 if abc == "A" else (1.8 if abc == "B" else 1.1)
                if is_hotspot:
                    base_lambda = 4.2
                elif is_overstocked:
                    base_lambda = 0.55

                expected_orders = base_lambda * seasonal_mult
                n_orders = max(0, int(round(rng.gauss(expected_orders, 1.05))))
                if is_hotspot:
                    n_orders = max(2, n_orders)

                # Local hub stock level
                if is_hotspot:
                    target_qty = 1
                    on_hand_start = rng.choice([0, 1, 1, 2])
                elif is_overstocked:
                    target_qty = rng.randint(10, 16)
                    on_hand_start = rng.randint(12, 20)
                else:
                    target_qty = max(2, int(round(expected_orders * 1.45)))
                    on_hand_start = max(1, target_qty + rng.randint(-1, 2))

                late_pos = late_pos_by_hub_sku_month.get((hub_id, sku, m_str), [])
                if late_pos and not is_overstocked:
                    on_hand_start = max(0, on_hand_start - rng.randint(1, 3))

                remaining_stock = on_hand_start
                monthly_qty_total = 0

                for _ in range(n_orders):
                    o_day = m_start + timedelta(days=rng.randint(0, m_days - 1))
                    qty = 1 if (unit_cost > 1200 or rng.random() < 0.84) else 2
                    monthly_qty_total += qty

                    disruption = None
                    if region == "APAC" and m_str == "2026-05" and rng.random() < 0.35:
                        disruption = "APAC_TYPHOON_DELAY"
                    elif region == "EMEA" and m_str == "2026-10" and rng.random() < 0.32:
                        disruption = "EMEA_CUSTOMS_BACKLOG"

                    if remaining_stock >= qty:
                        remaining_stock -= qty
                        local_avail = 1
                        mode = "LOCAL_COURIER" if sla_tier == "4-Hr Critical" else "STANDARD_GROUND"
                        root_cause = "IN_STOCK_NORMAL"
                        linked_po = None
                    else:
                        local_avail = 0
                        mode = "AIR_EXPEDITE" if (sla_tier == "4-Hr Critical" or ved == "V") else "STANDARD_GROUND"
                        if late_pos:
                            root_cause = "SUPPLIER_PO_DELAY"
                            linked_po = rng.choice(late_pos)
                        elif is_hotspot:
                            root_cause = "UNDERSTOCKED_FSL_POLICY"
                            linked_po = None
                        else:
                            root_cause = "DEMAND_SPIKE"
                            linked_po = None

                    # Pick carrier serving region
                    c_pool = region_carriers[region]
                    if mode == "AIR_EXPEDITE":
                        c_weights = [30, 26, 18, 12, 14][: len(c_pool)]
                    else:
                        c_weights = [20, 20, 24, 20, 16][: len(c_pool)]
                    carrier_id = rng.choices(c_pool, weights=c_weights)[0]

                    rc = rate_cards_map[(carrier_id, region, mode)]
                    promised_hrs = rc["transit_hrs"]
                    late_p = carrier_late_prob[carrier_id]
                    if disruption:
                        late_p += 0.22
                    if mode == "AIR_EXPEDITE":
                        late_p += 0.08

                    is_late = rng.random() < late_p
                    if is_late:
                        actual_hrs = round(promised_hrs * rng.uniform(1.18, 1.85), 1)
                    else:
                        actual_hrs = round(promised_hrs * rng.uniform(0.62, 0.98), 1)

                    otif_met = 1 if not is_late else 0
                    # SLA met logic: 4-Hr critical expedited from another hub breaches SLA ~42% of time
                    if sla_tier == "4-Hr Critical" and mode == "AIR_EXPEDITE":
                        sla_met = 0 if (is_late or rng.random() < 0.36) else 1
                    else:
                        sla_met = otif_met

                    penalty = sla_penalty if sla_met == 0 else 0.0
                    order_id = f"SO-26-{order_seq}"
                    order_seq += 1

                    order_rows.append((
                        order_id, o_day.isoformat(), m_str, hub_id, region, sku, qty,
                        sla_tier, local_avail, mode, root_cause, linked_po,
                        sla_met, penalty, disruption
                    ))

                    # Build shipment + carrier invoice (3-way match audit)
                    ship_id = f"SHP-{ship_seq}"
                    ship_seq += 1
                    total_wt = round(weight_kg * qty, 2)
                    c_base = round(rc["base_rate"] + rc["per_kg_rate"] * total_wt, 2)
                    c_fuel = round(c_base * rc["fuel_cap"], 2)
                    c_acc = round(rng.choice([0.0, 0.0, 0.0, 25.0, 35.0]), 2)
                    c_total = round(c_base + c_fuel + c_acc, 2)

                    epod_ok = 1
                    b_base, b_fuel, b_acc = c_base, c_fuel, c_acc
                    defect_type = "CLEAN"
                    defect_detail = "3-way match verified against contracted rate card and ePOD."

                    if rng.random() < carrier_defect_prob[carrier_id]:
                        d_choice = rng.choices(
                            ["RATE_CARD_OVERCHARGE", "UNAPPROVED_ACCESSORIAL", "MISSING_EPOD", "DUPLICATE_INVOICE"],
                            weights=[44, 28, 16, 12],
                        )[0]
                        if d_choice == "RATE_CARD_OVERCHARGE":
                            if rng.random() < 0.55:
                                # Outdated fuel surcharge billed (21-26% vs 14.5-16% cap)
                                bad_fuel_pct = round(rc["fuel_cap"] + rng.uniform(0.06, 0.11), 3)
                                b_fuel = round(c_base * bad_fuel_pct, 2)
                                defect_detail = (
                                    f"Billed fuel surcharge {bad_fuel_pct*100:.1f}% exceeds contracted cap "
                                    f"{rc['fuel_cap']*100:.1f}% ({rc['rate_id']})."
                                )
                            else:
                                # Contract base rate drift / wrong tier
                                markup = rng.uniform(1.14, 1.38)
                                b_base = round(c_base * markup, 2)
                                defect_detail = (
                                    f"Billed base freight ${b_base:,.2f} exceeds contracted rate card "
                                    f"${c_base:,.2f} ({rc['rate_id']})."
                                )
                            defect_type = "RATE_CARD_OVERCHARGE"
                        elif d_choice == "UNAPPROVED_ACCESSORIAL":
                            extra = round(rng.uniform(85.0, 260.0), 2)
                            b_acc = round(c_acc + extra, 2)
                            fee_name = rng.choice([
                                "Unapproved Detention Fee",
                                "Unauthorized Weekend Handling",
                                "Invalid Liftgate Surcharge",
                                "Unverified Re-weigh Fee",
                            ])
                            defect_type = "UNAPPROVED_ACCESSORIAL"
                            defect_detail = f"{fee_name} (${extra:,.2f}) billed without pre-approval code (max allowed ${rc['max_acc']:,.0f})."
                        elif d_choice == "MISSING_EPOD":
                            epod_ok = 0
                            defect_type = "MISSING_EPOD"
                            defect_detail = (
                                f"Carrier invoiced ${c_total:,.2f} without verified ePOD signature; "
                                "hold payment pending proof of delivery."
                            )
                        else:
                            # We emit the primary clean invoice AND a duplicate bill right below
                            defect_type = "CLEAN"

                        # Emit duplicate invoice record if chosen
                        if d_choice == "DUPLICATE_INVOICE":
                            dup_inv_id = f"INV-26-{inv_seq}-DUP"
                            inv_date = (o_day + timedelta(days=rng.randint(4, 11))).isoformat()
                            shipment_rows.append((
                                dup_inv_id, ship_id, order_id, inv_date, m_str, hub_id, region,
                                carrier_id, mode, total_wt, promised_hrs, actual_hrs,
                                otif_met, 1, 0.0, 0.0, 0.0, 0.0,
                                c_base, c_fuel, c_acc, c_total, c_total,
                                "DUPLICATE_INVOICE",
                                f"Duplicate billing detected for shipment {ship_id} (already billed on INV-26-{inv_seq}).",
                                "OPEN", None, "SEED_FY2026"
                            ))

                    b_total = round(b_base + b_fuel + b_acc, 2)
                    if defect_type == "MISSING_EPOD":
                        # At-risk payment held until POD verified (flagged as variance/exposure)
                        variance = round(b_total * 0.25, 2)
                    else:
                        variance = round(max(0.0, b_total - c_total), 2)

                    inv_id = f"INV-26-{inv_seq}"
                    inv_seq += 1
                    inv_date = (o_day + timedelta(days=rng.randint(2, 6))).isoformat()
                    status = "VERIFIED" if defect_type == "CLEAN" else "OPEN"

                    shipment_rows.append((
                        inv_id, ship_id, order_id, inv_date, m_str, hub_id, region,
                        carrier_id, mode, total_wt, promised_hrs, actual_hrs,
                        otif_met, epod_ok, c_base, c_fuel, c_acc, c_total,
                        b_base, b_fuel, b_acc, b_total, variance,
                        defect_type, defect_detail, status, None, "SEED_FY2026"
                    ))

                # Monthly inventory snapshot
                avg_on_hand = max(0.5, (on_hand_start + remaining_stock) / 2.0)
                avg_inv_val = round(avg_on_hand * unit_cost, 2)
                monthly_cogs = round(monthly_qty_total * unit_cost, 2)
                monthly_carry = round(avg_inv_val * (hold_rate / 12.0), 2)

                inv_snap_rows.append((
                    m_str, hub_id, sku, remaining_stock, target_qty,
                    monthly_qty_total, monthly_cogs, avg_inv_val, monthly_carry
                ))

    conn.executemany(
        "INSERT INTO service_orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", order_rows
    )
    conn.executemany(
        "INSERT INTO inventory_snapshots (month,hub_id,sku,on_hand_qty,target_stock_qty,monthly_demand_qty,monthly_cogs_usd,avg_inventory_value_usd,carrying_cost_usd) VALUES (?,?,?,?,?,?,?,?,?)",
        inv_snap_rows,
    )
    conn.executemany(
        "INSERT INTO shipments_invoices VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        shipment_rows,
    )

    # Seed initial system audit log entry
    conn.execute(
        "INSERT INTO audit_trail (timestamp, entity_type, entity_id, action, previous_status, new_status, financial_impact_usd, note) VALUES (?,?,?,?,?,?,?,?)",
        (
            datetime(2026, 12, 18, 8, 0, 0).isoformat(),
            "SYSTEM",
            "FY2026-AUDIT",
            "AUTOMATED_3WAY_MATCH",
            None,
            "COMPLETED",
            0.0,
            f"Completed automated 3-way freight audit across {len(shipment_rows):,} carrier invoices and {len(po_rows):,} vendor POs.",
        ),
    )

    conn.commit()
    summary = {
        "hubs": len(HUBS),
        "parts": len(PARTS),
        "suppliers": len(SUPPLIERS),
        "purchase_orders": len(po_rows),
        "service_orders": len(order_rows),
        "shipments_invoices": len(shipment_rows),
        "inventory_snapshots": len(inv_snap_rows),
    }
    conn.close()
    return summary


if __name__ == "__main__":
    res = seed_database(reset=True)
    print("Seeded PartLedger DB:", res)
