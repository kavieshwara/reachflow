"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Eye,
  GitBranch,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  UserPlus,
  Webhook,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";
import { renderTemplate } from "@/lib/sentiment";

interface StepItem {
  id?: string;
  stepType: string;
  title: string;
  delayHours: number;
  conditionType: string | null;
  bodyTemplate: string | null;
  variantBTemplate: string | null;
  abSplitPercent: number;
  webhookUrl: string | null;
  statsSent?: number;
  statsVariantASent?: number;
  statsVariantBSent?: number;
  statsVariantAReplies?: number;
  statsVariantBReplies?: number;
}

interface CampaignDetail {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: string;
  rotationMode: string;
  stopOnReply: boolean;
  excludeAlreadyContacted: boolean;
  leadList: { id: string; name: string } | null;
  senders: Array<{
    senderId: string;
    assignedCount: number;
    sender: {
      id: string;
      name: string;
      avatarInitials: string;
      avatarColor: string;
      status: string;
    };
  }>;
  steps: StepItem[];
  enrollments: Array<{
    id: string;
    status: string;
    currentStepIndex: number;
    chosenVariant: string | null;
    lastActionAt: string | null;
    errorMessage: string | null;
    lead: {
      id: string;
      fullName: string;
      firstName: string;
      lastName: string;
      company: string;
      title: string;
      connectionStatus: string;
      customFields: string;
    };
    assignedSender: {
      id: string;
      name: string;
      avatarInitials: string;
      avatarColor: string;
    } | null;
  }>;
}

interface SenderOption {
  id: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  status: string;
}

interface LeadListOption {
  id: string;
  name: string;
  _count: { items: number };
}

const STEP_TYPES = [
  { type: "PROFILE_VIEW", label: "Profile View", icon: Eye },
  { type: "CONNECTION_REQUEST", label: "Connection Request", icon: UserPlus },
  { type: "MESSAGE", label: "Message", icon: MessageSquare },
  { type: "INMAIL", label: "InMail", icon: Mail },
  { type: "DELAY", label: "Delay", icon: Clock },
  { type: "CONDITION", label: "Condition", icon: GitBranch },
  { type: "WEBHOOK", label: "Webhook", icon: Webhook },
];

export default function CampaignBuilderPage() {
  const params = useParams<{ id: string }>();
  const { activeWorkspaceId, refreshUnreadCount } = useWorkspace();
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [senderIds, setSenderIds] = useState<string[]>([]);
  const [rotationMode, setRotationMode] = useState("ROUND_ROBIN");
  const [stopOnReply, setStopOnReply] = useState(true);
  const [allSenders, setAllSenders] = useState<SenderOption[]>([]);
  const [allLists, setAllLists] = useState<LeadListOption[]>([]);
  const [enrollListId, setEnrollListId] = useState("");
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [ticking, setTicking] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    const res = await fetch(`/api/campaigns/${params.id}`);
    if (res.ok) {
      const d = (await res.json()) as { campaign: CampaignDetail };
      setCampaign(d.campaign);
      setSteps(d.campaign.steps);
      setSenderIds(d.campaign.senders.map((s) => s.senderId));
      setRotationMode(d.campaign.rotationMode);
      setStopOnReply(d.campaign.stopOnReply);
    }
  }, [params.id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const wsId = campaign?.workspaceId || activeWorkspaceId;
    if (!wsId) return;
    Promise.all([
      fetch(`/api/senders?workspaceId=${wsId}`).then((r) => r.json()),
      fetch(`/api/lead-lists?workspaceId=${wsId}`).then((r) => r.json()),
    ]).then(([sData, lData]) => {
      setAllSenders((sData as { senders: SenderOption[] }).senders ?? []);
      const lists = (lData as { lists: LeadListOption[] }).lists ?? [];
      setAllLists(lists);
      if (lists[0]) setEnrollListId((prev) => prev || lists[0].id);
    });
  }, [campaign?.workspaceId, activeWorkspaceId]);

  const handleSaveSequence = async () => {
    if (!campaign) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rotationMode,
          stopOnReply,
          senderIds,
          steps,
        }),
      });
      if (res.ok) {
        await loadDetail();
        setBatchMessage("Sequence and sender rotation saved.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEnrollList = async () => {
    if (!campaign || !enrollListId) return;
    await fetch(`/api/campaigns/${campaign.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollListId }),
    });
    await loadDetail();
    setBatchMessage("Enrolled leads from selected list.");
  };

  const handleRunBatch = async () => {
    if (!campaign) return;
    setTicking(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/tick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchSize: 10 }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          summary: { processed: number; succeeded: number; simulatedReplies: number };
        };
        setBatchMessage(
          `Batch executed: ${d.summary.succeeded}/${d.summary.processed} actions succeeded, ${d.summary.simulatedReplies} replies captured in Unibox.`,
        );
        await Promise.all([loadDetail(), refreshUnreadCount()]);
      }
    } finally {
      setTicking(false);
    }
  };

  const addStep = (stepType: string) => {
    const label = STEP_TYPES.find((t) => t.type === stepType)?.label ?? stepType;
    const newStep: StepItem = {
      stepType,
      title: label,
      delayHours: stepType === "DELAY" ? 48 : 24,
      conditionType: stepType === "CONDITION" ? "IF_CONNECTED" : null,
      bodyTemplate: ["CONNECTION_REQUEST", "MESSAGE", "INMAIL"].includes(stepType)
        ? "Hi {{firstName}}, wanted to follow up regarding {{company}}!"
        : null,
      variantBTemplate: null,
      abSplitPercent: 50,
      webhookUrl: stepType === "WEBHOOK" ? "https://httpbin.org/post" : null,
    };
    const next = [...steps, newStep];
    setSteps(next);
    setSelectedStepIdx(next.length - 1);
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSteps(copy);
    setSelectedStepIdx(target);
  };

  const removeStep = (idx: number) => {
    const copy = steps.filter((_, i) => i !== idx);
    setSteps(copy);
    setSelectedStepIdx(Math.max(0, Math.min(selectedStepIdx, copy.length - 1)));
  };

  const updateSelectedStep = (patch: Partial<StepItem>) => {
    setSteps((prev) =>
      prev.map((s, idx) => (idx === selectedStepIdx ? { ...s, ...patch } : s)),
    );
  };

  const activeStep = steps[selectedStepIdx];
  const sampleLead = campaign?.enrollments[0]?.lead ?? {
    firstName: "Sophia",
    lastName: "Chen",
    fullName: "Sophia Chen",
    company: "VergeAI",
    title: "CEO",
    customFields: JSON.stringify({ icebreaker: "Saw VergeAI's Series A!" }),
  };

  if (!campaign) {
    return (
      <div className="p-8 text-sm text-slate-500">Loading campaign sequence builder...</div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Campaigns
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{campaign.name}</h1>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              {campaign.status}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={ticking}
            onClick={handleRunBatch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ticking ? "animate-spin" : ""}`} />
            Run Next Batch
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSequence}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Sequence"}
          </button>
        </div>
      </div>

      {batchMessage && (
        <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900">
          <span>{batchMessage}</span>
          <button
            type="button"
            onClick={() => setBatchMessage(null)}
            className="text-indigo-700 hover:underline"
          >
            Close
          </button>
        </div>
      )}

      {/* Sequence Builder + Step Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Visual Flow */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Sequence Flow</h2>
            <p className="text-xs text-slate-500">
              Click a step to edit templates, A/B variants, or delays.
            </p>

            <div className="mt-4 space-y-2.5">
              {steps.map((s, idx) => {
                const Meta = STEP_TYPES.find((t) => t.type === s.stepType);
                const Icon = Meta?.icon ?? Sparkles;
                const isSelected = idx === selectedStepIdx;
                return (
                  <div key={idx} className="relative">
                    {idx > 0 && (
                      <div className="mx-auto h-3 w-0.5 bg-slate-200" aria-hidden="true" />
                    )}
                    <div
                      onClick={() => setSelectedStepIdx(idx)}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-slate-400">
                              STEP {idx + 1}
                            </span>
                            {s.variantBTemplate && (
                              <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                A/B
                              </span>
                            )}
                          </div>
                          <div className="truncate text-sm font-semibold text-slate-900">
                            {s.title}
                          </div>
                          {typeof s.statsSent === "number" && (
                            <div className="text-[11px] text-slate-500">
                              Executed: {s.statsSent}
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveStep(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Step Palette */}
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="mb-2 text-[11px] font-semibold text-slate-500 uppercase">
                Add Sequence Step
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STEP_TYPES.map((st) => {
                  const Icon = st.icon;
                  return (
                    <button
                      key={st.type}
                      type="button"
                      onClick={() => addStep(st.type)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                    >
                      <Plus className="h-3 w-3 text-indigo-500" />
                      <Icon className="h-3 w-3" />
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sender Pool & Rotation Settings */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Multi-Sender Pool & Rotation
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {allSenders.map((s) => {
                const active = senderIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setSenderIds((prev) =>
                        prev.includes(s.id)
                          ? prev.filter((x) => x !== s.id)
                          : [...prev, s.id],
                      )
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs ${
                      active
                        ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                        : "border-slate-200 text-slate-600"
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

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <select
                value={rotationMode}
                onChange={(e) => setRotationMode(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700"
              >
                <option value="ROUND_ROBIN">Round Robin Rotation</option>
                <option value="LEAST_USED">Least Used Sender First</option>
              </select>

              <label className="flex items-center gap-1.5 text-slate-700">
                <input
                  type="checkbox"
                  checked={stopOnReply}
                  onChange={(e) => setStopOnReply(e.target.checked)}
                />
                Stop sequence on reply
              </label>
            </div>
          </div>
        </div>

        {/* Right: Step Editor + A/B Testing + Live Preview */}
        <div className="space-y-4 lg:col-span-7">
          {activeStep ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-indigo-600 uppercase">
                    Editing Step {selectedStepIdx + 1} · {activeStep.stepType}
                  </span>
                  <h2 className="text-base font-bold text-slate-900">{activeStep.title}</h2>
                </div>
                {typeof activeStep.statsSent === "number" && activeStep.variantBTemplate && (
                  <div className="flex gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 px-2.5 py-1">
                      <strong>Var A:</strong> {activeStep.statsVariantASent ?? 0} sent /{" "}
                      {activeStep.statsVariantAReplies ?? 0} replies
                    </div>
                    <div className="rounded-lg bg-violet-50 px-2.5 py-1 text-violet-900">
                      <strong>Var B:</strong> {activeStep.statsVariantBSent ?? 0} sent /{" "}
                      {activeStep.statsVariantBReplies ?? 0} replies
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Step Title
                  </label>
                  <input
                    type="text"
                    value={activeStep.title}
                    onChange={(e) => updateSelectedStep({ title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {activeStep.stepType === "DELAY" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Wait Duration (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={activeStep.delayHours}
                      onChange={(e) =>
                        updateSelectedStep({ delayHours: Number(e.target.value) || 24 })
                      }
                      className="mt-1 w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}

                {activeStep.stepType === "CONDITION" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Branch Condition
                    </label>
                    <select
                      value={activeStep.conditionType ?? "IF_CONNECTED"}
                      onChange={(e) =>
                        updateSelectedStep({ conditionType: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="IF_CONNECTED">Continue only if Connection Accepted</option>
                      <option value="IF_REPLIED">Continue only if Lead Replied</option>
                    </select>
                  </div>
                )}

                {activeStep.stepType === "WEBHOOK" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Target Webhook URL
                    </label>
                    <input
                      type="url"
                      value={activeStep.webhookUrl ?? ""}
                      onChange={(e) => updateSelectedStep({ webhookUrl: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}

                {["CONNECTION_REQUEST", "MESSAGE", "INMAIL"].includes(
                  activeStep.stepType,
                ) && (
                  <>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-700">
                          Variant A Message Template
                        </label>
                        <span className="text-[11px] text-slate-400">
                          Variables: {"{{firstName}}"}, {"{{company}}"}, {"{{title}}"},{" "}
                          {"{{icebreaker}}"}
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        value={activeStep.bodyTemplate ?? ""}
                        onChange={(e) =>
                          updateSelectedStep({ bodyTemplate: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-700">
                          Variant B Template (Optional A/B Split Test)
                        </label>
                        <span className="text-[11px] text-violet-600">
                          Split: {activeStep.abSplitPercent}% A /{" "}
                          {100 - activeStep.abSplitPercent}% B
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        value={activeStep.variantBTemplate ?? ""}
                        onChange={(e) =>
                          updateSelectedStep({
                            variantBTemplate: e.target.value || null,
                          })
                        }
                        placeholder="Leave empty to disable A/B testing on this step..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      {activeStep.variantBTemplate && (
                        <input
                          type="range"
                          min={10}
                          max={90}
                          step={10}
                          value={activeStep.abSplitPercent}
                          onChange={(e) =>
                            updateSelectedStep({
                              abSplitPercent: Number(e.target.value),
                            })
                          }
                          className="mt-2 w-full accent-indigo-600"
                        />
                      )}
                    </div>

                    {/* Live Preview */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        Live Preview ({sampleLead.fullName} @ {sampleLead.company})
                      </div>
                      <p className="mt-1 text-sm whitespace-pre-wrap text-slate-800">
                        {renderTemplate(activeStep.bodyTemplate, sampleLead)}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              Add a step from the left panel to configure your sequence.
            </div>
          )}

          {/* Enroll Leads & Enrollment Status Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Enrolled Leads ({campaign.enrollments.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks assigned rotated sender, current step, and A/B variant
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={enrollListId}
                  onChange={(e) => setEnrollListId(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  {allLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l._count.items})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleEnrollList}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Enroll List
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Lead</th>
                    <th className="px-3 py-2.5">Assigned Sender</th>
                    <th className="px-3 py-2.5">Step / Variant</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campaign.enrollments.map((en) => (
                    <tr key={en.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {en.lead.fullName}
                        </div>
                        <div className="text-slate-500">
                          {en.lead.title} @ {en.lead.company}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {en.assignedSender ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: en.assignedSender.avatarColor }}
                            >
                              {en.assignedSender.avatarInitials}
                            </span>
                            {en.assignedSender.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">Pending rotation</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        Step {Math.min(en.currentStepIndex + 1, Math.max(1, steps.length))}{" "}
                        {en.chosenVariant && (
                          <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                            Var {en.chosenVariant}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            en.status === "REPLIED"
                              ? "bg-emerald-50 text-emerald-700"
                              : en.status === "COMPLETED"
                                ? "bg-sky-50 text-sky-700"
                                : en.status === "QUEUED"
                                  ? "bg-slate-100 text-slate-700"
                                  : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {en.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
