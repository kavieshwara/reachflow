"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface WorkspaceMemberItem {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarColor: string;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  slug: string;
  plan: string;
  apiKey: string;
  members: WorkspaceMemberItem[];
  _count?: {
    senders: number;
    campaigns: number;
    leads: number;
    conversations: number;
  };
}

interface WorkspaceContextValue {
  workspaces: WorkspaceItem[];
  activeWorkspace: WorkspaceItem | null;
  activeWorkspaceId: string;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  workspaces: [],
  activeWorkspace: null,
  activeWorkspaceId: "",
  setActiveWorkspaceId: () => undefined,
  refreshWorkspaces: async () => undefined,
  unreadCount: 0,
  refreshUnreadCount: async () => undefined,
  loading: true,
});

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveIdState] = useState<string>("");
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshWorkspaces = useCallback(async () => {
    try {
      const res = await fetch("/api/workspaces");
      if (!res.ok) return;
      const data = (await res.json()) as { workspaces: WorkspaceItem[] };
      setWorkspaces(data.workspaces);

      const saved =
        typeof window !== "undefined" ? window.localStorage.getItem("rf_workspace_id") : null;
      const match = data.workspaces.find((w) => w.id === saved) ?? data.workspaces[0];
      if (match) {
        setActiveIdState((prev) => {
          if (prev && data.workspaces.some((w) => w.id === prev)) return prev;
          return match.id;
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveIdState(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("rf_workspace_id", id);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!activeWorkspaceId) return;
    try {
      const res = await fetch(`/api/unibox?workspaceId=${activeWorkspaceId}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        conversations: Array<{ unreadCount: number }>;
      };
      const total = data.conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
      setUnreadCount(total);
    } catch {
      // Ignore transient errors
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  useEffect(() => {
    if (activeWorkspaceId) {
      void refreshUnreadCount();
    }
  }, [activeWorkspaceId, refreshUnreadCount]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId,
        setActiveWorkspaceId,
        refreshWorkspaces,
        unreadCount,
        refreshUnreadCount,
        loading,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
