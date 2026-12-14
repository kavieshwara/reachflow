"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  Search,
  Send,
  Sparkles,
  Tag,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface ConversationRow {
  id: string;
  isCampaignThread: boolean;
  sentimentTag: string;
  customTags: string;
  status: string;
  unreadCount: number;
  needsReply: boolean;
  internalNote: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  sender: {
    id: string;
    name: string;
    avatarInitials: string;
    avatarColor: string;
  };
  lead: {
    id: string;
    fullName: string;
    firstName: string;
    company: string;
    title: string;
    email: string | null;
    location: string;
    linkedinUrl: string;
    connectionStatus: string;
  };
  campaign: { id: string; name: string } | null;
}

interface ConversationDetail extends ConversationRow {
  messages: Array<{
    id: string;
    direction: string;
    channel: string;
    body: string;
    senderName: string;
    deliveredByAdapter: string | null;
    sentAt: string;
  }>;
}

const SENTIMENT_BADGE: Record<string, { label: string; cls: string }> = {
  INTERESTED: { label: "Interested", cls: "bg-emerald-100 text-emerald-800" },
  FOLLOW_UP: { label: "Follow Up", cls: "bg-amber-100 text-amber-800" },
  NOT_INTERESTED: { label: "Not Interested", cls: "bg-rose-100 text-rose-800" },
  OOO: { label: "Out of Office", cls: "bg-slate-200 text-slate-700" },
  GENERIC: { label: "Generic", cls: "bg-sky-100 text-sky-800" },
  UNSET: { label: "Untagged", cls: "bg-slate-100 text-slate-500" },
};

export default function UniboxPage() {
  const { activeWorkspaceId, refreshUnreadCount } = useWorkspace();
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [detail, setDetail] = useState<ConversationDetail | null>(null);

  const [senders, setSenders] = useState<Array<{ id: string; name: string }>>([]);
  const [campaigns, setCampaigns] = useState<Array<{ id: string; name: string }>>([]);

  // Filters
  const [senderFilter, setSenderFilter] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [onlyCampaignThreads, setOnlyCampaignThreads] = useState(false);
  const [needsReplyOnly, setNeedsReplyOnly] = useState(false);
  const [search, setSearch] = useState("");

  // Bulk select
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  // Composer & Note
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [internalNote, setInternalNote] = useState("");
  const [simReplyOpen, setSimReplyOpen] = useState(false);
  const [simReplyText, setSimReplyText] = useState(
    "Hey! Sounds really interesting—can you share pricing and book a demo next Tuesday?",
  );

  const loadList = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const qs = new URLSearchParams({
      workspaceId: activeWorkspaceId,
      ...(senderFilter ? { senderId: senderFilter } : {}),
      ...(campaignFilter ? { campaignId: campaignFilter } : {}),
      ...(sentimentFilter ? { sentimentTag: sentimentFilter } : {}),
      ...(onlyCampaignThreads ? { onlyCampaignThreads: "true" } : {}),
      ...(needsReplyOnly ? { needsReply: "true" } : {}),
      ...(search ? { search } : {}),
    });
    const res = await fetch(`/api/unibox?${qs.toString()}`);
    if (res.ok) {
      const d = (await res.json()) as { conversations: ConversationRow[] };
      setConversations(d.conversations);
      setSelectedId((prev) => {
        if (prev && d.conversations.some((c) => c.id === prev)) return prev;
        return d.conversations[0]?.id ?? "";
      });
    }
  }, [
    activeWorkspaceId,
    senderFilter,
    campaignFilter,
    sentimentFilter,
    onlyCampaignThreads,
    needsReplyOnly,
    search,
  ]);

  const loadDetail = useCallback(
    async (convId: string) => {
      if (!convId) {
        setDetail(null);
        return;
      }
      const res = await fetch(`/api/unibox/${convId}`);
      if (res.ok) {
        const d = (await res.json()) as { conversation: ConversationDetail };
        setDetail(d.conversation);
        setInternalNote(d.conversation.internalNote || "");
        void refreshUnreadCount();
      }
    },
    [refreshUnreadCount],
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    Promise.all([
      fetch(`/api/senders?workspaceId=${activeWorkspaceId}`).then((r) => r.json()),
      fetch(`/api/campaigns?workspaceId=${activeWorkspaceId}`).then((r) => r.json()),
    ]).then(([sData, cData]) => {
      setSenders((sData as { senders: Array<{ id: string; name: string }> }).senders ?? []);
      setCampaigns(
        (cData as { campaigns: Array<{ id: string; name: string }> }).campaigns ?? [],
      );
    });
  }, [activeWorkspaceId]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/unibox/${detail.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyText.trim() }),
      });
      if (res.ok) {
        setReplyText("");
        await Promise.all([loadDetail(detail.id), loadList()]);
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleSimulateInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const res = await fetch(`/api/unibox/${detail.id}/simulate-reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: simReplyText }),
    });
    if (res.ok) {
      setSimReplyOpen(false);
      await Promise.all([loadDetail(detail.id), loadList(), refreshUnreadCount()]);
    }
  };

  const updateMeta = async (patch: {
    sentimentTag?: string;
    status?: string;
    internalNote?: string;
  }) => {
    if (!detail) return;
    const res = await fetch(`/api/unibox/${detail.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await Promise.all([loadDetail(detail.id), loadList()]);
    }
  };

  const runBulk = async (action: "TAG" | "STATUS" | "EXPORT_CRM", value?: string) => {
    if (checkedIds.length === 0) return;
    const res = await fetch("/api/unibox/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        conversationIds: checkedIds,
        ...(action === "TAG" ? { sentimentTag: value } : {}),
        ...(action === "STATUS" ? { status: value } : {}),
      }),
    });
    if (res.ok) {
      setBulkFeedback(
        action === "EXPORT_CRM"
          ? `Exported ${checkedIds.length} conversation(s) to configured CRM webhooks.`
          : `Updated ${checkedIds.length} conversation(s).`,
      );
      setCheckedIds([]);
      await loadList();
    }
  };

  return (
    <div className="flex h-screen flex-col">
      {/* Top Filter Bar */}
      <div className="border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Unibox — Unified Inbox</h1>
            <p className="text-xs text-slate-500">
              Reply across all connected LinkedIn senders without switching accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lead or message..."
                className="rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={senderFilter}
              onChange={(e) => setSenderFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5"
            >
              <option value="">All Senders</option>
              {senders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5"
            >
              <option value="">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5"
            >
              <option value="">All Tags</option>
              <option value="INTERESTED">Interested</option>
              <option value="FOLLOW_UP">Follow Up</option>
              <option value="NOT_INTERESTED">Not Interested</option>
              <option value="OOO">Out of Office</option>
              <option value="GENERIC">Generic</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5">
              <input
                type="checkbox"
                checked={needsReplyOnly}
                onChange={(e) => setNeedsReplyOnly(e.target.checked)}
              />
              Needs Reply
            </label>

            <label
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-medium text-indigo-800"
              title="Privacy mode: hide personal LinkedIn threads unrelated to campaigns"
            >
              <input
                type="checkbox"
                checked={onlyCampaignThreads}
                onChange={(e) => setOnlyCampaignThreads(e.target.checked)}
              />
              <Lock className="h-3 w-3" /> Keep Personal Private
            </label>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {checkedIds.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white">
            <span className="font-semibold">{checkedIds.length} selected</span>
            <button
              type="button"
              onClick={() => runBulk("TAG", "INTERESTED")}
              className="rounded bg-emerald-600 px-2.5 py-1 font-medium hover:bg-emerald-500"
            >
              Tag Interested
            </button>
            <button
              type="button"
              onClick={() => runBulk("STATUS", "DONE")}
              className="rounded bg-slate-700 px-2.5 py-1 font-medium hover:bg-slate-600"
            >
              Mark Done
            </button>
            <button
              type="button"
              onClick={() => runBulk("EXPORT_CRM")}
              className="rounded bg-indigo-600 px-2.5 py-1 font-medium hover:bg-indigo-500"
            >
              Export to CRM Webhook
            </button>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="ml-auto text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        )}

        {bulkFeedback && (
          <div className="mt-2 flex items-center justify-between rounded bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
            <span>{bulkFeedback}</span>
            <button type="button" onClick={() => setBulkFeedback(null)}>
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 3-Pane Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left: Threads */}
        <div className="overflow-y-auto border-r border-slate-200 bg-white lg:col-span-4">
          {conversations.map((c) => {
            const badge = SENTIMENT_BADGE[c.sentimentTag] ?? SENTIMENT_BADGE.UNSET;
            const active = c.id === selectedId;
            const checked = checkedIds.includes(c.id);
            return (
              <div
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`flex cursor-pointer gap-2.5 border-b border-slate-100 p-3.5 transition ${
                  active ? "bg-indigo-50/80" : "hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() =>
                    setCheckedIds((prev) =>
                      prev.includes(c.id)
                        ? prev.filter((x) => x !== c.id)
                        : [...prev, c.id],
                    )
                  }
                  className="mt-1 rounded border-slate-300"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {c.lead.fullName}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {new Date(c.lastMessageAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {c.lead.title} @ {c.lead.company}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {c.lastMessagePreview}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      via {c.sender.name}
                    </span>
                    {!c.isCampaignThread && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        Personal
                      </span>
                    )}
                    {c.unreadCount > 0 && (
                      <span className="ml-auto h-2 w-2 rounded-full bg-indigo-600" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {conversations.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400">
              No conversations match the current filters.
            </div>
          )}
        </div>

        {/* Center: Messages */}
        <div className="flex min-h-0 flex-col bg-slate-50 lg:col-span-5">
          {detail ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {detail.lead.fullName}
                  </div>
                  <div className="text-xs text-slate-500">
                    Sender: <strong>{detail.sender.name}</strong>
                    {detail.campaign ? ` · ${detail.campaign.name}` : " · Personal Thread"}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSimReplyOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Simulate Lead Reply
                </button>
              </div>

              {simReplyOpen && (
                <form
                  onSubmit={handleSimulateInbound}
                  className="border-b border-emerald-200 bg-emerald-50/70 p-3"
                >
                  <label className="block text-[11px] font-semibold text-emerald-900">
                    Simulate inbound message from {detail.lead.fullName} (triggers
                    auto-tagging & webhooks):
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={simReplyText}
                      onChange={(e) => setSimReplyText(e.target.value)}
                      className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Inject Reply
                    </button>
                  </div>
                </form>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {detail.messages.map((m) => {
                  const isOutbound = m.direction === "OUTBOUND";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isOutbound ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          isOutbound
                            ? "bg-indigo-600 text-white"
                            : "border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-2 text-[10px] opacity-75">
                          <span>{m.senderName}</span>
                          <span>·</span>
                          <span>{m.channel}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                      <span className="mt-1 text-[10px] text-slate-400">
                        {new Date(m.sentAt).toLocaleString()}
                        {m.deliveredByAdapter ? ` · ${m.deliveredByAdapter}` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Reply Composer */}
              <form
                onSubmit={handleSendReply}
                className="border-t border-slate-200 bg-white p-3"
              >
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply as ${detail.sender.name}... (supports {{firstName}}, {{company}})`}
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setReplyText(
                          (t) => `${t}${t ? " " : ""}Happy to send our calendar link—does Thursday work?`,
                        )
                      }
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
                    >
                      + Calendar Snippet
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingReply ? "Sending..." : "Send Reply"}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Select a conversation from Unibox to read and reply.
            </div>
          )}
        </div>

        {/* Right: Prospect Context & Tagging */}
        <div className="overflow-y-auto border-l border-slate-200 bg-white p-4 lg:col-span-3">
          {detail ? (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {detail.lead.fullName}
                  </h3>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {detail.lead.connectionStatus}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{detail.lead.title}</p>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {detail.lead.company && (
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      <span>{detail.lead.company}</span>
                    </div>
                  )}
                  {detail.lead.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{detail.lead.email}</span>
                    </div>
                  )}
                  {detail.lead.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{detail.lead.location}</span>
                    </div>
                  )}
                  {detail.lead.linkedinUrl && (
                    <a
                      href={detail.lead.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                    >
                      LinkedIn Profile <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Tag className="h-3.5 w-3.5 text-indigo-500" /> Sentiment Tag
                </label>
                <select
                  value={detail.sentimentTag}
                  onChange={(e) => updateMeta({ sentimentTag: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="INTERESTED">Interested</option>
                  <option value="FOLLOW_UP">Follow Up</option>
                  <option value="NOT_INTERESTED">Not Interested</option>
                  <option value="OOO">Out of Office</option>
                  <option value="GENERIC">Generic</option>
                  <option value="UNSET">Untagged</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Conversation
                  Status
                </label>
                <select
                  value={detail.status}
                  onChange={(e) => updateMeta({ status: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="OPEN">Open</option>
                  <option value="SNOOZED">Snoozed</option>
                  <option value="DONE">Done</option>
                </select>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Internal Team Note
                </label>
                <textarea
                  rows={4}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Add private handoff notes for AEs..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 p-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => updateMeta({ internalNote })}
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Save Note
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">No conversation selected.</div>
          )}
        </div>
      </div>
    </div>
  );
}
