"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Clock,
  Globe,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface SenderRow {
  id: string;
  name: string;
  headline: string;
  email: string | null;
  linkedinUrl: string;
  avatarInitials: string;
  avatarColor: string;
  status: string;
  adapterType: string;
  adapterConfig: string;
  proxyLabel: string | null;
  timezone: string;
  workHoursStart: number;
  workHoursEnd: number;
  dailyConnectionLimit: number;
  dailyMessageLimit: number;
  dailyInmailLimit: number;
  dailyViewLimit: number;
  todayConnections: number;
  todayMessages: number;
  todayInmails: number;
  todayViews: number;
  _count: { campaigns: number; conversations: number };
}

export default function SendersPage() {
  const { activeWorkspaceId } = useWorkspace();
  const [senders, setSenders] = useState<SenderRow[]>([]);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; detail: string }>
  >({});
  const [addOpen, setAddOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    headline: "",
    linkedinUrl: "",
    proxyLabel: "US-East Residential #12",
    timezone: "America/New_York",
    adapterType: "SANDBOX",
    adapterConfig: JSON.stringify({ acceptRate: 0.65, replyRate: 0.35 }),
    dailyConnectionLimit: 25,
    dailyMessageLimit: 50,
  });

  const loadSenders = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const res = await fetch(`/api/senders?workspaceId=${activeWorkspaceId}`);
    if (res.ok) {
      const d = (await res.json()) as { senders: SenderRow[] };
      setSenders(d.senders);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadSenders();
  }, [loadSenders]);

  const handleAddSender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !form.name.trim()) return;
    const res = await fetch("/api/senders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        ...form,
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      setForm({
        ...form,
        name: "",
        headline: "",
        linkedinUrl: "",
      });
      await loadSenders();
    }
  };

  const patchSender = async (id: string, body: Record<string, unknown>) => {
    await fetch(`/api/senders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    await loadSenders();
  };

  const testAdapter = async (id: string) => {
    const res = await fetch(`/api/senders/${id}/test`, { method: "POST" });
    if (res.ok) {
      const d = (await res.json()) as { ok: boolean; detail: string };
      setTestResults((prev) => ({ ...prev, [id]: d }));
    }
  };

  const deleteSender = async (id: string) => {
    await fetch(`/api/senders/${id}`, { method: "DELETE" });
    await loadSenders();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            LinkedIn Senders Pool
          </h1>
          <p className="text-sm text-slate-500">
            Configure sender accounts, safety limits, active windows, proxies, and pluggable
            execution adapters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> Connect Sender
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {senders.map((s) => {
          const test = testResults[s.id];
          return (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: s.avatarColor }}
                  >
                    {s.avatarInitials}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{s.name}</h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          s.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : s.status === "WARMING_UP"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {s.headline || "LinkedIn Outreach Sender"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      patchSender(s.id, {
                        status: s.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
                      })
                    }
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title={s.status === "ACTIVE" ? "Pause sender" : "Activate sender"}
                  >
                    {s.status === "ACTIVE" ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchSender(s.id, { resetDailyQuota: true })}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title="Reset today's quota counters"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSender(s.id)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove sender"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Safety & Proxy Metadata */}
              <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                  Adapter: <strong>{s.adapterType}</strong>
                </span>
                {s.proxyLabel && (
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1">
                    <Globe className="h-3.5 w-3.5 text-teal-500" />
                    {s.proxyLabel}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  {s.workHoursStart}:00–{s.workHoursEnd}:00 ({s.timezone})
                </span>
              </div>

              {/* Daily Quota Bars */}
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Connections / day</span>
                    <span>
                      {s.todayConnections} / {s.dailyConnectionLimit}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-indigo-500"
                      style={{
                        width: `${Math.min(100, (s.todayConnections / Math.max(1, s.dailyConnectionLimit)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Messages / day</span>
                    <span>
                      {s.todayMessages} / {s.dailyMessageLimit}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-teal-500"
                      style={{
                        width: `${Math.min(100, (s.todayMessages / Math.max(1, s.dailyMessageLimit)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Adapter Selection & Health Check */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center gap-2">
                  <select
                    value={s.adapterType}
                    onChange={(e) => patchSender(s.id, { adapterType: e.target.value })}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium"
                  >
                    <option value="SANDBOX">Sandbox Simulator</option>
                    <option value="WEBHOOK">Webhook Bridge</option>
                    <option value="OFFICIAL_API">Official API</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => testAdapter(s.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Activity className="h-3 w-3" /> Test Adapter
                  </button>
                </div>
                <span className="text-slate-400">
                  {s._count.campaigns} campaign(s) · {s._count.conversations} thread(s)
                </span>
              </div>

              {test && (
                <div
                  className={`mt-2 rounded-lg px-3 py-1.5 text-xs ${
                    test.ok
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  {test.detail}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Sender Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleAddSender}
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Connect Sender Account</h2>
            <p className="mt-1 text-xs text-slate-500">
              Add a LinkedIn sender profile to your rotation pool with daily safety limits.
            </p>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Sender Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Chloe Bennett"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Execution Adapter
                  </label>
                  <select
                    value={form.adapterType}
                    onChange={(e) => setForm({ ...form, adapterType: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="SANDBOX">Sandbox Simulator</option>
                    <option value="WEBHOOK">Webhook Bridge</option>
                    <option value="OFFICIAL_API">Official API</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Headline</label>
                <input
                  type="text"
                  value={form.headline}
                  onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  placeholder="Account Executive @ Company"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Proxy Label
                  </label>
                  <input
                    type="text"
                    value={form.proxyLabel}
                    onChange={(e) => setForm({ ...form, proxyLabel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Timezone
                  </label>
                  <input
                    type="text"
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Daily Connection Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.dailyConnectionLimit}
                    onChange={(e) =>
                      setForm({ ...form, dailyConnectionLimit: Number(e.target.value) || 25 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Daily Message Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.dailyMessageLimit}
                    onChange={(e) =>
                      setForm({ ...form, dailyMessageLimit: Number(e.target.value) || 50 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Adapter Config (JSON)
                </label>
                <textarea
                  rows={2}
                  value={form.adapterConfig}
                  onChange={(e) => setForm({ ...form, adapterConfig: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Connect Sender
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
