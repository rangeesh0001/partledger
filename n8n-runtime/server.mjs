/**
 * PartLedger Live n8n Workflow Execution Runtime (Port 5678)
 *
 * Loads standard n8n workflow JSON files from ../n8n/*.json and executes
 * Webhook -> HTTP Request -> JS Code Node -> HTTP Commit -> Respond to Webhook
 * live in Node.js with real execution IDs and a visual Execution Monitor at http://localhost:5678.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const N8N_DIR = path.resolve(__dirname, "..", "n8n");
const PORT = Number(process.env.N8N_PORT || 5678);
const HOST = process.env.N8N_HOST || "127.0.0.1";

let execCounter = 100;
const executions = [];

function loadWorkflows() {
  const files = fs.readdirSync(N8N_DIR).filter((f) => f.endsWith(".json")).sort();
  const wfs = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(N8N_DIR, file), "utf-8");
    const wf = JSON.parse(raw);
    const webhookNode = (wf.nodes || []).find((n) => n.type === "n8n-nodes-base.webhook");
    wfs.push({
      file,
      id: wf.id || file,
      name: wf.name,
      active: wf.active !== false,
      webhookPath: webhookNode?.parameters?.path || null,
      nodes: wf.nodes || [],
      connections: wf.connections || {},
    });
  }
  return wfs;
}

function evalExpr(expr, nodeOutputs, currentJson, execId) {
  if (typeof expr !== "string") return expr;
  const trimmed = expr.trim();
  if (!trimmed.startsWith("=")) return expr;
  const raw = trimmed.slice(1);

  const $ = (name) => ({
    first: () => ({ json: nodeOutputs.get(name) ?? {} }),
  });
  const ctx = {
    $json: currentJson ?? {},
    $input: { first: () => ({ json: currentJson ?? {} }) },
    $execution: { id: execId },
    $,
  };

  // Pure expression like ={{ ... }}
  const pureMatch = raw.match(/^\{\{([\s\S]+)\}\}$/);
  if (pureMatch) {
    return vm.runInNewContext(`(${pureMatch[1].trim()})`, ctx);
  }

  // Template string with inline {{ ... }} segments
  return raw.replace(/\{\{([\s\S]+?)\}\}/g, (_, code) => {
    const val = vm.runInNewContext(`(${code.trim()})`, ctx);
    return val === undefined || val === null ? "" : String(val);
  });
}

async function runWorkflow(wf, webhookBody) {
  const execId = ++execCounter;
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  const nodeMap = new Map(wf.nodes.map((n) => [n.name, n]));
  const nodeOutputs = new Map();
  const trace = [];

  const startNode = wf.nodes.find((n) => n.type === "n8n-nodes-base.webhook") || wf.nodes[0];
  let currentNode = startNode;
  let currentJson = { body: webhookBody, ...webhookBody };
  let finalResponse = currentJson;

  try {
    while (currentNode) {
      const nt0 = Date.now();
      if (currentNode.type === "n8n-nodes-base.webhook") {
        nodeOutputs.set(currentNode.name, currentJson);
        trace.push({ node: currentNode.name, type: "webhook", ms: Date.now() - nt0, status: "SUCCESS" });
      } else if (currentNode.type === "n8n-nodes-base.httpRequest") {
        const method = currentNode.parameters?.method || "GET";
        const url = evalExpr(currentNode.parameters?.url, nodeOutputs, currentJson, execId);
        const init = { method, headers: { "Content-Type": "application/json" } };
        if (currentNode.parameters?.sendBody) {
          const bodyVal = evalExpr(currentNode.parameters?.jsonBody, nodeOutputs, currentJson, execId);
          init.body = typeof bodyVal === "string" ? bodyVal : JSON.stringify(bodyVal);
        }
        const resp = await fetch(url, init);
        const text = await resp.text();
        let parsed;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { raw: text };
        }
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} from ${url}: ${text.slice(0, 200)}`);
        }
        currentJson = parsed;
        nodeOutputs.set(currentNode.name, currentJson);
        trace.push({ node: currentNode.name, type: "httpRequest", url, ms: Date.now() - nt0, status: "SUCCESS" });
      } else if (currentNode.type === "n8n-nodes-base.code") {
        const jsCode = currentNode.parameters?.jsCode || "return [{ json: $json }];";
        const $ = (name) => ({
          first: () => ({ json: nodeOutputs.get(name) ?? {} }),
        });
        const sandbox = {
          $json: currentJson,
          $input: { first: () => ({ json: currentJson }) },
          $execution: { id: execId },
          $,
          console,
          Math,
          Date,
          JSON,
          Number,
          String,
          Boolean,
          Array,
          Object,
          Set,
          Map,
          parseFloat,
          parseInt,
          Error,
        };
        const fn = vm.runInNewContext(`(function() {\n${jsCode}\n})`, sandbox);
        const out = fn();
        currentJson = Array.isArray(out) && out[0]?.json ? out[0].json : out;
        nodeOutputs.set(currentNode.name, currentJson);
        trace.push({ node: currentNode.name, type: "code", ms: Date.now() - nt0, status: "SUCCESS" });
      } else if (currentNode.type === "n8n-nodes-base.respondToWebhook") {
        finalResponse = evalExpr(currentNode.parameters?.responseBody, nodeOutputs, currentJson, execId);
        nodeOutputs.set(currentNode.name, finalResponse);
        trace.push({ node: currentNode.name, type: "respondToWebhook", ms: Date.now() - nt0, status: "SUCCESS" });
      }

      const nextEdges = wf.connections[currentNode.name]?.main?.[0];
      if (!nextEdges || nextEdges.length === 0) break;
      currentNode = nodeMap.get(nextEdges[0].node);
    }

    const rec = {
      id: execId,
      workflowId: wf.id,
      workflowName: wf.name,
      webhookPath: wf.webhookPath,
      status: "SUCCESS",
      startedAt,
      durationMs: Date.now() - t0,
      trace,
      outputPreview: JSON.stringify(finalResponse).slice(0, 420),
    };
    executions.unshift(rec);
    if (executions.length > 40) executions.pop();
    return { status: 200, data: finalResponse, execution: rec };
  } catch (err) {
    const rec = {
      id: execId,
      workflowId: wf.id,
      workflowName: wf.name,
      webhookPath: wf.webhookPath,
      status: "ERROR",
      startedAt,
      durationMs: Date.now() - t0,
      trace,
      error: String(err?.message || err),
    };
    executions.unshift(rec);
    return { status: 500, data: { error: rec.error, n8n_execution_id: String(execId) }, execution: rec };
  }
}

function renderDashboardHtml(workflows) {
  const wfCards = workflows
    .map(
      (wf) => `
      <div class="card">
        <div class="row">
          <div>
            <span class="badge">${wf.id}</span>
            <span class="live">● ACTIVE</span>
          </div>
          <code class="path">POST /webhook/${wf.webhookPath}</code>
        </div>
        <h3>${wf.name}</h3>
        <div class="nodes">
          ${wf.nodes
            .map(
              (n) =>
                `<div class="node"><div class="nt">${n.type.replace("n8n-nodes-base.", "")}</div><div class="nl">${n.name}</div></div>`
            )
            .join('<span class="arrow">→</span>')}
        </div>
      </div>`
    )
    .join("");

  const execRows =
    executions.length === 0
      ? `<tr><td colspan="5" style="text-align:center;color:#6b7280;padding:24px;">No executions yet — trigger any CSV audit, Dispute, Supplier Sweep, or AI query inside <a href="http://localhost:3000" target="_blank">PartLedger (:3000)</a> to watch executions stream live!</td></tr>`
      : executions
          .map(
            (e) => `
          <tr>
            <td class="mono">#${e.id}</td>
            <td><strong>${e.workflowName}</strong><div class="sub">${e.startedAt}</div></td>
            <td><span class="${e.status === "SUCCESS" ? "ok" : "err"}">${e.status}</span></td>
            <td class="mono">${e.durationMs}ms</td>
            <td class="mono sub">${e.trace.map((t) => `${t.node} (${t.ms}ms)`).join(" → ")}</td>
          </tr>`
          )
          .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta http-equiv="refresh" content="4" />
  <title>n8n Local Workflow Engine — PartLedger (:5678)</title>
  <style>
    body{font-family:Inter,Segoe UI,system-ui,sans-serif;background:#f4f5f7;color:#111827;margin:0;padding:28px;}
    .wrap{max-width:1180px;margin:0 auto;}
    header{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;}
    h1{font-size:20px;margin:0;display:flex;align-items:center;gap:10px;}
    .dot{width:10px;height:10px;border-radius:50%;background:#16a34a;display:inline-block;}
    .btn{background:#ff5a36;color:#fff;text-decoration:none;padding:9px 16px;border-radius:999px;font-size:12px;font-weight:700;}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:22px;}
    .card{background:#fff;border:1px solid rgba(15,23,42,.08);border-radius:20px;padding:18px;box-shadow:0 2px 14px rgba(15,23,42,.04);}
    .row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;}
    .badge{background:#fff1ed;color:#ff5a36;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;}
    .live{color:#16a34a;font-size:11px;font-weight:700;margin-left:6px;}
    .path{font-size:11px;color:#475569;background:#f1f5f9;padding:3px 8px;border-radius:8px;}
    h3{font-size:14px;margin:10px 0 12px;}
    .nodes{display:flex;align-items:center;gap:6px;overflow-x:auto;padding-bottom:4px;}
    .node{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;min-width:110px;}
    .nt{font-size:9px;text-transform:uppercase;color:#ff5a36;font-weight:700;}
    .nl{font-size:11px;font-weight:600;margin-top:2px;}
    .arrow{color:#94a3b8;font-weight:700;}
    table{width:100%;border-collapse:collapse;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 2px 14px rgba(15,23,42,.04);}
    th,td{padding:11px 14px;text-align:left;border-bottom:1px solid #f1f5f9;font-size:12px;}
    th{background:#f8fafc;color:#64748b;font-weight:600;}
    .mono{font-family:Consolas,ui-monospace,monospace;}
    .sub{font-size:11px;color:#64748b;}
    .ok{background:#ecfdf3;color:#16a34a;padding:3px 8px;border-radius:999px;font-weight:700;font-size:10px;}
    .err{background:#fef2f2;color:#dc2626;padding:3px 8px;border-radius:999px;font-weight:700;font-size:10px;}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1><span class="dot"></span> n8n Live Workflow Engine — PartLedger (:5678)</h1>
        <div class="sub">Executing standard n8n JSON blueprints from <code>partledger/n8n/*.json</code> · Auto-refreshes every 4s</div>
      </div>
      <a class="btn" href="http://localhost:3000" target="_blank">Open PartLedger App (:3000) ↗</a>
    </header>
    <div class="grid">${wfCards}</div>
    <h2 style="font-size:15px;margin:0 0 10px;">Live Executions (${executions.length})</h2>
    <table>
      <thead><tr><th>Exec ID</th><th>Workflow</th><th>Status</th><th>Duration</th><th>Node Execution Trace</th></tr></thead>
      <tbody>${execRows}</tbody>
    </table>
  </div>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const urlObj = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const workflows = loadWorkflows();

  if (urlObj.pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", engine: "n8n-workflow-runtime", active_workflows: workflows.length }));
    return;
  }

  if (urlObj.pathname === "/api/executions") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ workflows: workflows.map((w) => ({ id: w.id, name: w.name, webhookPath: w.webhookPath })), executions }));
    return;
  }

  if (urlObj.pathname === "/" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderDashboardHtml(workflows));
    return;
  }

  if (urlObj.pathname.startsWith("/webhook/") && req.method === "POST") {
    const hookPath = urlObj.pathname.replace(/^\/webhook\//, "");
    const wf = workflows.find((w) => w.webhookPath === hookPath);
    if (!wf) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: `Webhook /webhook/${hookPath} not found` }));
      return;
    }

    const chunks = [];
    for await (const c of req) chunks.push(c);
    const rawBody = Buffer.concat(chunks).toString("utf-8").trim();
    let body = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      body = { raw: rawBody };
    }

    const result = await runWorkflow(wf, body);
    res.writeHead(result.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result.data));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, HOST, () => {
  const wfs = loadWorkflows();
  console.log(`PartLedger Live n8n Workflow Runtime listening on http://${HOST}:${PORT}`);
  for (const w of wfs) {
    console.log(`  [ACTIVE] ${w.name} -> POST http://${HOST}:${PORT}/webhook/${w.webhookPath}`);
  }
});
