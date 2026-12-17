"""Capture crisp 1440x920 live screenshots of PartLedger (:3000) and n8n Engine (:5678)."""
from __future__ import annotations

import os
import re
import subprocess
import tempfile
import urllib.request

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
OUT_DIR = r"C:\Users\acer\.gemini\antigravity\scratch\partledger\docs\screenshots"
os.makedirs(OUT_DIR, exist_ok=True)


def snap(url: str, fname: str, budget_ms: int = 4000) -> None:
    target = os.path.join(OUT_DIR, fname)
    args = [
        EDGE,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--window-size=1440,920",
    ]
    if budget_ms > 0:
        args.append(f"--virtual-time-budget={budget_ms}")
    args.extend([f"--screenshot={target}", url])
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    print(f"CAPTURED {fname}: {os.path.getsize(target):,} bytes")


if __name__ == "__main__":
    snap("http://127.0.0.1:3000/?static=1", "01_smart_hub_overview.png", 4500)
    snap("http://127.0.0.1:3000/?tab=automations&static=1", "05_n8n_automations_hub.png", 4500)

    # Capture live :5678 HTML without meta-refresh so headless Edge exits cleanly
    html = urllib.request.urlopen("http://127.0.0.1:5678/", timeout=5).read().decode("utf-8")
    html = re.sub(r"<meta[^>]*http-equiv=[\"']refresh[\"'][^>]*>", "", html, flags=re.IGNORECASE)
    tmp = os.path.join(tempfile.gettempdir(), "partledger_n8n_5678.html")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(html)
    snap("file:///" + tmp.replace("\\", "/"), "07_live_n8n_engine_5678.png", 0)
