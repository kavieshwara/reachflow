"use client";

import React, { useEffect, useState } from "react";
import { Copy, Key, RefreshCw, Shield, Trash2, UserPlus } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceContext";

export default function SettingsPage() {
  const { activeWorkspace, refreshWorkspaces } = useWorkspace();
  const [wsName, setWsName] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("INBOX_MANAGER");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activeWorkspace) {
      setWsName(activeWorkspace.name);
    }
  }, [activeWorkspace]);

  if (!activeWorkspace) {
    return <div className="p-8 text-sm text-slate-500">Loading workspace settings...</div>;
  }

  const updateWorkspace = async (payload: Record<string, unknown>) => {
    await fetch("/api/workspaces", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: activeWorkspace.id, ...payload }),
    });
    await refreshWorkspaces();
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !memberEmail.trim()) return;
    await updateWorkspace({
      addMember: { name: memberName.trim(), email: memberEmail.trim(), role: memberRole },
    });
    setMemberName("");
    setMemberEmail("");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Workspace & Team Permissions
        </h1>
        <p className="text-sm text-slate-500">
          Manage workspace isolation, API credentials, and Inbox Manager / Admin roles.
        </p>
      </div>

      {/* General & API Key */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700">
              Workspace Name
            </label>
            <input
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => updateWorkspace({ name: wsName })}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Save Name
          </button>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Key className="h-3.5 w-3.5 text-indigo-500" /> Workspace API Key
          </label>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
              {activeWorkspace.apiKey}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(activeWorkspace.apiKey);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => updateWorkspace({ rotateApiKey: true })}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Rotate
            </button>
          </div>
        </div>
      </div>

      {/* Team Members */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Team Members & Roles</h2>
        </div>

        <form onSubmit={handleAddMember} className="grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
          />
          <input
            type="email"
            required
            placeholder="Email address"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
          />
          <select
            value={memberRole}
            onChange={(e) => setMemberRole(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-2"
          >
            <option value="ADMIN">Admin</option>
            <option value="INBOX_MANAGER">Inbox Manager</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white sm:col-span-2"
          >
            <UserPlus className="h-3.5 w-3.5" /> Invite
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {activeWorkspace.members.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-3 text-xs">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full font-bold text-white"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-semibold text-slate-900">{m.name}</div>
                  <div className="text-slate-500">{m.email}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                  {m.role}
                </span>
                {m.role !== "OWNER" && (
                  <button
                    type="button"
                    onClick={() => updateWorkspace({ removeMemberId: m.id })}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
