"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  Filter,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface DashboardData {
  metrics: {
    connectionsSent: number;
    connectionsAccepted: number;
    acceptanceRate: number;
    messagesSent: number;
    messagesReplied: number;
    replyRate: number;
    inmailsSent: number;
    inmailsReplied: number;
    profileViews: number;
    interestedLeads: number;
    unreadConversations: number;
  };
  timeSeries: Array<{
    date: string;
    connectionsSent: number;
    connectionsAccepted: number;
    messagesSent: number;
    messagesReplied: number;
    inmailsSent: number;
    interested: number;
  }>;
  sendersPerformance: Array<{
    id: string;
    name: string;
    headline: string;
    avatarInitials: string;
    avatarColor: string;
    status: string;
    adapterType: string;
    todayConnections: number;
    dailyConnectionLimit: number;
    todayMessages: number;
    dailyMessageLimit: number;
    connectionsSent: number;
    connectionsAccepted: number;
    messagesSent: number;
    messagesReplied: number;
    inmailsSent: number;
    interested: number;
    acceptanceRate: number;
    replyRate: number;
  }>;
  campaigns: Array<{ id: string; name: string; status: string }>;
  senders: Array<{ id: string; name: string }>;
}

export default function DashboardPage() {
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const [range, setRange] = useState("14d");
  const [campaignId, setCampaignId] = useState("");
  const [senderId, setSenderId] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        workspaceId: activeWorkspaceId,
        range,
        ...(campaignId ? { campaignId } : {}),
        ...(senderId ? { senderId } : {}),
      });
      const res = await fetch(`/api/dashboard?${qs.toString()}`);
      if (res.ok) {
        setData((await res.json()) as DashboardData);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, range, campaignId, senderId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const exportCsv = () => {
    if (!data) return;
    const headers = [
      "Date",
      "Connections Sent",
      "Connections Accepted",
      "Messages Sent",
      "Messages Replied",
      "InMails Sent",
      "Interested Leads",
    ];
    const rows = data.timeSeries.map((d) => [
      d.date,
      d.connectionsSent,
      d.connectionsAccepted,
      d.messagesSent,
      d.messagesReplied,
      d.inmailsSent,
      d.interested,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reachflow-performance-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reachflow-chart-${range}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(svgRef.current);
    const img = new window.Image();
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 560;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `reachflow-chart-${range}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const series = data?.timeSeries ?? [];
  const maxVal = Math.max(
    10,
    ...series.flatMap((d) => [d.connectionsSent, d.messagesSent, d.connectionsAccepted]),
  );

  const chartW = 860;
  const chartH = 260;
  const padL = 42;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const toX = (idx: number) =>
    series.length <= 1 ? padL + innerW / 2 : padL + (idx / (series.length - 1)) * innerW;
  const toY = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const buildPath = (getter: (d: (typeof series)[number]) => number) =>
    series
      .map((d, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(getter(d)).toFixed(1)}`)
      .join(" ");

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workspace Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            {activeWorkspace?.name ?? "Workspace"} — Outreach volume, acceptance rates, and
            per-sender performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none"
            >
              <option value="7d">Last 7 days</option>
              <option value="14d">Last 14 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
          </div>

          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs focus:outline-none"
          >
            <option value="">All Campaigns</option>
            {(data?.campaigns ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={senderId}
            onChange={(e) => setSenderId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs focus:outline-none"
          >
            <option value="">All Senders</option>
            {(data?.senders ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={exportSvg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> SVG
          </button>
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <ImageIcon className="h-3.5 w-3.5" /> PNG
          </button>
        </div>
      </div>

      {/* Workspace Performance KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Connection Requests</span>
            <UserPlus className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {loading ? "—" : data?.metrics.connectionsSent ?? 0}
            </span>
            <span className="text-xs font-semibold text-emerald-600">
              {data?.metrics.connectionsAccepted ?? 0} accepted ({data?.metrics.acceptanceRate ?? 0}
              %)
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-500"
              style={{ width: `${Math.min(100, data?.metrics.acceptanceRate ?? 0)}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Messages</span>
            <MessageSquare className="h-4 w-4 text-teal-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {loading ? "—" : data?.metrics.messagesSent ?? 0}
            </span>
            <span className="text-xs font-semibold text-teal-600">
              {data?.metrics.messagesReplied ?? 0} replied ({data?.metrics.replyRate ?? 0}%)
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-teal-500"
              style={{ width: `${Math.min(100, data?.metrics.replyRate ?? 0)}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>InMails & Profile Views</span>
            <Mail className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {loading ? "—" : data?.metrics.inmailsSent ?? 0}
            </span>
            <span className="text-xs text-slate-500">InMails sent</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
            <Eye className="h-3.5 w-3.5 text-slate-400" />
            <span>{data?.metrics.profileViews ?? 0} profile views logged</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Interested Leads (Auto-Tagged)</span>
            <Sparkles className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">
              {loading ? "—" : data?.metrics.interestedLeads ?? 0}
            </span>
            <span className="text-xs text-slate-500">warm replies</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
            <UserCheck className="h-3.5 w-3.5 text-indigo-400" />
            <span>{data?.metrics.unreadConversations ?? 0} unread in Unibox</span>
          </div>
        </div>
      </div>

      {/* Workspace Performance Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Workspace Performance Trend
            </h2>
            <p className="text-xs text-slate-500">
              Daily outreach activity across selected campaigns and sender accounts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Connections Sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Accepted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Messages Sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Replies
            </span>
          </div>
        </div>

        {series.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-sm text-slate-400">
            No outreach events recorded in this date range yet. Run a campaign batch to
            generate live telemetry.
          </div>
        ) : (
          <div className="relative overflow-x-auto">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-64 w-full min-w-[600px]"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + innerH * (1 - t);
                const label = Math.round(maxVal * t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Lines */}
              <path
                d={buildPath((d) => d.connectionsSent)}
                fill="none"
                stroke="#6366f1"
                strokeWidth="2.5"
              />
              <path
                d={buildPath((d) => d.connectionsAccepted)}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
              />
              <path
                d={buildPath((d) => d.messagesSent)}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth="2.5"
              />
              <path
                d={buildPath((d) => d.messagesReplied)}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />

              {/* Data points & X-axis labels */}
              {series.map((d, i) => {
                const x = toX(i);
                const showLabel =
                  series.length <= 10 || i % Math.ceil(series.length / 8) === 0;
                return (
                  <g
                    key={d.date}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 14}
                      y={padT}
                      width={28}
                      height={innerH}
                      fill="transparent"
                    />
                    {hoveredIdx === i && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + innerH}
                        stroke="#94a3b8"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle cx={x} cy={toY(d.connectionsSent)} r="3.5" fill="#6366f1" />
                    <circle cx={x} cy={toY(d.connectionsAccepted)} r="3.5" fill="#10b981" />
                    <circle cx={x} cy={toY(d.messagesSent)} r="3.5" fill="#0ea5e9" />
                    <circle cx={x} cy={toY(d.messagesReplied)} r="3.5" fill="#f59e0b" />
                    {showLabel && (
                      <text
                        x={x}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                      >
                        {d.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {hoveredIdx !== null && series[hoveredIdx] && (
              <div className="mt-2 flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-semibold">{series[hoveredIdx].date}</span>
                <span>Connections: {series[hoveredIdx].connectionsSent}</span>
                <span className="text-emerald-700">
                  Accepted: {series[hoveredIdx].connectionsAccepted}
                </span>
                <span className="text-sky-700">
                  Messages: {series[hoveredIdx].messagesSent}
                </span>
                <span className="text-amber-700">
                  Replies: {series[hoveredIdx].messagesReplied}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Senders Performance Panel */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Senders Performance</h2>
          <p className="text-xs text-slate-500">
            Per-account conversion metrics and daily safety cap utilization
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Sender Account</th>
                <th className="px-4 py-3">Status / Adapter</th>
                <th className="px-4 py-3">Today Quota</th>
                <th className="px-4 py-3">Connections</th>
                <th className="px-4 py-3">Messages</th>
                <th className="px-4 py-3">Interested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.sendersPerformance ?? []).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: s.avatarColor }}
                      >
                        {s.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{s.name}</div>
                        <div className="max-w-xs truncate text-xs text-slate-500">
                          {s.headline || "LinkedIn Sender"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          s.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : s.status === "WARMING_UP"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.status}
                      </span>
                      <span className="text-[11px] text-slate-400">{s.adapterType}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    <div>
                      Invites: {s.todayConnections}/{s.dailyConnectionLimit}
                    </div>
                    <div>
                      Msgs: {s.todayMessages}/{s.dailyMessageLimit}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {s.connectionsAccepted} / {s.connectionsSent}
                    </div>
                    <div className="text-xs text-emerald-600">{s.acceptanceRate}% accept</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {s.messagesReplied} / {s.messagesSent}
                    </div>
                    <div className="text-xs text-sky-600">{s.replyRate}% reply</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                      <Sparkles className="h-3 w-3" /> {s.interested}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && (data?.sendersPerformance ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-400">
                    No senders configured in this workspace yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
