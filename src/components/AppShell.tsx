"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  ChevronDown,
  Inbox,
  Layers,
  Plus,
  Send,
  Settings,
  Users,
  Webhook,
  Zap,
} from "lucide-react";
import { useWorkspace } from "./WorkspaceContext";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/unibox", label: "Unibox", icon: Inbox, showBadge: true },
  { href: "/campaigns", label: "Campaigns", icon: Send },
  { href: "/leads", label: "Lead Lists", icon: Users },
  { href: "/senders", label: "LinkedIn Senders", icon: Layers },
  { href: "/integrations", label: "Integrations & API", icon: Webhook },
  { href: "/settings", label: "Workspace & Team", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    setActiveWorkspaceId,
    refreshWorkspaces,
    unreadCount,
  } = useWorkspace();

  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newWsName.trim(), plan: "AGENCY" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { workspace: { id: string } };
        await refreshWorkspaces();
        setActiveWorkspaceId(data.workspace.id);
        setNewWsName("");
        setNewWsOpen(false);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-950 text-slate-100">
        {/* Brand */}
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-white shadow-sm">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">ReachFlow</div>
            <div className="text-[11px] text-slate-400">Multi-Sender Outreach</div>
          </div>
        </div>

        {/* Workspace Switcher */}
        <div className="relative border-b border-slate-800 px-3 py-3">
          <button
            type="button"
            onClick={() => setWsMenuOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-left text-xs transition hover:bg-slate-800"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-indigo-400" />
              <div className="truncate">
                <div className="truncate font-semibold text-white">
                  {activeWorkspace?.name ?? "Loading..."}
                </div>
                <div className="text-[10px] text-slate-400">
                  {activeWorkspace?.plan ?? "AGENCY"} WORKSPACE
                </div>
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>

          {wsMenuOpen && (
            <div className="absolute right-3 left-3 z-50 mt-1.5 rounded-lg border border-slate-700 bg-slate-900 p-1.5 shadow-xl">
              <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Switch Workspace
              </div>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setActiveWorkspaceId(ws.id);
                    setWsMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs ${
                    ws.id === activeWorkspaceId
                      ? "bg-indigo-600 text-white"
                      : "text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  <span className="ml-2 text-[10px] opacity-75">{ws.plan}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setWsMenuOpen(false);
                  setNewWsOpen(true);
                }}
                className="mt-1 flex w-full items-center gap-1.5 rounded-md border-t border-slate-800 px-2.5 py-2 text-xs text-indigo-400 hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> New Client Workspace
              </button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer status */}
        <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400">
          <div className="flex items-center justify-between">
            <span>Engine Mode</span>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Pluggable
            </span>
          </div>
          <div className="mt-1 truncate text-[10px] text-slate-500">
            Sandbox + Webhook + Official API
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-hidden">{children}</main>

      {/* Create Workspace Modal */}
      {newWsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateWorkspace}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-semibold text-slate-900">
              Create Client Workspace
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Workspaces isolate senders, lead lists, campaigns, and Unibox threads.
            </p>
            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700">
                Workspace Name
              </label>
              <input
                type="text"
                required
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="e.g., Client: Nova Robotics"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewWsOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
