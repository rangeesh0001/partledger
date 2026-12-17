"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Workflow,
  Play,
  Download,
  CheckCircle2,
  Zap,
  Globe,
  GitBranch,
  Send,
  Clock,
  ChevronDown,
  ChevronUp,
  Save,
  TrendingUp,
} from "lucide-react";
import { api, fmtUsd, fmtUsdExact } from "@/lib/api";
import { AnimatedNumber, SPRING_SNAPPY, SPRING_SMOOTH } from "@/components/MotionPrimitives";

interface AutomationsViewProps {
  data: any;
  onRefresh: () => void;
}

export default function AutomationsView({ data, onRefresh }: AutomationsViewProps) {
  const [runningId, setRunningId] = useState<string | null>(null);
  const [activeNodeIdx, setActiveNodeIdx] = useState<number>(-1);
  const [lastRunByWf, setLastRunByWf] = useState<Record<string, any>>({});
  const [webhookDrafts, setWebhookDrafts] = useState<Record<string, string>>({});
  const [expandedRunId, setExpandedRunId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  if (!data) return null;
  const s = data.summary;

  const handleToggle = async (wf: any) => {
    await api.updateAutomation(wf.workflow_id, { is_active: !wf.is_active });
    onRefresh();
  };

  const handleSaveWebhook = async (wf: any) => {
    setSavingId(wf.workflow_id);
    try {
      const url = webhookDrafts[wf.workflow_id] ?? wf.webhook_url ?? "";
      await api.updateAutomation(wf.workflow_id, { webhook_url: url });
      onRefresh();
    } finally {
      setSavingId(null);
    }
  };

  const handleRun = async (wf: any) => {
    setRunningId(wf.workflow_id);
    setActiveNodeIdx(0);
    const runPromise = api.runAutomation(wf.workflow_id);

    // Choreograph live glowing execution pulse across each n8n node
    for (let i = 0; i < wf.nodes.length; i++) {
      setActiveNodeIdx(i);
      await new Promise((r) => setTimeout(r, 260));
    }

    try {
      const res = await runPromise;
      setLastRunByWf((prev) => ({ ...prev, [wf.workflow_id]: res }));
      onRefresh();
    } finally {
      setRunningId(null);
      setActiveNodeIdx(-1);
    }
  };

  const nodeIcon = (kind: string) => {
    if (kind === "trigger") return <Zap className="w-3.5 h-3.5" />;
    if (kind === "api") return <Globe className="w-3.5 h-3.5" />;
    if (kind === "gate") return <GitBranch className="w-3.5 h-3.5" />;
    return <Send className="w-3.5 h-3.5" />;
  };

  const nodeAccent = (kind: string) => {
    if (kind === "trigger") return "bg-[var(--accent-soft)] text-[var(--accent)]";
    if (kind === "api") return "bg-[#EFF6FF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA]";
    if (kind === "gate") return "bg-[var(--warning-soft)] text-[var(--warning)]";
    return "bg-[var(--success-soft)] text-[var(--success)]";
  };

  return (
    <div className="space-y-5">
      {/* Commercial Value & ROI Header Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bento p-4 border-l-4 border-l-[var(--accent)]">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Addressable Annual ROI</span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" />
          </div>
          <div className="num text-2xl font-bold text-[var(--text-primary)] mt-1.5">
            <AnimatedNumber value={s.addressable_annual_roi_usd} format={(n) => fmtUsd(n)} />
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Stocking optimization + Freight audit recovery
          </div>
        </div>

        <div className="bento p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Captured Value (Live)
          </div>
          <div className="num text-2xl font-bold text-[var(--success)] mt-1.5">
            <AnimatedNumber value={s.captured_roi_usd} format={(n) => fmtUsd(n)} />
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Staged S&amp;OP + Disputed carrier bills
          </div>
        </div>

        <div className="bento p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Armed n8n Playbooks
          </div>
          <div className="num text-2xl font-bold text-[var(--text-primary)] mt-1.5">
            {s.active_workflows}
            <span className="text-sm font-normal text-[var(--text-muted)]"> / {s.total_workflows} Live</span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Closed-loop webhook &amp; cron orchestration
          </div>
        </div>

        <div className="bento p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Automated Runs Executed
          </div>
          <div className="num text-2xl font-bold text-[var(--accent)] mt-1.5">
            {s.total_runs}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Value processed: <span className="num font-semibold">{fmtUsd(s.total_value_protected_usd, true)}</span>
          </div>
        </div>
      </div>

      {/* 4 Interactive Visual n8n Node-Graph Playbooks */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {data.workflows.map((wf: any) => {
          const isRunning = runningId === wf.workflow_id;
          const lastRes = lastRunByWf[wf.workflow_id];
          const urlVal = webhookDrafts[wf.workflow_id] ?? wf.webhook_url ?? "";

          return (
            <motion.div
              key={wf.workflow_id}
              layout
              className="bento p-5 flex flex-col justify-between space-y-4"
            >
              {/* Playbook Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="num text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      {wf.workflow_id}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">{wf.category}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full subtle-surface text-[var(--text-secondary)]">
                      {wf.schedule_or_event}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{wf.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{wf.description}</p>
                </div>

                {/* Active Toggle Pill */}
                <button
                  onClick={() => handleToggle(wf)}
                  className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    wf.is_active
                      ? "bg-[var(--success-soft)] text-[var(--success)] border border-[var(--success)]/30"
                      : "subtle-surface text-[var(--text-muted)]"
                  }`}
                >
                  {wf.is_active ? "● Armed" : "Paused"}
                </button>
              </div>

              {/* Visual n8n Node Pipeline Canvas */}
              <div className="rounded-2xl subtle-surface p-3.5 overflow-x-auto">
                <div className="flex items-center justify-between gap-1.5 min-w-[440px]">
                  {wf.nodes.map((node: any, idx: number) => {
                    const nodeLit = isRunning && activeNodeIdx === idx;
                    const nodeDone = isRunning && activeNodeIdx > idx;
                    return (
                      <React.Fragment key={node.id}>
                        <motion.div
                          animate={
                            nodeLit
                              ? { scale: 1.05, borderColor: "#FF5A36" }
                              : { scale: 1, borderColor: "var(--border-hairline)" }
                          }
                          transition={SPRING_SNAPPY}
                          className={`flex-1 rounded-xl p-2.5 bg-[var(--bg-surface)] border transition-shadow ${
                            nodeLit ? "shadow-[0_0_0_3px_var(--accent-glow)]" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${nodeAccent(node.kind)}`}>
                              {nodeIcon(node.kind)}
                            </span>
                            {nodeDone || (!isRunning && lastRes) ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />
                            ) : nodeLit ? (
                              <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-ping" />
                            ) : null}
                          </div>
                          <div className="text-[11px] font-bold text-[var(--text-primary)] leading-tight">
                            {node.label}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                            {node.sub}
                          </div>
                        </motion.div>

                        {idx < wf.nodes.length - 1 && (
                          <div className="w-4 h-0.5 rounded-full bg-[var(--border-strong)] relative overflow-hidden shrink-0">
                            {(nodeLit || nodeDone) && (
                              <motion.div
                                initial={{ x: "-100%" }}
                                animate={{ x: "0%" }}
                                transition={{ duration: 0.25 }}
                                className="absolute inset-0 bg-[var(--accent)]"
                              />
                            )}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Optional Live n8n Webhook URL Binding */}
              <div className="flex items-center gap-2">
                <input
                  value={urlVal}
                  onChange={(e) =>
                    setWebhookDrafts((prev) => ({ ...prev, [wf.workflow_id]: e.target.value }))
                  }
                  placeholder="Optional live n8n webhook URL (e.g. http://localhost:5678/webhook/...)"
                  className="flex-1 px-3 py-1.5 rounded-full text-[11px] num subtle-surface text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  disabled={savingId === wf.workflow_id}
                  onClick={() => handleSaveWebhook(wf)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full subtle-surface hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-secondary)]"
                >
                  <Save className="w-3 h-3" /> Save
                </button>
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-[var(--text-muted)] num">
                  {wf.run_count} run(s) · {fmtUsd(wf.total_value_protected_usd, true)} processed
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={api.n8nBlueprintUrl(wf.workflow_id)}
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full subtle-surface hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <Download className="w-3.5 h-3.5" /> Export n8n JSON
                  </a>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={isRunning}
                    onClick={() => handleRun(wf)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shadow-[0_6px_16px_var(--accent-glow)] disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {isRunning ? "Executing…" : "Test Run"}
                  </motion.button>
                </div>
              </div>

              {/* Live Step-by-Step Execution Output */}
              <AnimatePresence>
                {lastRes && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={SPRING_SMOOTH}
                    className="rounded-2xl border border-[var(--success)]/30 bg-[var(--success-soft)] p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between font-semibold text-[var(--success)]">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        {lastRes.execution_mode.replaceAll("_", " ")} · {lastRes.duration_ms}ms
                      </span>
                      <span className="num">{fmtUsdExact(lastRes.value_impact_usd)}</span>
                    </div>
                    <p className="text-[var(--text-primary)]">{lastRes.summary}</p>
                    <div className="space-y-1 pt-1">
                      {lastRes.steps.map((st: any, i: number) => (
                        <div key={i} className="text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5">
                          <span className="num font-bold text-[var(--success)]">{i + 1}.</span>
                          <span>
                            <strong className="text-[var(--text-primary)]">{st.node}:</strong> {st.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Live Execution History Ledger */}
      <div className="bento overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Workflow className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              n8n Automation Execution Log ({data.runs.length} recent runs)
            </h3>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Disputing an invoice in Freight Audit automatically logs a live WF-02 run here
          </span>
        </div>

        {data.runs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            Click <strong>Test Run</strong> on any playbook above — or dispute an invoice in <strong>LSP &amp; Freight Audit</strong> — to see live node traces and webhook payloads.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {data.runs.map((r: any) => {
              const open = expandedRunId === r.run_id;
              return (
                <div key={r.run_id} className="px-5 py-3 hover:bg-[var(--bg-hover)] transition-colors">
                  <button
                    onClick={() => setExpandedRunId(open ? null : r.run_id)}
                    className="w-full flex flex-wrap items-center justify-between gap-3 text-left text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="num text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                        {r.workflow_id}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">{r.workflow_name}</span>
                      <span className="text-[11px] text-[var(--text-muted)] truncate hidden md:inline">
                        · {r.summary}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                        {r.execution_mode === "LIVE_N8N_WEBHOOK" ? "LIVE N8N" : "LOCAL RUNNER"}
                      </span>
                      <span className="num font-bold text-[var(--text-primary)]">
                        {fmtUsd(r.value_impact_usd)}
                      </span>
                      <span className="num text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {r.duration_ms}ms
                      </span>
                      {open ? <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" /> : <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />}
                    </div>
                  </button>

                  <AnimatePresence>
                    {open && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl subtle-surface p-3 space-y-1.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              Node Execution Trace
                            </div>
                            {r.steps.map((st: any, idx: number) => (
                              <div key={idx} className="text-[11px] text-[var(--text-secondary)]">
                                <span className="num font-bold text-[var(--success)]">✓ {idx + 1}. </span>
                                <strong className="text-[var(--text-primary)]">{st.node}:</strong> {st.detail}
                              </div>
                            ))}
                          </div>
                          <div className="rounded-xl subtle-surface p-3">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                              Dispatched Webhook JSON Payload
                            </div>
                            <pre className="num text-[10px] text-[var(--text-secondary)] overflow-x-auto max-h-36">
                              {JSON.stringify(r.payload, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
