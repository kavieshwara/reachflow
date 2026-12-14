"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  GitBranch,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface CampaignSummary {
  id: string;
  name: string;
  description: string;
  status: string;
  rotationMode: string;
  stopOnReply: boolean;
  leadList: { id: string; name: string } | null;
  senders: Array<{
    sender: {
      id: string;
      name: string;
      avatarInitials: string;
      avatarColor: string;
      status: string;
    };
  }>;
  steps: Array<{ id: string; stepType: string; title: string; statsSent: number }>;
  _count: { enrollments: number; events: number; conversations: number };
  enrollmentBreakdown: Record<string, number>;
}

interface LeadListOption {
  id: string;
  name: string;
  _count: { items: number };
}

interface SenderOption {
  id: string;
  name: string;
  status: string;
  avatarInitials: string;
  avatarColor: string;
}

export default function CampaignsPage() {
  const { activeWorkspaceId, refreshUnreadCount } = useWorkspace();
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [lists, setLists] = useState<LeadListOption[]>([]);
  const [senders, setSenders] = useState<SenderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadListId, setLeadListId] = useState("");
  const [rotationMode, setRotationMode] = useState("ROUND_ROBIN");
  const [selectedSenderIds, setSelectedSenderIds] = useState<string[]>([]);
  const [activateNow, setActivateNow] = useState(true);
  const [saving, setSaving] = useState(false);

  const [tickLog, setTickLog] = useState<{
    campaignName: string;
    processed: number;
    succeeded: number;
    simulatedReplies: number;
    logs: Array<{ leadName: string; stepTitle: string; senderName: string; result: string }>;
  } | null>(null);
  const [tickingId, setTickingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const [cRes, lRes, sRes] = await Promise.all([
        fetch(`/api/campaigns?workspaceId=${activeWorkspaceId}`),
        fetch(`/api/lead-lists?workspaceId=${activeWorkspaceId}`),
        fetch(`/api/senders?workspaceId=${activeWorkspaceId}`),
      ]);
      if (cRes.ok) {
        const d = (await cRes.json()) as { campaigns: CampaignSummary[] };
        setCampaigns(d.campaigns);
      }
      if (lRes.ok) {
        const d = (await lRes.json()) as { lists: LeadListOption[] };
        setLists(d.lists);
        if (d.lists[0]) setLeadListId((prev) => prev || d.lists[0].id);
      }
      if (sRes.ok) {
        const d = (await sRes.json()) as { senders: SenderOption[] };
        setSenders(d.senders);
        setSelectedSenderIds((prev) =>
          prev.length > 0 ? prev : d.senders.slice(0, 2).map((s) => s.id),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !activeWorkspaceId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          name: name.trim(),
          description: description.trim(),
          leadListId: leadListId || null,
          rotationMode,
          senderIds: selectedSenderIds,
          activateNow,
        }),
      });
      if (res.ok) {
        setName("");
        setDescription("");
        setCreateOpen(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (c: CampaignSummary) => {
    const next = c.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await fetch(`/api/campaigns/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    await loadData();
  };

  const handleTick = async (c: CampaignSummary) => {
    setTickingId(c.id);
    try {
      const res = await fetch(`/api/campaigns/${c.id}/tick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchSize: 10 }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          summary: {
            processed: number;
            succeeded: number;
            simulatedReplies: number;
            logs: Array<{
              leadName: string;
              stepTitle: string;
              senderName: string;
              result: string;
            }>;
          };
        };
        setTickLog({ campaignName: c.name, ...d.summary });
        await Promise.all([loadData(), refreshUnreadCount()]);
      }
    } finally {
      setTickingId(null);
    }
  };

  const toggleSenderPick = (id: string) => {
    setSelectedSenderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Campaigns</h1>
          <p className="text-sm text-slate-500">
            Multi-sender rotated sequences with A/B variants, conditions, and live execution.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> Create Campaign
        </button>
      </div>

      {tickLog && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
              <Zap className="h-4 w-4 text-indigo-600" />
              Execution Batch: {tickLog.campaignName} ({tickLog.succeeded}/{tickLog.processed}{" "}
              succeeded, {tickLog.simulatedReplies} simulated replies)
            </div>
            <button
              type="button"
              onClick={() => setTickLog(null)}
              className="text-xs font-medium text-indigo-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
          {tickLog.logs.length === 0 ? (
            <p className="mt-2 text-xs text-indigo-800">
              No queued or in-progress leads left to advance in this campaign.
            </p>
          ) : (
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {tickLog.logs.map((entry, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-900">{entry.leadName}</span>{" "}
                  <span className="text-slate-400">via</span>{" "}
                  <span className="font-medium text-indigo-700">{entry.senderName}</span>
                  <div className="mt-0.5 text-slate-600">
                    {entry.stepTitle}: {entry.result}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Campaign Cards */}
      <div className="grid gap-4">
        {campaigns.map((c) => {
          const queued = c.enrollmentBreakdown.QUEUED ?? 0;
          const inProg = c.enrollmentBreakdown.IN_PROGRESS ?? 0;
          const replied = c.enrollmentBreakdown.REPLIED ?? 0;
          const completed = c.enrollmentBreakdown.COMPLETED ?? 0;

          return (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="text-lg font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {c.name}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        c.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700"
                          : c.status === "PAUSED"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {c.status}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <GitBranch className="h-3 w-3" /> {c.rotationMode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {c.description || "Multi-step LinkedIn outreach campaign"}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      List: <strong>{c.leadList?.name ?? "Manual enrollment"}</strong>
                    </span>
                    <span>
                      Steps: <strong>{c.steps.length}</strong>
                    </span>
                    <span>
                      Leads: <strong>{c._count.enrollments}</strong> (Queued: {queued}, Active:{" "}
                      {inProg}, Replied: {replied}, Done: {completed})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Pooled Senders */}
                  <div className="mr-2 flex -space-x-2">
                    {c.senders.map(({ sender }) => (
                      <div
                        key={sender.id}
                        title={`${sender.name} (${sender.status})`}
                        className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold text-white"
                        style={{ backgroundColor: sender.avatarColor }}
                      >
                        {sender.avatarInitials}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={tickingId === c.id}
                    onClick={() => handleTick(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${tickingId === c.id ? "animate-spin" : ""}`}
                    />
                    Run Next Batch
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStatus(c)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {c.status === "ACTIVE" ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Resume
                      </>
                    )}
                  </button>

                  <Link
                    href={`/campaigns/${c.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Sequence Builder <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete campaign"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {!loading && campaigns.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-600">
              No campaigns in this workspace yet.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Create Your First Campaign
            </button>
          </div>
        )}
      </div>

      {/* Create Campaign Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">New Outreach Campaign</h2>
            <p className="mt-1 text-xs text-slate-500">
              Select a lead list, pool multiple LinkedIn senders for rotation, and customize
              steps in the Sequence Builder.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Campaign Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Q1 Founders Demo Outreach"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Target audience & angle"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Lead List
                  </label>
                  <select
                    value={leadListId}
                    onChange={(e) => setLeadListId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">None (enroll later)</option>
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l._count.items})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Sender Rotation Mode
                  </label>
                  <select
                    value={rotationMode}
                    onChange={(e) => setRotationMode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ROUND_ROBIN">Round Robin</option>
                    <option value="LEAST_USED">Least Used</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Sender Pool ({selectedSenderIds.length} selected)
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {senders.map((s) => {
                    const checked = selectedSenderIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSenderPick(s.id)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                          checked
                            ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: s.avatarColor }}
                        >
                          {s.avatarInitials}
                        </span>
                        <span className="truncate font-medium">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={activateNow}
                  onChange={(e) => setActivateNow(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Launch as ACTIVE immediately
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Campaign"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
