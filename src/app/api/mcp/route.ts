import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: {
    name?: string;
    arguments?: Record<string, unknown>;
  };
}

/**
 * Lightweight built-in MCP Streamable HTTP (JSON-RPC) endpoint so AI agents
 * can query ReachFlow workspaces, campaigns, and interested Unibox conversations.
 */
export async function POST(req: NextRequest) {
  const rpc = (await req.json()) as JsonRpcRequest;
  const id = rpc.id ?? null;

  if (rpc.method === "initialize") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "reachflow-mcp", version: "1.0.0" },
      },
    });
  }

  if (rpc.method === "tools/list") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "list_workspaces",
            description: "List all ReachFlow workspaces and counts",
            inputSchema: { type: "object", properties: {} },
          },
          {
            name: "list_campaigns",
            description: "List campaigns in a workspace",
            inputSchema: {
              type: "object",
              properties: { workspaceId: { type: "string" } },
              required: ["workspaceId"],
            },
          },
          {
            name: "list_interested_conversations",
            description: "List Unibox conversations tagged INTERESTED",
            inputSchema: {
              type: "object",
              properties: { workspaceId: { type: "string" } },
              required: ["workspaceId"],
            },
          },
        ],
      },
    });
  }

  if (rpc.method === "tools/call") {
    const toolName = rpc.params?.name;
    const args = rpc.params?.arguments ?? {};

    if (toolName === "list_workspaces") {
      const workspaces = await prisma.workspace.findMany({
        select: { id: true, name: true, slug: true, plan: true },
      });
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(workspaces, null, 2) }],
        },
      });
    }

    if (toolName === "list_campaigns" && typeof args.workspaceId === "string") {
      const campaigns = await prisma.campaign.findMany({
        where: { workspaceId: args.workspaceId },
        include: { _count: { select: { enrollments: true, steps: true } } },
      });
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(campaigns, null, 2) }],
        },
      });
    }

    if (
      toolName === "list_interested_conversations" &&
      typeof args.workspaceId === "string"
    ) {
      const conversations = await prisma.conversation.findMany({
        where: { workspaceId: args.workspaceId, sentimentTag: "INTERESTED" },
        include: {
          lead: { select: { fullName: true, company: true, title: true, email: true } },
          sender: { select: { name: true } },
        },
      });
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(conversations, null, 2) }],
        },
      });
    }

    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unknown tool or missing params: ${toolName}` },
    });
  }

  return NextResponse.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Unsupported method: ${rpc.method}` },
  });
}
