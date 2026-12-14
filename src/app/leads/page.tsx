"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FolderPlus,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

interface LeadListRow {
  id: string;
  name: string;
  source: string;
  description: string;
  _count: { items: number; campaigns: number };
}

interface LeadRow {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  company: string;
  title: string;
  location: string;
  linkedinUrl: string;
  connectionStatus: string;
  tags: string;
  listItems: Array<{ leadList: { id: string; name: string } }>;
  enrollments: Array<{
    status: string;
    campaign: { id: string; name: string };
    assignedSender: { id: string; name: string } | null;
  }>;
}

const SAMPLE_CSV = `firstName,lastName,email,company,title,linkedinUrl,icebreaker
Elena,Vance,elena@novadata.ai,NovaData,VP Engineering,https://linkedin.com/in/elena-vance,Congrats on NovaData's Series B!
Daniel,Kim,daniel@pulsecloud.io,PulseCloud,Head of Growth,https://linkedin.com/in/daniel-kim,Loved your PLG breakdown on LinkedIn.`;

export default function LeadsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const [lists, setLists] = useState<LeadListRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [campaigns, setCampaigns] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedListId, setSelectedListId] = useState("");
  const [search, setSearch] = useState("");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  // Modals
  const [newListOpen, setNewListOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListSource, setNewListSource] = useState("SALES_NAV");

  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [leadForm, setLeadForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    company: "",
    title: "",
    linkedinUrl: "",
    icebreaker: "",
  });

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [importListId, setImportListId] = useState("");
  const [importNewListName, setImportNewListName] = useState("");

  const [bulkCampaignId, setBulkCampaignId] = useState("");
  const [bulkTagInput, setBulkTagInput] = useState("");

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const [lRes, leadsRes, cRes] = await Promise.all([
      fetch(`/api/lead-lists?workspaceId=${activeWorkspaceId}`),
      fetch(
        `/api/leads?workspaceId=${activeWorkspaceId}${
          selectedListId ? `&listId=${selectedListId}` : ""
        }${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
      fetch(`/api/campaigns?workspaceId=${activeWorkspaceId}`),
    ]);
    if (lRes.ok) {
      const d = (await lRes.json()) as { lists: LeadListRow[] };
      setLists(d.lists);
      if (d.lists[0]) setImportListId((prev) => prev || d.lists[0].id);
    }
    if (leadsRes.ok) {
      const d = (await leadsRes.json()) as { leads: LeadRow[] };
      setLeads(d.leads);
    }
    if (cRes.ok) {
      const d = (await cRes.json()) as { campaigns: Array<{ id: string; name: string }> };
      setCampaigns(d.campaigns);
      if (d.campaigns[0]) setBulkCampaignId((prev) => prev || d.campaigns[0].id);
    }
  }, [activeWorkspaceId, selectedListId, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !newListName.trim()) return;
    await fetch("/api/lead-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        name: newListName.trim(),
        source: newListSource,
      }),
    });
    setNewListName("");
    setNewListOpen(false);
    await loadData();
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !leadForm.firstName.trim()) return;
    await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        firstName: leadForm.firstName,
        lastName: leadForm.lastName,
        email: leadForm.email,
        company: leadForm.company,
        title: leadForm.title,
        linkedinUrl: leadForm.linkedinUrl,
        customFields: leadForm.icebreaker ? { icebreaker: leadForm.icebreaker } : {},
        listId: selectedListId || lists[0]?.id,
      }),
    });
    setLeadForm({
      firstName: "",
      lastName: "",
      email: "",
      company: "",
      title: "",
      linkedinUrl: "",
      icebreaker: "",
    });
    setAddLeadOpen(false);
    await loadData();
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !csvText.trim()) return;
    await fetch("/api/leads/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        listId: importNewListName.trim() ? undefined : importListId,
        newListName: importNewListName.trim() || undefined,
        source: "CSV",
        csvText,
      }),
    });
    setImportOpen(false);
    setImportNewListName("");
    await loadData();
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleBulkEnroll = async () => {
    if (!bulkCampaignId || checkedIds.length === 0) return;
    await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ENROLL_CAMPAIGN",
        leadIds: checkedIds,
        campaignId: bulkCampaignId,
      }),
    });
    setCheckedIds([]);
    await loadData();
  };

  const handleBulkTag = async () => {
    if (!bulkTagInput.trim() || checkedIds.length === 0) return;
    await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TAG",
        leadIds: checkedIds,
        tag: bulkTagInput.trim(),
      }),
    });
    setBulkTagInput("");
    setCheckedIds([]);
    await loadData();
  };

  const handleBulkDelete = async () => {
    if (checkedIds.length === 0) return;
    await fetch("/api/leads", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadIds: checkedIds }),
    });
    setCheckedIds([]);
    await loadData();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Lead Lists & Prospects
          </h1>
          <p className="text-sm text-slate-500">
            Organize Sales Navigator, Clay, CSV, and API prospects into targeted lists.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setNewListOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FolderPlus className="h-4 w-4" /> New List
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Upload className="h-4 w-4" /> Import CSV
          </button>
          <button
            type="button"
            onClick={() => setAddLeadOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Lead
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lists Sidebar */}
        <div className="space-y-2 lg:col-span-3">
          <button
            type="button"
            onClick={() => setSelectedListId("")}
            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
              selectedListId === ""
                ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4" /> All Workspace Leads
            </span>
          </button>

          {lists.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedListId(l.id)}
              className={`flex w-full flex-col rounded-xl border px-3.5 py-2.5 text-left transition ${
                selectedListId === l.id
                  ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold">{l.name}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {l._count.items}
                </span>
              </div>
              <span className="mt-1 text-[10px] font-medium text-slate-400">
                Source: {l.source} · {l._count.campaigns} campaign(s)
              </span>
            </button>
          ))}
        </div>

        {/* Leads Table */}
        <div className="space-y-3 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <div className="relative flex-1">
              <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, company, title, or email..."
                className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {checkedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={bulkCampaignId}
                  onChange={(e) => setBulkCampaignId(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleBulkEnroll}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white"
                >
                  Enroll ({checkedIds.length})
                </button>
                <input
                  type="text"
                  value={bulkTagInput}
                  onChange={(e) => setBulkTagInput(e.target.value)}
                  placeholder="Tag..."
                  className="w-24 rounded-lg border border-slate-200 px-2 py-1"
                />
                <button
                  type="button"
                  onClick={handleBulkTag}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-700"
                >
                  <Tag className="h-3 w-3" /> Tag
                </button>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="w-8 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={leads.length > 0 && checkedIds.length === leads.length}
                        onChange={(e) =>
                          setCheckedIds(e.target.checked ? leads.map((l) => l.id) : [])
                        }
                      />
                    </th>
                    <th className="px-3 py-3">Prospect</th>
                    <th className="px-3 py-3">Company & Title</th>
                    <th className="px-3 py-3">Connection</th>
                    <th className="px-3 py-3">Tags & Lists</th>
                    <th className="px-3 py-3">Campaigns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leads.map((l) => {
                    let parsedTags: string[] = [];
                    try {
                      parsedTags = JSON.parse(l.tags) as string[];
                    } catch {
                      parsedTags = [];
                    }
                    const checked = checkedIds.includes(l.id);
                    return (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedIds((prev) =>
                                prev.includes(l.id)
                                  ? prev.filter((x) => x !== l.id)
                                  : [...prev, l.id],
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-slate-900">{l.fullName}</div>
                          <div className="text-slate-500">{l.email || l.location || "—"}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-800">{l.company || "—"}</div>
                          <div className="text-slate-500">{l.title || "—"}</div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              l.connectionStatus === "CONNECTED"
                                ? "bg-emerald-50 text-emerald-700"
                                : l.connectionStatus === "PENDING"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {l.connectionStatus}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {parsedTags.map((t) => (
                              <span
                                key={t}
                                className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {l.enrollments.length === 0 ? (
                            <span className="text-slate-400">Not enrolled</span>
                          ) : (
                            l.enrollments.map((en, i) => (
                              <div key={i} className="text-[11px] text-slate-700">
                                {en.campaign.name} ({en.status})
                              </div>
                            ))
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {leads.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        No leads found. Add a lead or import a CSV to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* New List Modal */}
      {newListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateList}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Create Lead List</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">List Name</label>
                <input
                  type="text"
                  required
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g., Sales Nav — FinTech VPs"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Source</label>
                <select
                  value={newListSource}
                  onChange={(e) => setNewListSource(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="SALES_NAV">Sales Navigator</option>
                  <option value="CSV">CSV Upload</option>
                  <option value="CLAY">Clay</option>
                  <option value="API">API / Webhook</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewListOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Create List
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Lead Modal */}
      {addLeadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleAddLead}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Add Prospect</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="First Name *"
                value={leadForm.firstName}
                onChange={(e) => setLeadForm({ ...leadForm, firstName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Last Name"
                value={leadForm.lastName}
                onChange={(e) => setLeadForm({ ...leadForm, lastName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={leadForm.email}
                onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Company"
                value={leadForm.company}
                onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Job Title"
                value={leadForm.title}
                onChange={(e) => setLeadForm({ ...leadForm, title: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder="LinkedIn URL"
                value={leadForm.linkedinUrl}
                onChange={(e) => setLeadForm({ ...leadForm, linkedinUrl: e.target.value })}
                className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Custom {{icebreaker}}"
                value={leadForm.icebreaker}
                onChange={(e) => setLeadForm({ ...leadForm, icebreaker: e.target.value })}
                className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddLeadOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Add Lead
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleImportCsv}
            className="w-full max-w-xl rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-slate-900">Import Leads from CSV</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Supports standard headers (firstName, lastName, email, company, title,
              linkedinUrl) plus any custom variable columns like icebreaker.
            </p>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Target Existing List
                  </label>
                  <select
                    value={importListId}
                    onChange={(e) => setImportListId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Or Create New List
                  </label>
                  <input
                    type="text"
                    value={importNewListName}
                    onChange={(e) => setImportNewListName(e.target.value)}
                    placeholder="Optional new list name"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Upload .csv file or paste CSV rows below
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="mt-1 block text-xs text-slate-600"
                />
                <textarea
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 p-2.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Import Leads
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
