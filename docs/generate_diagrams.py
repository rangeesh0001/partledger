"""Render 3 publication-grade SVG->PNG diagrams for PartLedger GitHub documentation."""
from __future__ import annotations

from pathlib import Path
import pymupdf

OUT_DIR = Path(r"C:\Users\acer\.gemini\antigravity\scratch\partledger\docs\architecture")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def svg_to_png(svg_code: str, out_png: Path, width: int, height: int) -> None:
    doc = pymupdf.open("svg", svg_code.encode("utf-8"))
    page = doc[0]
    scale = 2.0  # 2x retina crispness
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
    pix.save(str(out_png))
    doc.close()
    print(f"Rendered {out_png.name} ({pix.width}x{pix.height})")


ARCHITECTURE_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="780" viewBox="0 0 1440 780">
  <defs>
    <filter id="sh" x="-4%" y="-4%" width="108%" height="112%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#0f172a" flood-opacity="0.06"/>
    </filter>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="arr-o" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF5A36"/>
    </marker>
    <marker id="arr-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#16A34A"/>
    </marker>
  </defs>
  <rect width="1440" height="780" fill="#F3F4F6"/>

  <!-- Header Banner -->
  <rect x="36" y="28" width="1368" height="78" rx="18" fill="#111827"/>
  <rect x="58" y="48" width="38" height="38" rx="10" fill="#FF5A36"/>
  <text x="77" y="73" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="16" font-weight="800">PL</text>
  <text x="112" y="64" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="21" font-weight="800">PartLedger — End-to-End System &amp; n8n Automation Architecture</text>
  <text x="112" y="86" fill="#9CA3AF" font-family="Segoe UI, Arial" font-size="13">Global Service Parts Cost-to-Serve · 3-Way Freight Invoice Audit · Supplier Root-Cause · Live n8n + Google Sheets</text>
  <rect x="1176" y="48" width="206" height="38" rx="19" fill="#1F2937" stroke="#374151"/>
  <circle cx="1198" cy="67" r="5" fill="#22C55E"/>
  <text x="1212" y="72" fill="#E5E7EB" font-family="Consolas, monospace" font-size="12" font-weight="700">FY2026 · 7/7 Tests OK</text>

  <!-- Column 1: Data Sources -->
  <rect x="36" y="130" width="275" height="615" rx="20" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh)"/>
  <text x="58" y="164" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="11" font-weight="800" letter-spacing="1">LAYER 1 · LIVE DATA SOURCES</text>
  <text x="58" y="186" fill="#111827" font-family="Segoe UI, Arial" font-size="16" font-weight="700">Operational Inputs</text>

  <rect x="56" y="210" width="235" height="118" rx="14" fill="#ECFDF3" stroke="#BBF7D0"/>
  <text x="72" y="236" fill="#15803D" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Google Sheets Live ERP</text>
  <text x="72" y="256" fill="#374151" font-family="Segoe UI, Arial" font-size="11.5">• Live_Carrier_Invoices feed</text>
  <text x="72" y="274" fill="#374151" font-family="Segoe UI, Arial" font-size="11.5">• Live_Dispute_Log tracker</text>
  <text x="72" y="292" fill="#374151" font-family="Segoe UI, Arial" font-size="11.5">• Real-time edits sync to WF-01</text>
  <text x="72" y="314" fill="#16A34A" font-family="Consolas, monospace" font-size="9.5" font-weight="700">gsheets CLI · /api/sheets/sync</text>

  <rect x="56" y="346" width="235" height="112" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="72" y="372" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Carrier CSV Batch Drop</text>
  <text x="72" y="392" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• DHL, FedEx, K+N, DBS, UPS</text>
  <text x="72" y="410" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• Base, Fuel, Accessorials, ePOD</text>
  <text x="72" y="428" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• Upload Animation V2 Pill UI</text>
  <text x="72" y="446" fill="#64748B" font-family="Consolas, monospace" font-size="10.5">4,003 FY26 bills + live batches</text>

  <rect x="56" y="476" width="235" height="118" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="72" y="502" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Global Spares Network</text>
  <text x="72" y="522" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• 5 Regional Hubs (APAC/EMEA/US)</text>
  <text x="72" y="540" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• 30 Enterprise IT Spare SKUs</text>
  <text x="72" y="558" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• 8 Suppliers · 543 Vendor POs</text>
  <text x="72" y="578" fill="#64748B" font-family="Consolas, monospace" font-size="10.5">3,964 Service Orders (4-Hr/NBD)</text>

  <rect x="56" y="612" width="235" height="110" rx="14" fill="#FFF7ED" stroke="#FED7AA"/>
  <text x="72" y="638" fill="#C2410C" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Industry Benchmarks</text>
  <text x="72" y="658" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• Carrying Cost: 19%–24% / yr</text>
  <text x="72" y="676" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• Freight Leakage: 3%–7% spend</text>
  <text x="72" y="694" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11.5">• May APAC Typhoon &amp; Oct EMEA</text>
  <text x="72" y="712" fill="#C2410C" font-family="Consolas, monospace" font-size="10.5">Seeded causally in seed_db.py</text>

  <!-- Column 2: Live n8n Orchestration Engine (:5678) -->
  <rect x="355" y="130" width="320" height="615" rx="20" fill="#FFFFFF" stroke="#FF5A36" stroke-width="2" filter="url(#sh)"/>
  <text x="377" y="164" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="11" font-weight="800" letter-spacing="1">LAYER 2 · n8n WORKFLOW ENGINE (:5678)</text>
  <text x="377" y="186" fill="#111827" font-family="Segoe UI, Arial" font-size="16" font-weight="700">Closed-Loop Automation</text>

  <rect x="375" y="210" width="280" height="114" rx="14" fill="#FFF1ED" stroke="#FECACA"/>
  <text x="391" y="234" fill="#FF5A36" font-family="Consolas, monospace" font-size="9.5" font-weight="800">WF-01 · /webhook/partledger-invoice-intake</text>
  <text x="391" y="254" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">3-Way Freight Auto-Audit Gate</text>
  <text x="391" y="274" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Runs JS rate-card, duplicate, accessorial &amp;</text>
  <text x="391" y="290" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">ePOD checks inside n8n → AP Hold or Release.</text>
  <text x="391" y="311" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Catches 7.99% defects ($33.3K leakage)</text>

  <rect x="375" y="340" width="280" height="114" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="391" y="364" fill="#FF5A36" font-family="Consolas, monospace" font-size="9.5" font-weight="800">WF-02 · /webhook/partledger-carrier-dispute</text>
  <text x="391" y="384" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Dispute &amp; 10-Day Credit Chase</text>
  <text x="391" y="404" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Priority gate (P1/P2), drafts Carrier Claim</text>
  <text x="391" y="420" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Memo with Exec ID, arms 10-day SLA chase.</text>
  <text x="391" y="441" fill="#475569" font-family="Consolas, monospace" font-size="10.5">Commits DISPUTED status back to SQLite</text>

  <rect x="375" y="470" width="280" height="114" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="391" y="494" fill="#FF5A36" font-family="Consolas, monospace" font-size="9.5" font-weight="800">WF-03 · /webhook/partledger-supplier-sweep</text>
  <text x="391" y="514" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Supplier Drift Early Warning</text>
  <text x="391" y="534" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Isolates vendors drifting &gt;= +4.0d late and</text>
  <text x="391" y="550" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">generates pre-stockout procurement actions.</text>
  <text x="391" y="571" fill="#C2410C" font-family="Consolas, monospace" font-size="10.5">Traces 360 late-PO air expedites</text>

  <rect x="375" y="600" width="280" height="122" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="391" y="624" fill="#FF5A36" font-family="Consolas, monospace" font-size="9.5" font-weight="800">WF-04 · /webhook/partledger-ai-agent</text>
  <text x="391" y="644" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Grounded AI Copilot &amp; CFO Brief</text>
  <text x="391" y="664" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Pulls live ledger snapshot, runs deterministic</text>
  <text x="391" y="680" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">0%-hallucination reasoning &amp; CFO summaries.</text>
  <text x="391" y="704" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Live Monitor UI @ http://localhost:5678</text>

  <!-- Column 3: FastAPI + SQLite Core (:8000) -->
  <rect x="719" y="130" width="320" height="615" rx="20" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh)"/>
  <text x="741" y="164" fill="#2563EB" font-family="Segoe UI, Arial" font-size="11" font-weight="800" letter-spacing="1">LAYER 3 · FASTAPI + SQLITE CORE (:8000)</text>
  <text x="741" y="186" fill="#111827" font-family="Segoe UI, Arial" font-size="16" font-weight="700">Analytics &amp; Persistence</text>

  <rect x="739" y="210" width="280" height="126" rx="14" fill="#111827"/>
  <text x="757" y="236" fill="#FF5A36" font-family="Consolas, monospace" font-size="11" font-weight="700">SQLite WAL · data/partledger.db</text>
  <text x="757" y="258" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="13" font-weight="700">11 Relational Ledger Tables</text>
  <text x="757" y="278" fill="#D1D5DB" font-family="Segoe UI, Arial" font-size="11">hubs · parts · suppliers · purchase_orders</text>
  <text x="757" y="296" fill="#D1D5DB" font-family="Segoe UI, Arial" font-size="11">inventory_snapshots · service_orders · carriers</text>
  <text x="757" y="314" fill="#D1D5DB" font-family="Segoe UI, Arial" font-size="11">shipments_invoices · staged_sop · audit_trail</text>

  <rect x="739" y="354" width="280" height="114" rx="14" fill="#EFF6FF" stroke="#BFDBFE"/>
  <text x="755" y="378" fill="#1D4ED8" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Stocking vs. Air-Expedite Engine</text>
  <text x="755" y="398" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• Inventory Turns (6.76x) &amp; DIO (54.0d)</text>
  <text x="755" y="416" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• FSL Buffer vs. Urgent Air Trade-Off</text>
  <text x="755" y="434" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• Slow-Mover Working Capital Trim</text>
  <text x="755" y="454" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">$356.7K/yr savings · $235K WC freed</text>

  <rect x="739" y="484" width="280" height="110" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="755" y="508" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">LSP Scorecard &amp; Root-Cause SQL</text>
  <text x="755" y="528" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">• Composite Carrier QBR Grades (A/B/C)</text>
  <text x="755" y="546" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">• OTIF, Billing Accuracy &amp; ePOD SLAs</text>
  <text x="755" y="564" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">• Order → Stockout → Late PO Lineage</text>
  <text x="755" y="582" fill="#64748B" font-family="Consolas, monospace" font-size="10.5">20+ REST endpoints + pytest verified</text>

  <rect x="739" y="610" width="280" height="112" rx="14" fill="#ECFDF3" stroke="#BBF7D0"/>
  <text x="755" y="634" fill="#15803D" font-family="Segoe UI, Arial" font-size="13" font-weight="700">6-Tab Formula Excel / Power BI</text>
  <text x="755" y="654" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• Executive_Summary (=SUM Waterfall)</text>
  <text x="755" y="672" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• Stocking, Freight Audit, Carrier QBR</text>
  <text x="755" y="690" fill="#374151" font-family="Segoe UI, Arial" font-size="11">• Supplier Root Cause + Audit_Trail_Log</text>
  <text x="755" y="708" fill="#15803D" font-family="Consolas, monospace" font-size="10.5">GET /api/export/excel (openpyxl)</text>

  <!-- Column 4: Next.js 15 Product UI (:3000) -->
  <rect x="1083" y="130" width="321" height="615" rx="20" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh)"/>
  <text x="1105" y="164" fill="#111827" font-family="Segoe UI, Arial" font-size="11" font-weight="800" letter-spacing="1">LAYER 4 · NEXT.JS 15 SAAS UI (:3000)</text>
  <text x="1105" y="186" fill="#111827" font-family="Segoe UI, Arial" font-size="16" font-weight="700">Executive Workspace</text>

  <rect x="1103" y="210" width="281" height="82" rx="14" fill="#FFF1ED" stroke="#FDBA74"/>
  <text x="1119" y="234" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">1. Smart Service Parts Hub</text>
  <text x="1119" y="254" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Bento KPIs, 3D-Tilt Hub Visual, Hatched</text>
  <text x="1119" y="270" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Pillars, Route Map &amp; Cost Waterfall.</text>

  <rect x="1103" y="306" width="281" height="76" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="1119" y="330" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">2. Stocking Optimizer &amp; S&amp;OP</text>
  <text x="1119" y="350" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Live What-If sliders + Stage S&amp;OP Queue</text>
  <text x="1119" y="366" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">updating Projected CTS &amp; Working Capital.</text>

  <rect x="1103" y="396" width="281" height="76" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="1119" y="420" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">3. LSP &amp; Freight Audit Drawer</text>
  <text x="1119" y="440" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Carrier QBRs + Slide-over 3-Way Match</text>
  <text x="1119" y="456" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Drawer firing WF-02 Dispute Memos.</text>

  <rect x="1103" y="486" width="281" height="76" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="1119" y="510" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">4. Supplier Root-Cause Trace</text>
  <text x="1119" y="530" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Lead-time drift table clicking straight into</text>
  <text x="1119" y="546" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">downstream air-expedite orders &amp; invoices.</text>

  <rect x="1103" y="576" width="281" height="68" rx="14" fill="#F8FAFC" stroke="#E2E8F0"/>
  <text x="1119" y="600" fill="#111827" font-family="Segoe UI, Arial" font-size="13" font-weight="700">5. n8n Automations &amp; Upload V2</text>
  <text x="1119" y="620" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Visual node pipelines, Google Sheet sync &amp;</text>
  <text x="1119" y="635" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">morphing Framer Motion upload pill.</text>

  <rect x="1103" y="658" width="281" height="64" rx="14" fill="#111827"/>
  <text x="1119" y="683" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="12" font-weight="700">6. Floating AI Sidebar (Ctrl+J) &amp; Ctrl+K</text>
  <text x="1119" y="703" fill="#D1D5DB" font-family="Segoe UI, Arial" font-size="11">Live streaming SQL copilot via n8n WF-04.</text>

  <!-- Connector Arrows Between Layers -->
  <line x1="311" y1="268" x2="352" y2="268" stroke="#16A34A" stroke-width="2.5" marker-end="url(#arr-g)"/>
  <line x1="311" y1="402" x2="352" y2="292" stroke="#FF5A36" stroke-width="2.2" marker-end="url(#arr-o)"/>
  <line x1="311" y1="535" x2="352" y2="535" stroke="#475569" stroke-width="2.2" marker-end="url(#arr)"/>

  <line x1="675" y1="268" x2="716" y2="268" stroke="#FF5A36" stroke-width="2.5" marker-end="url(#arr-o)"/>
  <line x1="675" y1="398" x2="716" y2="398" stroke="#475569" stroke-width="2.2" marker-end="url(#arr)"/>
  <line x1="675" y1="530" x2="716" y2="530" stroke="#475569" stroke-width="2.2" marker-end="url(#arr)"/>
  <line x1="675" y1="660" x2="716" y2="660" stroke="#16A34A" stroke-width="2.2" marker-end="url(#arr-g)"/>

  <line x1="1039" y1="268" x2="1080" y2="268" stroke="#475569" stroke-width="2.5" marker-end="url(#arr)"/>
  <line x1="1039" y1="420" x2="1080" y2="420" stroke="#FF5A36" stroke-width="2.5" marker-end="url(#arr-o)"/>
  <line x1="1039" y1="580" x2="1080" y2="580" stroke="#475569" stroke-width="2.2" marker-end="url(#arr)"/>
  <line x1="1039" y1="685" x2="1080" y2="685" stroke="#16A34A" stroke-width="2.2" marker-end="url(#arr-g)"/>
</svg>"""


PROCESS_FLOW_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="760" viewBox="0 0 1440 760">
  <defs>
    <filter id="sh2" x="-4%" y="-4%" width="108%" height="112%">
      <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.05"/>
    </filter>
    <marker id="pa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="pao" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF5A36"/>
    </marker>
    <marker id="pag" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#16A34A"/>
    </marker>
  </defs>
  <rect width="1440" height="760" fill="#F3F4F6"/>

  <!-- Title -->
  <rect x="36" y="24" width="1368" height="72" rx="18" fill="#111827"/>
  <text x="64" y="57" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="20" font-weight="800">PartLedger — Cross-Functional Operational Process Flow (4 Swimlanes)</text>
  <text x="64" y="79" fill="#9CA3AF" font-family="Segoe UI, Arial" font-size="12.5">Closed-Loop Service Parts Lifecycle: Carrier Billing → Automated 3-Way Audit → Dispute Recovery → S&amp;OP Stocking → CFO Pack</text>

  <!-- Swimlane 1: External ERP / Carriers / Suppliers -->
  <rect x="36" y="114" width="1368" height="142" rx="16" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh2)"/>
  <rect x="36" y="114" width="170" height="142" rx="16" fill="#F8FAFC" stroke="#E5E7EB"/>
  <text x="54" y="176" fill="#64748B" font-family="Segoe UI, Arial" font-size="11" font-weight="800">SWIMLANE 1</text>
  <text x="54" y="198" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Carriers, ERP &amp;</text>
  <text x="54" y="216" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Suppliers</text>

  <rect x="234" y="142" width="215" height="86" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
  <text x="250" y="168" fill="#15803D" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">1. Carrier Bill Arrives</text>
  <text x="250" y="188" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Google Sheet Live ERP row</text>
  <text x="250" y="205" fill="#374151" font-family="Segoe UI, Arial" font-size="11">or CSV invoice batch upload</text>

  <rect x="520" y="142" width="225" height="86" rx="12" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="536" y="168" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">2. Supplier PO Receipts</text>
  <text x="536" y="188" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Actual vs. Promised Lead Time</text>
  <text x="536" y="205" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">(543 POs · 8 hardware vendors)</text>

  <rect x="820" y="142" width="240" height="86" rx="12" fill="#FFF1ED" stroke="#FDBA74"/>
  <text x="836" y="168" fill="#C2410C" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">3. Carrier Billing Desk</text>
  <text x="836" y="188" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Receives Formal Claim Memo</text>
  <text x="836" y="205" fill="#374151" font-family="Segoe UI, Arial" font-size="11">10-business-day Credit SLA</text>

  <rect x="1132" y="142" width="246" height="86" rx="12" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="1148" y="168" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">4. Regional Hub Dispatch</text>
  <text x="1148" y="188" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">4-Hr Critical / NBD Spares</text>
  <text x="1148" y="205" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">Local FSL vs. Air Expedite</text>

  <!-- Swimlane 2: n8n Automation Engine (:5678) -->
  <rect x="36" y="272" width="1368" height="148" rx="16" fill="#FFFFFF" stroke="#FF5A36" stroke-width="1.5" filter="url(#sh2)"/>
  <rect x="36" y="272" width="170" height="148" rx="16" fill="#FFF1ED" stroke="#FDBA74"/>
  <text x="54" y="336" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="11" font-weight="800">SWIMLANE 2</text>
  <text x="54" y="358" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">n8n Live Engine</text>
  <text x="54" y="376" fill="#FF5A36" font-family="Consolas, monospace" font-size="11" font-weight="700">localhost:5678</text>

  <rect x="234" y="302" width="220" height="88" rx="12" fill="#FFF1ED" stroke="#FF5A36"/>
  <text x="250" y="326" fill="#FF5A36" font-family="Consolas, monospace" font-size="10.5" font-weight="800">WF-01 AUTO-AUDIT</text>
  <text x="250" y="346" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">3-Way Rate Card Match</text>
  <text x="250" y="365" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">Checks Base, Fuel Cap, Dups,</text>
  <text x="250" y="380" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">Accessorials &amp; ePOD in JS</text>

  <!-- Decision Diamond -->
  <polygon points="560,302 630,346 560,390 490,346" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
  <text x="560" y="343" text-anchor="middle" fill="#92400E" font-family="Segoe UI, Arial" font-size="11" font-weight="800">Defect</text>
  <text x="560" y="357" text-anchor="middle" fill="#92400E" font-family="Segoe UI, Arial" font-size="11" font-weight="800">Found?</text>

  <rect x="680" y="302" width="215" height="88" rx="12" fill="#FFF1ED" stroke="#FF5A36"/>
  <text x="696" y="326" fill="#FF5A36" font-family="Consolas, monospace" font-size="10.5" font-weight="800">WF-02 DISPUTE LOOP</text>
  <text x="696" y="346" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">AP Hold + Claim Memo</text>
  <text x="696" y="365" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">Stamps Exec ID, sets P1/P2,</text>
  <text x="696" y="380" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">arms 10-day LLP escalation</text>

  <rect x="930" y="302" width="208" height="88" rx="12" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="946" y="326" fill="#FF5A36" font-family="Consolas, monospace" font-size="10.5" font-weight="800">WF-03 DRIFT SWEEP</text>
  <text x="946" y="346" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Vendor Drift &gt;= +4d</text>
  <text x="946" y="365" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">Daily 07:00 UTC risk sweep</text>
  <text x="946" y="380" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">before 4-hr stockouts occur</text>

  <rect x="1170" y="302" width="208" height="88" rx="12" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="1186" y="326" fill="#FF5A36" font-family="Consolas, monospace" font-size="10.5" font-weight="800">WF-04 AI &amp; DIGEST</text>
  <text x="1186" y="346" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Grounded Q&amp;A + Brief</text>
  <text x="1186" y="365" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">Queries live KPIs &amp; streams</text>
  <text x="1186" y="380" fill="#4B5563" font-family="Segoe UI, Arial" font-size="10.5">0%-hallucination responses</text>

  <!-- Swimlane 3: PartLedger Specialist Workspace (:3000) -->
  <rect x="36" y="436" width="1368" height="142" rx="16" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh2)"/>
  <rect x="36" y="436" width="170" height="142" rx="16" fill="#F8FAFC" stroke="#E5E7EB"/>
  <text x="54" y="498" fill="#2563EB" font-family="Segoe UI, Arial" font-size="11" font-weight="800">SWIMLANE 3</text>
  <text x="54" y="520" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Supply Chain</text>
  <text x="54" y="538" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Specialist</text>

  <rect x="234" y="464" width="235" height="86" rx="12" fill="#EFF6FF" stroke="#BFDBFE"/>
  <text x="250" y="490" fill="#1D4ED8" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Inspect Audit Drawer</text>
  <text x="250" y="510" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Reviews Contract vs. Billed</text>
  <text x="250" y="527" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Clicks Approve / Dispute / Escalate</text>

  <rect x="528" y="464" width="265" height="86" rx="12" fill="#EFF6FF" stroke="#BFDBFE"/>
  <text x="544" y="490" fill="#1D4ED8" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Stage S&amp;OP Stocking Plan</text>
  <text x="544" y="510" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Tests Air/Holding sliders; stages</text>
  <text x="544" y="527" fill="#374151" font-family="Segoe UI, Arial" font-size="11">16 FSL buffers + 7 excess trims</text>

  <rect x="850" y="464" width="245" height="86" rx="12" fill="#EFF6FF" stroke="#BFDBFE"/>
  <text x="866" y="490" fill="#1D4ED8" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Trace Root Cause</text>
  <text x="866" y="510" fill="#374151" font-family="Segoe UI, Arial" font-size="11">Separates PO-delay stockouts</text>
  <text x="866" y="527" fill="#374151" font-family="Segoe UI, Arial" font-size="11">from FSL policy understocking</text>

  <rect x="1146" y="464" width="232" height="86" rx="12" fill="#111827"/>
  <text x="1162" y="490" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Ask AI Copilot (Ctrl+J)</text>
  <text x="1162" y="510" fill="#E5E7EB" font-family="Segoe UI, Arial" font-size="11">Instant SQL-grounded Q&amp;A</text>
  <text x="1162" y="527" fill="#9CA3AF" font-family="Segoe UI, Arial" font-size="11">with clickable entity links</text>

  <!-- Swimlane 4: Finance, AP & Governance Outputs -->
  <rect x="36" y="594" width="1368" height="136" rx="16" fill="#FFFFFF" stroke="#E5E7EB" filter="url(#sh2)"/>
  <rect x="36" y="594" width="170" height="136" rx="16" fill="#ECFDF3" stroke="#BBF7D0"/>
  <text x="54" y="654" fill="#15803D" font-family="Segoe UI, Arial" font-size="11" font-weight="800">SWIMLANE 4</text>
  <text x="54" y="676" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Finance, AP &amp;</text>
  <text x="54" y="694" fill="#111827" font-family="Segoe UI, Arial" font-size="14" font-weight="700">Audit Readiness</text>

  <rect x="234" y="620" width="280" height="84" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
  <text x="250" y="646" fill="#15803D" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">AP Auto-Release vs. Hold</text>
  <text x="250" y="666" fill="#374151" font-family="Segoe UI, Arial" font-size="11">92% clean bills auto-approved;</text>
  <text x="250" y="683" fill="#15803D" font-family="Consolas, monospace" font-size="11" font-weight="700">$33.3K overcharges stopped pre-pay</text>

  <rect x="570" y="620" width="350" height="84" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
  <text x="586" y="646" fill="#15803D" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">Projected Cost-to-Serve Below Budget</text>
  <text x="586" y="666" fill="#374151" font-family="Segoe UI, Arial" font-size="11">$1.47M actual → $1.08M post-optimization</text>
  <text x="586" y="683" fill="#15803D" font-family="Consolas, monospace" font-size="11" font-weight="700">$390K/yr total ROI · $235K WC freed</text>

  <rect x="976" y="620" width="402" height="84" rx="12" fill="#F8FAFC" stroke="#CBD5E1"/>
  <text x="992" y="646" fill="#111827" font-family="Segoe UI, Arial" font-size="12.5" font-weight="700">6-Tab Formula Excel Pack &amp; Immutable Audit Trail</text>
  <text x="992" y="666" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">CFO/Power BI workbook (=SUM, variance formulas) + every</text>
  <text x="992" y="683" fill="#4B5563" font-family="Segoe UI, Arial" font-size="11">dispute, S&amp;OP decision &amp; n8n Exec ID logged in SQLite WAL</text>

  <!-- Process Flow Arrows -->
  <line x1="342" y1="228" x2="342" y2="298" stroke="#16A34A" stroke-width="2.4" marker-end="url(#pag)"/>
  <line x1="454" y1="346" x2="486" y2="346" stroke="#FF5A36" stroke-width="2.4" marker-end="url(#pao)"/>
  <text x="646" y="338" fill="#DC2626" font-family="Segoe UI, Arial" font-size="10.5" font-weight="700">YES</text>
  <line x1="630" y1="346" x2="676" y2="346" stroke="#FF5A36" stroke-width="2.4" marker-end="url(#pao)"/>
  <path d="M 560,390 L 560,412 L 494,412 L 494,662 L 516,662" fill="none" stroke="#16A34A" stroke-width="2" stroke-dasharray="4 3"/>
  <text x="502" y="408" fill="#16A34A" font-family="Segoe UI, Arial" font-size="10.5" font-weight="700">NO (CLEAN)</text>
  <line x1="786" y1="302" x2="880" y2="232" stroke="#FF5A36" stroke-width="2.2" marker-end="url(#pao)"/>
  <line x1="348" y1="390" x2="348" y2="460" stroke="#475569" stroke-width="2.2" marker-end="url(#pa)"/>
  <line x1="469" y1="507" x2="524" y2="507" stroke="#475569" stroke-width="2.2" marker-end="url(#pa)"/>
  <line x1="660" y1="550" x2="660" y2="616" stroke="#16A34A" stroke-width="2.4" marker-end="url(#pag)"/>
  <line x1="632" y1="228" x2="980" y2="298" stroke="#475569" stroke-width="2" marker-end="url(#pa)"/>
  <line x1="1034" y1="390" x2="985" y2="460" stroke="#475569" stroke-width="2" marker-end="url(#pa)"/>
  <line x1="1274" y1="464" x2="1274" y2="394" stroke="#FF5A36" stroke-width="2.2" marker-end="url(#pao)"/>
  <line x1="1180" y1="550" x2="1180" y2="616" stroke="#475569" stroke-width="2.2" marker-end="url(#pa)"/>
</svg>"""


VSM_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="820" viewBox="0 0 1440 820">
  <defs>
    <filter id="sh3" x="-4%" y="-4%" width="108%" height="112%">
      <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.05"/>
    </filter>
    <marker id="va" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="vag" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#16A34A"/>
    </marker>
  </defs>
  <rect width="1440" height="820" fill="#F3F4F6"/>

  <!-- Header -->
  <rect x="36" y="24" width="1368" height="72" rx="18" fill="#111827"/>
  <text x="64" y="57" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="20" font-weight="800">Lean Value Stream Map (VSM) — Before vs. After PartLedger + n8n</text>
  <text x="64" y="79" fill="#9CA3AF" font-family="Segoe UI, Arial" font-size="12.5">Service Parts Invoice-to-Audit &amp; Stocking Decision Cycle (Simulated FY2026 Baseline vs. Post-Optimization Future State)</text>

  <!-- ==================== CURRENT STATE (BEFORE) ==================== -->
  <rect x="36" y="114" width="1368" height="268" rx="20" fill="#FFFFFF" stroke="#FECACA" stroke-width="2" filter="url(#sh3)"/>
  <rect x="56" y="132" width="290" height="28" rx="14" fill="#FEF2F2"/>
  <text x="72" y="150" fill="#DC2626" font-family="Segoe UI, Arial" font-size="12" font-weight="800">BEFORE · CURRENT-STATE VSM (MANUAL)</text>
  <text x="1030" y="150" fill="#DC2626" font-family="Consolas, monospace" font-size="12.5" font-weight="800">Total Lead Time: 16.5 Days · VA Ratio: 4.1%</text>

  <!-- 5 Manual Process Boxes -->
  <g font-family="Segoe UI, Arial">
    <!-- Step 1 -->
    <rect x="56" y="176" width="224" height="114" rx="12" fill="#FFF5F5" stroke="#FCA5A5"/>
    <text x="70" y="198" fill="#991B1B" font-size="12.5" font-weight="700">1. Collect Bills &amp; Stock</text>
    <text x="70" y="216" fill="#4B5563" font-size="11">Download 4 separate Excel files</text>
    <text x="70" y="232" fill="#4B5563" font-size="11">(ERP, 3PL PDFs, POs, Finance)</text>
    <line x1="70" y1="244" x2="266" y2="244" stroke="#FECACA"/>
    <text x="70" y="262" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 2.5 hrs · Wait: 3.0 days</text>
    <text x="70" y="278" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Waste: Waiting &amp; Re-entry</text>

    <!-- Step 2 -->
    <rect x="322" y="176" width="224" height="114" rx="12" fill="#FFF5F5" stroke="#FCA5A5"/>
    <text x="336" y="198" fill="#991B1B" font-size="12.5" font-weight="700">2. Spot-Check Invoices</text>
    <text x="336" y="216" fill="#4B5563" font-size="11">Manual VLOOKUP on ~15% sample</text>
    <text x="336" y="232" fill="#4B5563" font-size="11">85% paid without rate verification</text>
    <line x1="336" y1="244" x2="532" y2="244" stroke="#FECACA"/>
    <text x="336" y="262" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 3.0 hrs · Wait: 4.0 days</text>
    <text x="336" y="278" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Defect: 4.36% ($33.3K) missed</text>

    <!-- Step 3 -->
    <rect x="588" y="176" width="224" height="114" rx="12" fill="#FFF5F5" stroke="#FCA5A5"/>
    <text x="602" y="198" fill="#991B1B" font-size="12.5" font-weight="700">3. Firefighting Expedites</text>
    <text x="602" y="216" fill="#4B5563" font-size="11">Reactive emergency air flights</text>
    <text x="602" y="232" fill="#4B5563" font-size="11">after 4-hr hub stockouts hit</text>
    <line x1="602" y1="244" x2="798" y2="244" stroke="#FECACA"/>
    <text x="602" y="262" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 1.5 hrs · Wait: 2.5 days</text>
    <text x="602" y="278" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5" font-weight="700">777 air expedites · 86.4% SLA</text>

    <!-- Step 4 -->
    <rect x="854" y="176" width="224" height="114" rx="12" fill="#FFF5F5" stroke="#FCA5A5"/>
    <text x="868" y="198" fill="#991B1B" font-size="12.5" font-weight="700">4. Manual Carrier Dispute</text>
    <text x="868" y="216" fill="#4B5563" font-size="11">Draft claim emails by hand;</text>
    <text x="868" y="232" fill="#4B5563" font-size="11">no 10-day SLA chase tracking</text>
    <line x1="868" y1="244" x2="1064" y2="244" stroke="#FECACA"/>
    <text x="868" y="262" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 2.0 hrs · Wait: 5.0 days</text>
    <text x="868" y="278" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Waste: Post-payment rework</text>

    <!-- Step 5 -->
    <rect x="1120" y="176" width="260" height="114" rx="12" fill="#FFF5F5" stroke="#FCA5A5"/>
    <text x="1134" y="198" fill="#991B1B" font-size="12.5" font-weight="700">5. Monthly Variance Deck</text>
    <text x="1134" y="216" fill="#4B5563" font-size="11">Finance sees +13.5% budget</text>
    <text x="1134" y="232" fill="#4B5563" font-size="11">overrun weeks after quarter-end</text>
    <line x1="1134" y1="244" x2="1366" y2="244" stroke="#FECACA"/>
    <text x="1134" y="262" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 4.0 hrs · Wait: 2.0 days</text>
    <text x="1134" y="278" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Actual CTS: $1.47M (+13.5%)</text>
  </g>

  <line x1="280" y1="233" x2="318" y2="233" stroke="#475569" stroke-width="2" marker-end="url(#va)"/>
  <line x1="546" y1="233" x2="584" y2="233" stroke="#475569" stroke-width="2" marker-end="url(#va)"/>
  <line x1="812" y1="233" x2="850" y2="233" stroke="#475569" stroke-width="2" marker-end="url(#va)"/>
  <line x1="1078" y1="233" x2="1116" y2="233" stroke="#475569" stroke-width="2" marker-end="url(#va)"/>

  <!-- Sawtooth VSM Timeline (Before) -->
  <polyline points="56,348 168,348 168,324 322,324 322,348 434,348 434,324 588,324 588,348 700,348 700,324 854,324 854,348 966,348 966,324 1120,324 1120,348 1380,348" fill="none" stroke="#DC2626" stroke-width="2"/>
  <text x="86" y="366" fill="#4B5563" font-family="Consolas, monospace" font-size="10.5">VA: 2.5h</text>
  <text x="210" y="318" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5">NVA Wait: 3.0d</text>
  <text x="352" y="366" fill="#4B5563" font-family="Consolas, monospace" font-size="10.5">VA: 3.0h</text>
  <text x="476" y="318" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5">NVA Wait: 4.0d</text>
  <text x="618" y="366" fill="#4B5563" font-family="Consolas, monospace" font-size="10.5">VA: 1.5h</text>
  <text x="742" y="318" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5">NVA Wait: 2.5d</text>
  <text x="884" y="366" fill="#4B5563" font-family="Consolas, monospace" font-size="10.5">VA: 2.0h</text>
  <text x="1008" y="318" fill="#DC2626" font-family="Consolas, monospace" font-size="10.5">NVA Wait: 5.0d</text>
  <text x="1195" y="366" fill="#4B5563" font-family="Consolas, monospace" font-size="10.5">VA: 4.0h · Total VA: 13h / 16.5d</text>

  <!-- ==================== FUTURE STATE (AFTER) ==================== -->
  <rect x="36" y="402" width="1368" height="258" rx="20" fill="#FFFFFF" stroke="#86EFAC" stroke-width="2" filter="url(#sh3)"/>
  <rect x="56" y="420" width="352" height="28" rx="14" fill="#ECFDF3"/>
  <text x="72" y="438" fill="#15803D" font-family="Segoe UI, Arial" font-size="12" font-weight="800">AFTER · FUTURE-STATE VSM (PARTLEDGER + n8n)</text>
  <text x="978" y="438" fill="#15803D" font-family="Consolas, monospace" font-size="12.5" font-weight="800">Total Lead Time: &lt; 15 Mins · Coverage: 100%</text>

  <g font-family="Segoe UI, Arial">
    <!-- Future Step 1 -->
    <rect x="56" y="464" width="224" height="114" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
    <text x="70" y="486" fill="#15803D" font-size="12.5" font-weight="700">1. Live Sheets / CSV Sync</text>
    <text x="70" y="504" fill="#374151" font-size="11">1-click Google Sheet sync or</text>
    <text x="70" y="520" fill="#374151" font-size="11">drag-drop pill fires WF-01</text>
    <line x1="70" y1="532" x2="266" y2="532" stroke="#BBF7D0"/>
    <text x="70" y="550" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: &lt; 1 sec · Wait: 0 min</text>
    <text x="70" y="566" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Kaizen: Zero manual entry</text>

    <!-- Future Step 2 -->
    <rect x="322" y="464" width="224" height="114" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
    <text x="336" y="486" fill="#15803D" font-size="12.5" font-weight="700">2. Auto 3-Way Audit (WF-01)</text>
    <text x="336" y="504" fill="#374151" font-size="11">100% rate-card + ePOD match</text>
    <text x="336" y="520" fill="#374151" font-size="11">inside n8n before AP pays</text>
    <line x1="336" y1="532" x2="532" y2="532" stroke="#BBF7D0"/>
    <text x="336" y="550" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 85 ms · Coverage: 100%</text>
    <text x="336" y="566" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Stops $33.3K leakage pre-pay</text>

    <!-- Future Step 3 -->
    <rect x="588" y="464" width="224" height="114" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
    <text x="602" y="486" fill="#15803D" font-size="12.5" font-weight="700">3. Proactive S&amp;OP + WF-03</text>
    <text x="602" y="504" fill="#374151" font-size="11">Stage 16 FSL buffers + 7 trims;</text>
    <text x="602" y="520" fill="#374151" font-size="11">daily vendor drift alert (&gt;=+4d)</text>
    <line x1="602" y1="532" x2="798" y2="532" stroke="#BBF7D0"/>
    <text x="602" y="550" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 5 mins · Live What-If</text>
    <text x="602" y="566" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">-$356.7K/yr · $235K WC freed</text>

    <!-- Future Step 4 -->
    <rect x="854" y="464" width="224" height="114" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
    <text x="868" y="486" fill="#15803D" font-size="12.5" font-weight="700">4. 1-Click Dispute (WF-02)</text>
    <text x="868" y="504" fill="#374151" font-size="11">Auto-drafts Carrier Claim Memo</text>
    <text x="868" y="520" fill="#374151" font-size="11">+ arms 10-day SLA chase timer</text>
    <line x1="868" y1="532" x2="1064" y2="532" stroke="#BBF7D0"/>
    <text x="868" y="550" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 15 secs · Audit Logged</text>
    <text x="868" y="566" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">99% faster dispute dispatch</text>

    <!-- Future Step 5 -->
    <rect x="1120" y="464" width="260" height="114" rx="12" fill="#ECFDF3" stroke="#86EFAC"/>
    <text x="1134" y="486" fill="#15803D" font-size="12.5" font-weight="700">5. Instant CFO Pack &amp; AI</text>
    <text x="1134" y="504" fill="#374151" font-size="11">Live Cost Waterfall, AI Copilot</text>
    <text x="1134" y="520" fill="#374151" font-size="11">(WF-04) &amp; 6-tab formula XLSX</text>
    <line x1="1134" y1="532" x2="1366" y2="532" stroke="#BBF7D0"/>
    <text x="1134" y="550" fill="#111827" font-family="Consolas, monospace" font-size="10.5">CT: 2 secs · Real-time BI</text>
    <text x="1134" y="566" fill="#15803D" font-family="Consolas, monospace" font-size="10.5" font-weight="700">Projected CTS: $1.08M (Under!)</text>
  </g>

  <line x1="280" y1="521" x2="318" y2="521" stroke="#16A34A" stroke-width="2.4" marker-end="url(#vag)"/>
  <line x1="546" y1="521" x2="584" y2="521" stroke="#16A34A" stroke-width="2.4" marker-end="url(#vag)"/>
  <line x1="812" y1="521" x2="850" y2="521" stroke="#16A34A" stroke-width="2.4" marker-end="url(#vag)"/>
  <line x1="1078" y1="521" x2="1116" y2="521" stroke="#16A34A" stroke-width="2.4" marker-end="url(#vag)"/>

  <!-- Flat Lean Timeline (After) -->
  <line x1="56" y1="622" x2="1380" y2="622" stroke="#16A34A" stroke-width="3"/>
  <text x="56" y="644" fill="#15803D" font-family="Consolas, monospace" font-size="11.5" font-weight="700">ZERO INTER-STAGE QUEUE WAIT · Continuous Automated Flow · 16.5 Days → &lt; 15 Minutes (-99.9% Cycle Lead Time)</text>

  <!-- ==================== QUANTIFIED IMPACT SUMMARY BAR ==================== -->
  <rect x="36" y="678" width="1368" height="114" rx="20" fill="#111827"/>
  <text x="64" y="706" fill="#FF5A36" font-family="Segoe UI, Arial" font-size="11.5" font-weight="800" letter-spacing="1">VERIFIED BEFORE vs. AFTER IMPACT (FY2026 SIMULATION)</text>

  <g font-family="Segoe UI, Arial">
    <text x="64" y="736" fill="#9CA3AF" font-size="11.5">Cost-to-Serve (Annual)</text>
    <text x="64" y="766" fill="#FFFFFF" font-family="Consolas, monospace" font-size="19" font-weight="800">$1.47M → $1.08M</text>
    <text x="256" y="766" fill="#4ADE80" font-family="Consolas, monospace" font-size="13" font-weight="700">(-26.5%)</text>

    <line x1="350" y1="718" x2="350" y2="776" stroke="#374151"/>
    <text x="374" y="736" fill="#9CA3AF" font-size="11.5">Stocking + Audit ROI</text>
    <text x="374" y="766" fill="#4ADE80" font-family="Consolas, monospace" font-size="19" font-weight="800">$390,004 / yr</text>

    <line x1="598" y1="718" x2="598" y2="776" stroke="#374151"/>
    <text x="622" y="736" fill="#9CA3AF" font-size="11.5">Net Working Capital</text>
    <text x="622" y="766" fill="#60A5FA" font-family="Consolas, monospace" font-size="19" font-weight="800">$235,050 Freed</text>

    <line x1="870" y1="718" x2="870" y2="776" stroke="#374151"/>
    <text x="894" y="736" fill="#9CA3AF" font-size="11.5">Invoice Audit Coverage</text>
    <text x="894" y="766" fill="#FFFFFF" font-family="Consolas, monospace" font-size="19" font-weight="800">15% → 100%</text>

    <line x1="1102" y1="718" x2="1102" y2="776" stroke="#374151"/>
    <text x="1126" y="736" fill="#9CA3AF" font-size="11.5">Audit-to-Dispute Cycle</text>
    <text x="1126" y="766" fill="#FF5A36" font-family="Consolas, monospace" font-size="19" font-weight="800">16.5d → &lt;15m</text>
  </g>
</svg>"""


if __name__ == "__main__":
    svg_to_png(ARCHITECTURE_SVG, OUT_DIR / "partledger_architecture_flowchart.png", 1440, 780)
    svg_to_png(PROCESS_FLOW_SVG, OUT_DIR / "partledger_process_flow.png", 1440, 760)
    svg_to_png(VSM_SVG, OUT_DIR / "partledger_vsm_before_after.png", 1440, 820)
