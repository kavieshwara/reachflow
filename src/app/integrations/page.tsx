"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Copy,
  Key,
  Plug,
  Plus,
  Send,
  Trash2,
  Webhook,
  XCircle,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface IntegrationRow {
  id: string;
  provider: string;
  name: string;
  isEnabled: boolean;
  configJson: string;
  lastSyncedAt: string | null;
}

interface WebhookRow {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string;
  isActive: boolean;
  deliveries: Array<{
    id: string;
    eventType: string;
    statusCode: number | null;
    success: boolean;
    deliveredAt: string;
  }>;
}

export default function IntegrationsPage() {
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookRow[]>([]);
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState("{}");
  const [copied, setCopied] = useState<string | null>(null);

  const [newWhName, setNewWhName] = useState("");
  const [newWhUrl, setNewWhUrl] = useState("");
  const [newWhEvents, setNewWhEvents] = useState<string[]>([
    "lead.replied",
    "lead.interested",
    "connection.accepted",
  ]);

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const [iRes, wRes] = await Promise.all([
      fetch(`/api/integrations?workspaceId=${activeWorkspaceId}`),
      fetch(`/api/webhooks?workspaceId=${activeWorkspaceId}`),
    ]);
    if (iRes.ok) {
      const d = (await iRes.json()) as { integrations: IntegrationRow[] };
      setIntegrations(d.integrations);
    }
    if (wRes.ok) {
      const d = (await wRes.json()) as { webhooks: WebhookRow[] };
      setWebhooks(d.webhooks);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleIntegration = async (item: IntegrationRow) => {
    await fetch("/api/integrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        provider: item.provider,
        isEnabled: !item.isEnabled,
      }),
    });
    await loadData();
  };

  const saveIntegrationConfig = async (provider: string) => {
    await fetch("/api/integrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        provider,
        configJson: configDraft,
        isEnabled: true,
      }),
    });
    setEditingProvider(null);
    await loadData();
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !newWhName.trim() || !newWhUrl.trim()) return;
    await fetch("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        name: newWhName.trim(),
        url: newWhUrl.trim(),
        events: newWhEvents,
      }),
    });
    setNewWhName("");
    setNewWhUrl("");
    await loadData();
  };

  const testWebhook = async (id: string) => {
    await fetch(`/api/webhooks/${id}/test`, { method: "POST" });
    await loadData();
  };

  const deleteWebhook = async (id: string) => {
    await fetch(`/api/webhooks?id=${id}`, { method: "DELETE" });
    await loadData();
  };

  const copyText = (label: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const apiKey = activeWorkspace?.apiKey ?? "rf_live_...";
  const curlSnippet = `curl -X POST http://localhost:3000/api/v1/leads/ingest \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"leads":[{"firstName":"Alex","lastName":"Rivera","company":"CloudScale","title":"VP Sales","email":"alex@cloudscale.io"}]}'`;

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Integrations, Webhooks & API
        </h1>
        <p className="text-sm text-slate-500">
          Connect CRMs, Slack, Clay, cold email tools, outbound webhooks, and AI agents via
          MCP.
        </p>
      </div>

      {/* Native Integrations */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Plug className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">CRM & Ecosystem Connectors</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                  <span className="text-[11px] font-medium text-slate-400">
                    {item.provider}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleIntegration(item)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    item.isEnabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.isEnabled ? "Connected" : "Disabled"}
                </button>
              </div>

              {editingProvider === item.provider ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={3}
                    value={configDraft}
                    onChange={(e) => setConfigDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProvider(null)}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveIntegrationConfig(item.provider)}
                      className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {item.lastSyncedAt
                      ? `Synced ${new Date(item.lastSyncedAt).toLocaleDateString()}`
                      : "Not configured"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProvider(item.provider);
                      setConfigDraft(item.configJson);
                    }}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Configure
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Outbound Webhooks */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Outbound Webhooks</h2>
        </div>

        <form onSubmit={handleCreateWebhook} className="grid gap-3 md:grid-cols-12">
          <input
            type="text"
            required
            placeholder="Webhook Name (e.g., n8n Lead Sync)"
            value={newWhName}
            onChange={(e) => setNewWhName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-3"
          />
          <input
            type="url"
            required
            placeholder="https://your-endpoint.example/webhook"
            value={newWhUrl}
            onChange={(e) => setNewWhUrl(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-5"
          />
          <div className="flex flex-wrap items-center gap-2 text-[11px] md:col-span-2">
            {["lead.replied", "lead.interested", "connection.accepted"].map((ev) => (
              <label key={ev} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={newWhEvents.includes(ev)}
                  onChange={(e) =>
                    setNewWhEvents((prev) =>
                      e.target.checked ? [...prev, ev] : prev.filter((x) => x !== ev),
                    )
                  }
                />
                {ev}
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" /> Add Webhook
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {webhooks.map((wh) => (
            <div key={wh.id} className="py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">{wh.name}</div>
                  <div className="font-mono text-xs text-slate-500">{wh.url}</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Secret: <code className="text-slate-600">{wh.secret}</code> · Events:{" "}
                    {wh.events}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => testWebhook(wh.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Send className="h-3 w-3" /> Send Test
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteWebhook(wh.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {wh.deliveries.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {wh.deliveries.map((del) => (
                    <span
                      key={del.id}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] ${
                        del.success
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {del.success ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {del.eventType} ({del.statusCode ?? "ERR"})
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* REST API & MCP Endpoint */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Inbound Lead Ingestion API (Clay / Zapier / n8n)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => copyText("curl", curlSnippet)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              <Copy className="h-3.5 w-3.5" /> {copied === "curl" ? "Copied!" : "Copy"}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-[11px] text-slate-200">
            {curlSnippet}
          </pre>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Built-in MCP Server Endpoint (Streamable HTTP)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Connect AI assistants directly to this workspace&apos;s campaigns and interested
            Unibox replies via JSON-RPC at <code className="font-semibold">/api/mcp</code>.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-[11px] text-slate-200">{`{
  "mcpServers": {
    "reachflow": {
      "url": "http://localhost:3000/api/mcp"
    }
  }
}`}</pre>
        </div>
      </section>
    </div>
  );
}
