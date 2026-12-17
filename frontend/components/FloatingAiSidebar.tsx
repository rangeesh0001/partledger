"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Layers,
  ShieldAlert,
  Factory,
  FileSpreadsheet,
  Workflow,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Send,
  Sun,
  Moon,
  X,
  ArrowUpRight,
} from "lucide-react";
import { api, ScopeParams } from "@/lib/api";
import { SPRING_SNAPPY, SPRING_SMOOTH } from "@/components/MotionPrimitives";

export type TabId = "overview" | "stocking" | "audit" | "suppliers" | "automations" | "ingest";

interface FloatingAiSidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  openAuditCount: number;
  darkMode: boolean;
  onToggleDark: () => void;
  scope: ScopeParams;
  aiOpen: boolean;
  onSetAiOpen: (v: boolean) => void;
  externalPrompt: string | null;
  onClearExternalPrompt: () => void;
  onOpenInvoice: (invoiceId: string) => void;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  streamed?: boolean;
  highlights?: { label: string; value: string }[];
  action?: { label: string; type: string; id: string; tab: string };
}

const GROUPS: {
  label: string;
  items: { id: TabId; label: string; icon: React.ComponentType<any> }[];
}[] = [
  {
    label: "MAIN",
    items: [
      { id: "overview", label: "Smart Hub", icon: LayoutDashboard },
      { id: "stocking", label: "Stocking Optimizer", icon: Layers },
    ],
  },
  {
    label: "OPERATIONS",
    items: [
      { id: "audit", label: "LSP & Freight Audit", icon: ShieldAlert },
      { id: "suppliers", label: "Supplier Root Cause", icon: Factory },
    ],
  },
  {
    label: "WORKSPACE",
    items: [
      { id: "automations", label: "n8n Automations", icon: Workflow },
      { id: "ingest", label: "Upload & Excel Pack", icon: FileSpreadsheet },
    ],
  },
];

const QUICK_PROMPTS = [
  "Why are we over budget?",
  "Which supplier causes most delays?",
  "Top freight billing leakage?",
  "Best stocking cost savings?",
];

function TypewriterText({ text, instant }: { text: string; instant?: boolean }) {
  const [shown, setShown] = useState(instant ? text : "");

  useEffect(() => {
    if (instant) {
      setShown(text);
      return;
    }
    setShown("");
    let i = 0;
    const step = Math.max(2, Math.ceil(text.length / 42));
    const id = setInterval(() => {
      i += step;
      if (i >= text.length) {
        setShown(text);
        clearInterval(id);
      } else {
        setShown(text.slice(0, i));
      }
    }, 18);
    return () => clearInterval(id);
  }, [text, instant]);

  return <span>{shown}</span>;
}

export default function FloatingAiSidebar({
  activeTab,
  onSelectTab,
  openAuditCount,
  darkMode,
  onToggleDark,
  scope,
  aiOpen,
  onSetAiOpen,
  externalPrompt,
  onClearExternalPrompt,
  onOpenInvoice,
}: FloatingAiSidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const [hoverOrb, setHoverOrb] = useState(false);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      streamed: true,
      text: "Hi Rangeesh — I query the live FY2026 SQLite ledger directly (0% hallucination). Ask about budget variance, flagged invoices, carrier OTIF, or supplier delays.",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  const sendQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    const uMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: trimmed, streamed: true };
    setMessages((prev) => [...prev, uMsg]);
    setInput("");
    setThinking(true);
    try {
      const [res] = await Promise.all([
        api.aiAsk(trimmed, scope),
        new Promise((r) => setTimeout(r, 340)),
      ]);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          highlights: res.highlights,
          action: res.action,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", text: "Could not reach PartLedger API right now." },
      ]);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (externalPrompt) {
      onSetAiOpen(true);
      sendQuestion(externalPrompt);
      onClearExternalPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  return (
    <>
      {/* Video 1: Floating Spring-Morphing Pill Sidebar */}
      <motion.aside
        layout
        initial={false}
        animate={{ width: expanded ? 236 : 68 }}
        transition={SPRING_SMOOTH}
        className="fixed left-4 top-4 bottom-4 z-40 glass-float rounded-[30px] flex flex-col justify-between py-3.5 px-2.5 overflow-visible"
      >
        <div className="w-full space-y-3">
          {/* Brand Row + Floating Edge Expand/Collapse Pill (Video 1) */}
          <div className={`relative flex items-center ${expanded ? "justify-between px-1" : "justify-center"}`}>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => onSelectTab("overview")}
              className="flex items-center gap-2.5"
              title="PartLedger Smart Hub"
            >
              <div className="w-9 h-9 rounded-2xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] flex items-center justify-center font-bold text-xs tracking-tight shrink-0 shadow-sm">
                PL
              </div>
              <AnimatePresence>
                {expanded && (
                  <motion.div
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.16 }}
                    className="text-left leading-tight overflow-hidden whitespace-nowrap"
                  >
                    <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">PartLedger</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Smart Spares Hub</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Edge Toggle Chevron Pill (Exact Video 1 detail!) */}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              className="absolute -right-5 top-1.5 w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-md flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
            >
              {expanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </motion.button>
          </div>

          {/* Glowing Breathing AI Orb Button (Video 1 00:01-00:03) */}
          <div
            className="relative w-full"
            onMouseEnter={() => setHoverOrb(true)}
            onMouseLeave={() => setHoverOrb(false)}
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onSetAiOpen(!aiOpen)}
              className={`w-full flex items-center gap-2.5 rounded-2xl transition-colors ${
                expanded ? "px-2.5 py-2 subtle-surface hover:border-[var(--accent)]" : "justify-center py-1"
              } ${aiOpen ? "ring-2 ring-[var(--accent)]/40" : ""}`}
            >
              <span className="relative flex items-center justify-center shrink-0">
                <motion.span
                  animate={{ scale: [1, 1.24, 1], opacity: [0.45, 0.08, 0.45] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute inset-0 rounded-full bg-[#ff5a36]"
                />
                <span className="relative w-9 h-9 rounded-full ai-orb flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4" />
                </span>
              </span>
              <AnimatePresence>
                {expanded && (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.15 }}
                    className="flex-1 flex items-center justify-between min-w-0 whitespace-nowrap"
                  >
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">Ask PartLedger</span>
                    <kbd className="num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                      ⌘J
                    </kbd>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Spring-popping Hover Tooltip when collapsed (Video 1 00:01) */}
            <AnimatePresence>
              {!expanded && hoverOrb && !aiOpen && (
                <motion.div
                  initial={{ opacity: 0, x: -6, scale: 0.92 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -6, scale: 0.92 }}
                  transition={SPRING_SNAPPY}
                  className="pointer-events-none absolute left-16 top-1.5 whitespace-nowrap px-3.5 py-1.5 rounded-full glass-float text-xs font-semibold text-[var(--text-primary)]"
                >
                  Ask PartLedger <span className="num text-[10px] text-[var(--text-muted)] ml-1">⌘J</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Grouped Navigation with Sliding `layoutId` Active Pill */}
          <nav className="w-full space-y-3 pt-1">
            {GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="px-2.5 pt-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {group.label}
                    </motion.div>
                  )}
                </AnimatePresence>

                {group.items.map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <motion.button
                      key={id}
                      whileHover={{ x: expanded ? 2 : 0, scale: expanded ? 1 : 1.06 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onSelectTab(id)}
                      title={!expanded ? label : undefined}
                      className={`relative w-full flex items-center rounded-2xl transition-colors ${
                        expanded ? "justify-between px-3 py-2.5" : "justify-center w-11 h-11 mx-auto"
                      } ${active ? "text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeNavPill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-2xl bg-[var(--accent)] shadow-[0_8px_20px_var(--accent-glow)]"
                        />
                      )}
                      {!active && (
                        <span className="absolute inset-0 rounded-2xl hover:bg-[var(--bg-hover)] transition-colors" />
                      )}

                      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <AnimatePresence>
                          {expanded && (
                            <motion.span
                              initial={{ opacity: 0, x: -4 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -4 }}
                              transition={{ duration: 0.14 }}
                              className="text-xs font-semibold truncate whitespace-nowrap"
                            >
                              {label}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>

                      {id === "audit" && openAuditCount > 0 && (
                        expanded ? (
                          <span
                            className={`relative z-10 num text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                              active ? "bg-white/25 text-white" : "bg-[var(--danger)] text-white"
                            }`}
                          >
                            {openAuditCount}
                          </span>
                        ) : (
                          <span className="absolute -top-0.5 -right-0.5 z-20 num text-[9px] font-bold min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-white flex items-center justify-center ring-2 ring-[var(--bg-surface)]">
                            {openAuditCount > 99 ? "99+" : openAuditCount}
                          </span>
                        )
                      )}
                    </motion.button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Theme Toggle & User Identity */}
        <div className="w-full space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onToggleDark}
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className={`w-full flex items-center rounded-2xl transition-colors subtle-surface hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] ${
              expanded ? "gap-2.5 px-3 py-2 text-xs font-medium" : "justify-center w-10 h-10 mx-auto"
            }`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {expanded && <span className="whitespace-nowrap">{darkMode ? "Light Canvas" : "Dark Canvas"}</span>}
          </motion.button>

          <div
            className={`flex items-center gap-2.5 ${expanded ? "px-1.5 pt-1" : "justify-center pt-1"}`}
            title="Rangeesh S.R · MBA Lean Operations"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#ff5a36] to-[#f97316] text-white text-[11px] font-bold flex items-center justify-center shrink-0 shadow-sm">
              RS
            </div>
            {expanded && (
              <div className="min-w-0 leading-tight whitespace-nowrap overflow-hidden">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">Rangeesh S.R</div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">Global Spares Ops</div>
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Video 1: Spring Slide-Out Companion AI Assistant Panel */}
      <AnimatePresence>
        {aiOpen && (
          <motion.div
            initial={{ opacity: 0, x: -24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1, left: expanded ? 264 : 96 }}
            exit={{ opacity: 0, x: -20, scale: 0.96 }}
            transition={SPRING_SMOOTH}
            className="fixed top-4 bottom-4 z-40 w-[352px] max-w-[calc(100vw-6rem)] glass-float rounded-[30px] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full ai-orb flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">PartLedger AI</div>
                  <div className="text-[10px] text-[var(--success)] font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-pulse" />
                    {thinking ? "Typing…" : "Grounded SQL · Ready"}
                  </div>
                </div>
              </div>
              <motion.button
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => onSetAiOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)]"
                aria-label="Close AI panel"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={SPRING_SNAPPY}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-[var(--accent)] text-white rounded-br-md shadow-sm"
                        : "subtle-surface text-[var(--text-primary)] rounded-bl-md"
                    }`}
                  >
                    <p className="m-0">
                      <TypewriterText text={m.text} instant={m.streamed || m.role === "user"} />
                    </p>

                    {m.highlights && m.highlights.length > 0 && (
                      <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                        {m.highlights.map((h) => (
                          <div
                            key={h.label}
                            className="rounded-xl p-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                          >
                            <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] truncate">
                              {h.label}
                            </div>
                            <div className="num text-[11px] font-bold text-[var(--text-primary)] mt-0.5 truncate">
                              {h.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {m.action && (
                      <motion.button
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          if (m.action?.type === "INVOICE") {
                            onSelectTab("audit");
                            onOpenInvoice(m.action.id);
                          } else if (m.action) {
                            onSelectTab(m.action.tab as TabId);
                          }
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-[11px]"
                      >
                        {m.action.label} <ArrowUpRight className="w-3 h-3" />
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              ))}

              {/* Animated 3-dot Typing Bubble (Video 1 00:04) */}
              {thinking && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl subtle-surface"
                >
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                      transition={{ duration: 0.7, repeat: Infinity, delay: dot * 0.14 }}
                      className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"
                    />
                  ))}
                </motion.div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Prompt Chips */}
            <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <motion.button
                  key={qp}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => sendQuestion(qp)}
                  className="text-[10px] font-medium px-2.5 py-1 rounded-full subtle-surface hover:border-[var(--accent)] hover:text-[var(--accent)] text-[var(--text-secondary)] transition-colors"
                >
                  {qp}
                </motion.button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="p-3 border-t border-[var(--border-hairline)] flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask PartLedger anything..."
                className="flex-1 px-3.5 py-2 rounded-full text-xs subtle-surface text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                type="submit"
                disabled={thinking || !input.trim()}
                className="w-8 h-8 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                aria-label="Send query"
              >
                <Send className="w-3.5 h-3.5" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
