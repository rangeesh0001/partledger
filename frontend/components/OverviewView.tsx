"use client";

import React, { useState } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import {
  ArrowUpRight,
  DollarSign,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Box,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  MapPin,
  Clock,
  Globe2,
  TrendingDown,
  BarChart3,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { fmtUsd, fmtUsdExact, fmtPct } from "@/lib/api";
import { AnimatedNumber, SPRING_SNAPPY, SPRING_SMOOTH, SPRING_BOUNCY } from "@/components/MotionPrimitives";

interface OverviewViewProps {
  data: any;
  flaggedInvoices: any[];
  onNavigateTab: (tab: string) => void;
  onSelectHub: (hubId: string) => void;
  onOpenInvoice: (invoiceId: string) => void;
}

const HUB_COORDS: Record<string, { x: number; y: number; short: string }> = {
  "HUB-DFW": { x: 64, y: 84, short: "DFW" },
  "HUB-LON": { x: 158, y: 58, short: "LON" },
  "HUB-FRA": { x: 184, y: 66, short: "FRA" },
  "HUB-BLR": { x: 256, y: 108, short: "BLR" },
  "HUB-SIN": { x: 294, y: 124, short: "SIN" },
};

export default function OverviewView({
  data,
  flaggedInvoices,
  onNavigateTab,
  onSelectHub,
  onOpenInvoice,
}: OverviewViewProps) {
  const [hubIdx, setHubIdx] = useState(0);
  const [railDir, setRailDir] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [mapZoom, setMapZoom] = useState(1.0);
  const [stageMode, setStageMode] = useState<"visual" | "waterfall">("visual");

  // Smooth 3D mouse-tilt parallax on the Hero Container Stage
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltX = useSpring(useTransform(mouseY, [-120, 120], [6, -6]), { stiffness: 220, damping: 24 });
  const tiltY = useSpring(useTransform(mouseX, [-220, 220], [-8, 8]), { stiffness: 220, damping: 24 });

  if (!data) return null;
  const k = data.kpis;
  const hubs = data.hubs || [];
  const activeHub = hubs[hubIdx % Math.max(1, hubs.length)] || hubs[0];

  const budgetHealth = Math.max(45, Math.min(100, Math.round(100 - Math.max(0, k.budget_variance_pct))));
  const billingAccuracy = Math.round((100 - k.audit_defect_rate_pct) * 10) / 10;

  const pillars = [
    { label: "Carrier OTIF", pct: Math.round(k.carrier_otif_pct), bg: "#C7C1F7", text: "#1E1B4B", tab: "audit" },
    { label: "Global SLA", pct: Math.round(k.global_sla_adherence_pct), bg: "#D8DCE6", text: "#1E293B", tab: "suppliers" },
    { label: "Billing Acc.", pct: Math.round(billingAccuracy), bg: "#FF5A36", text: "#FFFFFF", tab: "audit" },
    { label: "Budget Eff.", pct: budgetHealth, bg: "#BFE8C8", text: "#14532D", tab: "stocking" },
  ];

  const waterfallColors: Record<string, string> = {
    base: "#64748B",
    avoidable: "#FF5A36",
    total: "#111827",
    projected: "#16A34A",
  };

  const nextHub = () => {
    setRailDir(1);
    setHubIdx((i) => (i + 1) % Math.max(1, hubs.length));
  };
  const prevHub = () => {
    setRailDir(-1);
    setHubIdx((i) => (i - 1 + Math.max(1, hubs.length)) % Math.max(1, hubs.length));
  };

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - (rect.left + rect.width / 2));
    mouseY.set(e.clientY - (rect.top + rect.height / 2));
  };

  const resetTilt = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* ==================== LEFT COLUMN (3 cols) ==================== */}
      <div className="xl:col-span-3 space-y-4">
        {/* Kinetic Editorial Hero Title */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SMOOTH}
          className="px-1 pt-0.5"
        >
          <div className="flex items-center gap-2 text-[28px] font-bold tracking-tight leading-none">
            <span className="text-[var(--accent)]">AI</span>
            <motion.span
              animate={{ x: [0, 4, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className="text-[var(--accent)] font-light text-2xl inline-block"
            >
              →
            </motion.span>
            <span className="text-[var(--text-primary)]">Smart</span>
          </div>
          <div className="text-[28px] font-bold tracking-tight leading-[1.12] text-[var(--text-primary)] mt-0.5">
            Service Parts Hub
          </div>
        </motion.div>

        {/* 2x2 Tactile Spring Mini-KPI Bento Cards */}
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              key: "cts",
              label: "Cost-to-Serve",
              value: k.total_cost_to_serve_usd,
              fmt: (v: number) => fmtUsd(v, true),
              sub: `+${fmtPct(k.budget_variance_pct, 1)} vs budget`,
              subCls: "text-[var(--danger)] font-semibold",
              icon: DollarSign,
              iconCls: "text-[var(--text-secondary)]",
              onClick: () => setStageMode(stageMode === "visual" ? "waterfall" : "visual"),
            },
            {
              key: "turns",
              label: "Inv. Turns",
              value: k.inventory_turns,
              fmt: (v: number) => `${v.toFixed(2)}x`,
              sub: `${k.dio_days}d DIO`,
              subCls: "text-[var(--text-muted)] font-medium",
              icon: RefreshCw,
              iconCls: "text-[var(--text-secondary)]",
              onClick: () => onNavigateTab("stocking"),
            },
            {
              key: "sla",
              label: "Global SLA",
              value: k.global_sla_adherence_pct,
              fmt: (v: number) => `${v.toFixed(1)}%`,
              sub: `${k.expedite_orders} expedites`,
              subCls: "text-[var(--text-muted)] font-medium",
              icon: ShieldCheck,
              iconCls: "text-[var(--text-secondary)]",
              onClick: () => onNavigateTab("suppliers"),
            },
            {
              key: "leak",
              label: "Audit Leakage",
              value: k.billing_leakage_usd,
              fmt: (v: number) => fmtUsd(v, true),
              sub: `${fmtPct(k.audit_defect_rate_pct, 1)} defect rate`,
              subCls: "text-[var(--accent)] font-semibold",
              icon: AlertTriangle,
              iconCls: "text-[var(--accent)]",
              onClick: () => onNavigateTab("audit"),
            },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.key}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...SPRING_SMOOTH, delay: 0.05 * i }}
                whileHover={{ y: -3, boxShadow: "0 12px 28px rgba(15,23,42,0.08)" }}
                whileTap={{ scale: 0.97 }}
                onClick={card.onClick}
                className="bento p-4 text-left group hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`w-8 h-8 rounded-xl subtle-surface flex items-center justify-center ${card.iconCls}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="w-7 h-7 rounded-full subtle-surface group-hover:bg-[var(--accent)] group-hover:text-white flex items-center justify-center text-[var(--text-muted)] transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-[11px] font-medium text-[var(--text-secondary)]">{card.label}</div>
                <div className="num text-xl font-bold text-[var(--text-primary)] mt-0.5">
                  <AnimatedNumber value={card.value} format={card.fmt} />
                </div>
                <div className={`text-[10px] mt-1 num ${card.subCls}`}>{card.sub}</div>
              </motion.button>
            );
          })}
        </div>

        {/* Active Hub Telemetry Card */}
        {activeHub && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SMOOTH, delay: 0.2 }}
            className="bento p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Globe2 className="w-4 h-4 text-[var(--accent)]" />
                <span>Hub Telemetry</span>
              </div>
              <button
                onClick={() => onSelectHub(activeHub.hub_id)}
                className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
              >
                Scope Hub
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeHub.hub_id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-3"
              >
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Active Regional Hub</div>
                  <div className="num text-lg font-bold text-[var(--text-primary)]">#{activeHub.hub_id}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{activeHub.hub_name}</div>
                </div>

                {/* Live Animated SLA Fill Bar */}
                <div className="rounded-xl subtle-surface p-2.5 flex items-center justify-between gap-3">
                  <div className="flex-1 h-2.5 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.round(activeHub.sla_pct))}%` }}
                      transition={SPRING_SMOOTH}
                      className="h-full rounded-full bg-[var(--accent)]"
                    />
                  </div>
                  <span className="num text-[11px] font-bold text-[var(--text-primary)]">
                    {fmtPct(activeHub.sla_pct, 1)} SLA
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] text-xs">
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                      <Box className="w-3.5 h-3.5" /> Role
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">{activeHub.hub_type}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Time Zone
                    </span>
                    <span className="num font-medium text-[var(--text-primary)]">{activeHub.timezone}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                      <TrendingDown className="w-3.5 h-3.5" /> Actual CTS
                    </span>
                    <span className="num font-semibold text-[var(--text-primary)]">
                      {fmtUsd(activeHub.actual_cts_usd, true)}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">vs. Budget</span>
                    <span
                      className={`num font-semibold px-2 py-0.5 rounded-full text-[11px] ${
                        activeHub.variance_pct > 0
                          ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                          : "bg-[var(--success-soft)] text-[var(--success)]"
                      }`}
                    >
                      {activeHub.variance_pct > 0 ? "+" : ""}
                      {fmtPct(activeHub.variance_pct, 1)}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">Post-Action Projected</span>
                    <span className="num font-bold text-[var(--success)]">
                      {fmtUsd(k.projected_cost_to_serve_usd, true)}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* ==================== CENTER STAGE (6 cols) ==================== */}
      <div className="xl:col-span-6 space-y-4">
        {/* Hero Interactive Container Stage with 3D Tilt + Rail-Rolling Transitions */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_SMOOTH, delay: 0.08 }}
          className="bento p-5 flex flex-col justify-between min-h-[378px]"
        >
          {/* Stage Top Bar with Sliding `layoutId` Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl subtle-surface flex items-center justify-center text-[var(--text-primary)]">
                <Layers className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {stageMode === "visual" ? "Service Parts Hub Visual" : "Cost-to-Serve Waterfall"}
              </span>
            </div>

            <div className="relative inline-flex rounded-full subtle-surface p-1 text-xs">
              {(
                [
                  ["visual", "Hub Visual", Box],
                  ["waterfall", "Cost Waterfall", BarChart3],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = stageMode === id;
                return (
                  <button
                    key={id}
                    onClick={() => setStageMode(id)}
                    className={`relative z-10 px-3 py-1 rounded-full font-semibold transition-colors inline-flex items-center gap-1.5 ${
                      active ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="stageModePill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--bg-surface)] shadow-xs"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5" /> {label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {stageMode === "visual" && activeHub ? (
              <motion.div
                key="visual-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onMouseMove={handleStageMove}
                onMouseLeave={resetTilt}
                style={{ perspective: 900 }}
                className="relative flex-1 flex items-center justify-center py-4 overflow-hidden select-none cursor-grab active:cursor-grabbing"
              >
                <AnimatePresence mode="wait" custom={railDir}>
                  <motion.div
                    key={activeHub.hub_id}
                    custom={railDir}
                    initial={{ opacity: 0, x: railDir * 95, scale: 0.94 }}
                    animate={{ opacity: 1, x: 0, scale: zoom }}
                    exit={{ opacity: 0, x: -railDir * 95, scale: 0.94 }}
                    transition={SPRING_SMOOTH}
                    style={{ rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" }}
                    className="w-full max-w-[508px]"
                  >
                    <svg viewBox="0 0 540 245" className="w-full h-auto drop-shadow-[0_22px_26px_rgba(15,23,42,0.14)]">
                      <defs>
                        <linearGradient id="silverCont" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#E9ECF2" />
                          <stop offset="55%" stopColor="#D1D6E0" />
                          <stop offset="100%" stopColor="#B6BFCE" />
                        </linearGradient>
                        <linearGradient id="orangeCont" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FF714E" />
                          <stop offset="55%" stopColor="#FF522B" />
                          <stop offset="100%" stopColor="#DC3612" />
                        </linearGradient>
                        <linearGradient id="chassisGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2D3340" />
                          <stop offset="100%" stopColor="#14171F" />
                        </linearGradient>
                      </defs>

                      <ellipse cx="270" cy="228" rx="228" ry="9" fill="rgba(15,23,42,0.13)" />

                      {/* Upper Silver Container */}
                      <g>
                        <rect x="64" y="16" width="412" height="82" rx="4" fill="url(#silverCont)" stroke="#A7B0C0" strokeWidth="1.5" />
                        {Array.from({ length: 24 }).map((_, i) => (
                          <rect
                            key={`s-${i}`}
                            x={74 + i * 16.5}
                            y="22"
                            width="7"
                            height="70"
                            rx="1.5"
                            fill="rgba(255,255,255,0.30)"
                          />
                        ))}
                        <text x="82" y="42" fill="#334155" fontSize="10" fontWeight="700" fontFamily="monospace">
                          STANDARD NBD BUFFER · {activeHub.region}
                        </text>
                        <text x="82" y="65" fill="#0F172A" fontSize="15" fontWeight="800" fontFamily="monospace">
                          INVENTORY TURNS {activeHub.inventory_turns}x
                        </text>
                        <rect x="366" y="29" width="94" height="22" rx="11" fill="rgba(15,23,42,0.08)" />
                        <text x="413" y="44" textAnchor="middle" fill="#1E293B" fontSize="10" fontWeight="700" fontFamily="monospace">
                          SLA {fmtPct(activeHub.sla_pct, 1)}
                        </text>
                      </g>

                      {/* Lower Signal-Orange Container */}
                      <g>
                        <rect x="64" y="102" width="412" height="90" rx="4" fill="url(#orangeCont)" stroke="#C63210" strokeWidth="1.5" />
                        {Array.from({ length: 24 }).map((_, i) => (
                          <rect
                            key={`o-${i}`}
                            x={74 + i * 16.5}
                            y="108"
                            width="7"
                            height="78"
                            rx="1.5"
                            fill="rgba(0,0,0,0.08)"
                          />
                        ))}
                        <rect x="82" y="114" width="22" height="22" rx="6" fill="rgba(255,255,255,0.22)" />
                        <text x="93" y="129" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">
                          PL
                        </text>
                        <text x="112" y="129" fill="#FFFFFF" fontSize="13" fontWeight="700">
                          PartLedger
                        </text>

                        <text x="355" y="131" fill="#FFFFFF" fontSize="15" fontWeight="800" fontFamily="monospace">
                          #{activeHub.hub_id}
                        </text>
                        <text x="355" y="150" fill="rgba(255,255,255,0.94)" fontSize="13" fontWeight="700" fontFamily="monospace">
                          {fmtUsd(activeHub.actual_cts_usd, true)}
                        </text>
                        <text x="355" y="168" fill="rgba(255,255,255,0.88)" fontSize="10.5" fontWeight="600" fontFamily="monospace">
                          {activeHub.expedite_count} EXPEDITES
                        </text>

                        <text x="82" y="179" fill="rgba(255,255,255,0.9)" fontSize="9.5" fontWeight="600" fontFamily="monospace">
                          {activeHub.hub_name.toUpperCase()} · {activeHub.timezone} · LEAKAGE {fmtUsd(activeHub.leakage_usd, true)}
                        </text>
                      </g>

                      {/* Heavy Flatbed Chassis + Rolling Bogie Wheels */}
                      <rect x="44" y="194" width="452" height="12" rx="3" fill="url(#chassisGrad)" />
                      <rect x="34" y="198" width="12" height="6" rx="2" fill="#374151" />
                      <rect x="494" y="198" width="12" height="6" rx="2" fill="#374151" />
                      {[94, 134, 406, 446].map((cx) => (
                        <g key={cx}>
                          <circle cx={cx} cy="215" r="11" fill="#1F2430" stroke="#4B5563" strokeWidth="2.5" />
                          <circle cx={cx} cy="215" r="4" fill="#9CA3AF" />
                        </g>
                      ))}
                      <line x1="20" y1="227" x2="520" y2="227" stroke="var(--border-strong)" strokeWidth="2" />
                    </svg>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="waterfall-stage"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="h-[260px] w-full pt-3"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.waterfall} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      angle={-10}
                      textAnchor="end"
                      height={42}
                    />
                    <YAxis
                      tickFormatter={(v) => fmtUsd(v, true)}
                      tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--bg-hover)", opacity: 0.6 }}
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(v: any) => [fmtUsd(Number(v)), "Spend"]}
                    />
                    <ReferenceLine
                      y={k.budget_usd}
                      stroke="#16A34A"
                      strokeDasharray="4 4"
                      label={{ value: `Budget ${fmtUsd(k.budget_usd, true)}`, position: "insideTopRight", fill: "#16A34A", fontSize: 10 }}
                    />
                    <Bar
                      dataKey="amount"
                      radius={[8, 8, 0, 0]}
                      cursor="pointer"
                      onClick={(entry: any) => {
                        if (entry?.drill_tab === "trace") onNavigateTab("suppliers");
                        else if (entry?.drill_tab) onNavigateTab(entry.drill_tab);
                      }}
                    >
                      {data.waterfall.map((entry: any) => (
                        <Cell key={entry.key} fill={waterfallColors[entry.kind] || "#64748B"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stage Footer Controls */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              {stageMode === "visual" ? (
                <>
                  <div className="inline-flex items-center rounded-full subtle-surface p-0.5">
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                      className="w-7 h-7 rounded-full hover:bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)]"
                      aria-label="Zoom out"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                      className="w-7 h-7 rounded-full hover:bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)]"
                      aria-label="Zoom in"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      setZoom(1.0);
                      resetTilt();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full subtle-surface hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset View
                  </motion.button>
                </>
              ) : (
                <span className="text-xs text-[var(--text-muted)]">
                  Click any <span className="font-semibold text-[var(--accent)]">orange</span> avoidable bar to drill into root causes.
                </span>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5">
              <span className="num text-[11px] text-[var(--text-muted)] mr-1">
                {(hubIdx % Math.max(1, hubs.length)) + 1}/{hubs.length}
              </span>
              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                onClick={prevHub}
                className="w-8 h-8 rounded-full subtle-surface hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)]"
                aria-label="Previous hub"
              >
                <ChevronLeft className="w-4 h-4" />
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                onClick={nextHub}
                className="w-8 h-8 rounded-full subtle-surface hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-primary)]"
                aria-label="Next hub"
              >
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Bottom 2-Column Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Performance Overview — Spring-Growing Hatched Vertical Pillars */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SMOOTH, delay: 0.16 }}
            className="bento p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl subtle-surface flex items-center justify-center text-[var(--text-primary)]">
                  <BarChart3 className="w-3.5 h-3.5" />
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">Performance Overview</span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">FY2026</span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 h-[168px] items-end">
              {pillars.map((p, idx) => (
                <motion.button
                  key={p.label}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onNavigateTab(p.tab)}
                  className="h-full rounded-[16px] hatched-track border border-[var(--border-hairline)] flex flex-col justify-end overflow-hidden"
                >
                  <motion.div
                    initial={{ height: "14%" }}
                    animate={{ height: `${Math.max(46, p.pct)}%` }}
                    transition={{ ...SPRING_BOUNCY, delay: 0.14 + idx * 0.08 }}
                    className="w-full rounded-[14px] p-2 flex flex-col justify-between"
                    style={{ backgroundColor: p.bg, color: p.text }}
                  >
                    <span className="text-[10px] font-semibold leading-tight text-left">{p.label}</span>
                    <span className="num text-base font-bold text-left">
                      <AnimatedNumber value={p.pct} format={(n) => `${Math.round(n)}%`} duration={0.8} />
                    </span>
                  </motion.div>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Interactive Global Route Map with Animated Moving Freight Dots */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SMOOTH, delay: 0.22 }}
            className="bento p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl subtle-surface flex items-center justify-center text-[var(--text-primary)]">
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">Global Route Map</span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />5 Hubs Live
              </span>
            </div>

            <div className="relative h-[168px] rounded-2xl subtle-surface overflow-hidden">
              <motion.div
                animate={{ scale: mapZoom }}
                transition={SPRING_SMOOTH}
                className="w-full h-full"
              >
                <svg viewBox="0 0 360 170" className="w-full h-full">
                  {[35, 70, 105, 140].map((y) => (
                    <line key={y} x1="0" y1={y} x2="360" y2={y} stroke="var(--border-hairline)" strokeDasharray="3 4" />
                  ))}
                  {[72, 144, 216, 288].map((x) => (
                    <line key={x} x1={x} y1="0" x2={x} y2="170" stroke="var(--border-hairline)" strokeDasharray="3 4" />
                  ))}

                  <path d="M22,52 Q58,34 94,64 Q86,102 58,118 Q36,96 22,52 Z" fill="var(--border-hairline)" />
                  <path d="M142,38 Q186,28 212,62 Q196,94 156,84 Q142,66 142,38 Z" fill="var(--border-hairline)" />
                  <path d="M224,54 Q282,42 326,96 Q312,138 264,132 Q232,108 224,54 Z" fill="var(--border-hairline)" />

                  <path id="arc1" d="M64,84 Q112,34 158,58" fill="none" stroke="#FF5A36" strokeWidth="1.8" strokeDasharray="5 4" className="animate-dash-flow" />
                  <path id="arc2" d="M158,58 Q171,54 184,66" fill="none" stroke="#94A3B8" strokeWidth="1.6" />
                  <path id="arc3" d="M184,66 Q226,64 256,108" fill="none" stroke="#FF5A36" strokeWidth="1.8" strokeDasharray="5 4" className="animate-dash-flow" />
                  <path id="arc4" d="M256,108 Q278,108 294,124" fill="none" stroke="#FF5A36" strokeWidth="1.8" strokeDasharray="5 4" className="animate-dash-flow" />

                  {/* Live animated dispatch pulses traveling along air routes */}
                  <circle r="3" fill="#FF5A36">
                    <animateMotion dur="3.4s" repeatCount="indefinite" path="M64,84 Q112,34 158,58" />
                  </circle>
                  <circle r="3" fill="#FF5A36">
                    <animateMotion dur="4.1s" repeatCount="indefinite" path="M184,66 Q226,64 256,108" />
                  </circle>

                  {hubs.map((h: any, idx: number) => {
                    const pos = HUB_COORDS[h.hub_id];
                    if (!pos) return null;
                    const isActive = activeHub?.hub_id === h.hub_id;
                    return (
                      <g
                        key={h.hub_id}
                        className="cursor-pointer"
                        onClick={() => {
                          setRailDir(idx >= hubIdx ? 1 : -1);
                          setHubIdx(idx);
                          onSelectHub(h.hub_id);
                        }}
                      >
                        {isActive && (
                          <motion.circle
                            cx={pos.x}
                            cy={pos.y}
                            r="14"
                            fill="rgba(255,90,54,0.22)"
                            animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.6, 0.15, 0.6] }}
                            transition={{ duration: 2.2, repeat: Infinity }}
                            style={{ transformOrigin: `${pos.x}px ${pos.y}px` }}
                          />
                        )}
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={isActive ? 6.5 : 4.5}
                          fill={isActive ? "#FF5A36" : "#111827"}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x={pos.x}
                          y={pos.y - 10}
                          textAnchor="middle"
                          fill="var(--text-primary)"
                          fontSize="9"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {pos.short}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </motion.div>

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 inline-flex items-center rounded-full glass-float px-1 py-0.5">
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={() => setMapZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
                  className="w-6 h-6 rounded-full hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)]"
                  aria-label="Zoom out map"
                >
                  <Minus className="w-3 h-3" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={() => setMapZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
                  className="w-6 h-6 rounded-full hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)]"
                  aria-label="Zoom in map"
                >
                  <Plus className="w-3 h-3" />
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ==================== RIGHT RAIL (3 cols): Cascading Flagged Invoices ==================== */}
      <div className="xl:col-span-3 space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">Flagged Invoices</h2>
          <button
            onClick={() => onNavigateTab("audit")}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            View All
          </button>
        </div>

        <div className="space-y-3">
          {flaggedInvoices.length === 0 ? (
            <div className="bento p-6 text-center text-xs text-[var(--text-muted)] space-y-2">
              <CheckCircle2 className="w-5 h-5 text-[var(--success)] mx-auto" />
              <div>All flagged invoices in this scope are cleared!</div>
            </div>
          ) : (
            flaggedInvoices.slice(0, 4).map((inv: any, idx: number) => {
              const ratio =
                inv.billed_total_usd > 0
                  ? Math.min(100, Math.max(14, Math.round((inv.variance_usd / inv.billed_total_usd) * 100)))
                  : 25;
              const pillColor =
                inv.audit_status === "DISPUTED"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : inv.audit_status === "ESCALATED"
                  ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-primary)]";

              return (
                <motion.button
                  key={inv.invoice_id}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...SPRING_SMOOTH, delay: 0.07 * idx }}
                  whileHover={{ y: -3, boxShadow: "0 12px 28px rgba(15,23,42,0.08)" }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onOpenInvoice(inv.invoice_id)}
                  className="w-full bento p-4 text-left hover:border-[var(--accent)] transition-colors group space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="num text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                        {inv.invoice_id}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {inv.carrier_name} · {inv.defect_type.replaceAll("_", " ")}
                      </div>
                    </div>
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${pillColor}`}>
                      {inv.audit_status}
                    </span>
                  </div>

                  {/* Animated Dual-Tone Freight Container Variance Bar */}
                  <div className="rounded-xl subtle-surface p-2">
                    <div className="h-5 rounded-md overflow-hidden flex border border-[var(--border-hairline)]">
                      <div
                        className="bg-[#CBD5E1] dark:bg-[#334155] flex items-center px-1.5 text-[9px] font-bold num text-[#1E293B] dark:text-[#E2E8F0] truncate"
                        style={{ width: `${100 - ratio}%` }}
                      >
                        {fmtUsd(inv.contract_total_usd)}
                      </div>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${ratio}%` }}
                        transition={{ ...SPRING_SMOOTH, delay: 0.2 + idx * 0.06 }}
                        className="bg-[#FF5A36] flex items-center justify-end px-1.5 text-[9px] font-bold num text-white shrink-0"
                      >
                        +{fmtUsd(inv.variance_usd)}
                      </motion.div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)] font-medium">
                      {inv.hub_id} · {inv.mode.replaceAll("_", " ")}
                    </span>
                    <span className="num font-bold text-[var(--danger)]">
                      +{fmtUsdExact(inv.variance_usd)}
                    </span>
                  </div>
                </motion.button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
