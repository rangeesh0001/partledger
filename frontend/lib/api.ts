export interface ScopeParams {
  region: string;
  hub_id: string;
  window: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(txt || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fmtUsd(n: number | null | undefined, compact = false): string {
  const v = Number(n ?? 0);
  if (compact && Math.abs(v) >= 1_000_000) {
    return `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1_000_000).toFixed(2)}M`;
  }
  if (compact && Math.abs(v) >= 10_000) {
    return `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2,
  }).format(v);
}

export function fmtUsdExact(n: number | null | undefined): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n ?? 0));
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  return `${Number(n ?? 0).toFixed(digits)}%`;
}

export const api = {
  meta: () => request<any>("/api/meta"),
  overview: (s: ScopeParams) =>
    request<any>(`/api/overview?region=${s.region}&hub_id=${s.hub_id}&window=${s.window}`),
  stocking: (
    s: ScopeParams,
    opts: { holding_rate_mult: number; air_freight_mult: number; include_sla_penalty: boolean }
  ) =>
    request<any>(
      `/api/stocking?region=${s.region}&hub_id=${s.hub_id}&holding_rate_mult=${opts.holding_rate_mult}&air_freight_mult=${opts.air_freight_mult}&include_sla_penalty=${opts.include_sla_penalty}`
    ),
  stageStocking: (hub_id: string, sku: string, stage: boolean, note = "") =>
    request<any>("/api/stocking/stage", {
      method: "POST",
      body: JSON.stringify({ hub_id, sku, stage, note }),
    }),
  carriers: (s: ScopeParams) =>
    request<any>(`/api/audit/carriers?region=${s.region}&hub_id=${s.hub_id}&window=${s.window}`),
  invoices: (
    s: ScopeParams,
    filters: { defect_type: string; audit_status: string; carrier_id: string; search: string }
  ) =>
    request<any>(
      `/api/audit/invoices?region=${s.region}&hub_id=${s.hub_id}&window=${s.window}&defect_type=${filters.defect_type}&audit_status=${filters.audit_status}&carrier_id=${filters.carrier_id}&search=${encodeURIComponent(
        filters.search
      )}&limit=120`
    ),
  invoiceDetail: (invoiceId: string) => request<any>(`/api/audit/invoices/${encodeURIComponent(invoiceId)}`),
  invoiceAction: (invoiceId: string, action: string, note = "") =>
    request<any>(`/api/audit/invoices/${encodeURIComponent(invoiceId)}/action`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),
  sampleDirtyCsv: async () => {
    const res = await fetch(`${API_BASE}/api/audit/sample-dirty-csv`, { cache: "no-store" });
    return res.text();
  },
  ingestCsv: (csv_text: string, batch_label = "CSV_UPLOAD") =>
    request<any>("/api/audit/ingest-csv", {
      method: "POST",
      body: JSON.stringify({ csv_text, batch_label }),
    }),
  suppliers: (s: ScopeParams) =>
    request<any>(`/api/suppliers?region=${s.region}&hub_id=${s.hub_id}`),
  expedites: (s: ScopeParams, root_cause = "ALL", supplier_id = "ALL") =>
    request<any>(
      `/api/trace/expedites?region=${s.region}&hub_id=${s.hub_id}&root_cause=${root_cause}&supplier_id=${supplier_id}&limit=80`
    ),
  search: (q: string) => request<any>(`/api/search?q=${encodeURIComponent(q)}`),
  auditTrail: () => request<any>("/api/audit-trail?limit=60"),
  aiAsk: (question: string, s: ScopeParams) =>
    request<any>("/api/ai/ask", {
      method: "POST",
      body: JSON.stringify({ question, region: s.region, hub_id: s.hub_id, window: s.window }),
    }),
  automations: () => request<any>("/api/automations"),
  updateAutomation: (workflowId: string, payload: { is_active?: boolean; webhook_url?: string }) =>
    request<any>(`/api/automations/${encodeURIComponent(workflowId)}/config`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runAutomation: (workflowId: string) =>
    request<any>(`/api/automations/${encodeURIComponent(workflowId)}/run`, {
      method: "POST",
    }),
  n8nBlueprintUrl: (workflowId: string) =>
    `${API_BASE}/api/automations/${encodeURIComponent(workflowId)}/export-n8n`,
  sheetsInfo: () => request<any>("/api/sheets/info"),
  syncGoogleSheet: () => request<any>("/api/sheets/sync", { method: "POST" }),
  resetDemo: () => request<any>("/api/reset", { method: "POST" }),
  excelUrl: (s: ScopeParams) =>
    `${API_BASE}/api/export/excel?region=${s.region}&hub_id=${s.hub_id}&window=${s.window}`,
};
