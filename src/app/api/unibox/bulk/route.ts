import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchWorkspaceWebhookEvent } from "@/lib/webhooks";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    action: "TAG" | "STATUS" | "EXPORT_CRM";
    conversationIds: string[];
    sentimentTag?: string;
    status?: string;
  };

  if (!body.conversationIds || body.conversationIds.length === 0) {
    return NextResponse.json({ error: "conversationIds is required" }, { status: 400 });
  }

  if (body.action === "TAG" && body.sentimentTag) {
    const res = await prisma.conversation.updateMany({
      where: { id: { in: body.conversationIds } },
      data: { sentimentTag: body.sentimentTag },
    });
    return NextResponse.json({ ok: true, updated: res.count });
  }

  if (body.action === "STATUS" && body.status) {
    const res = await prisma.conversation.updateMany({
      where: { id: { in: body.conversationIds } },
      data: { status: body.status, unreadCount: 0 },
    });
    return NextResponse.json({ ok: true, updated: res.count });
  }

  if (body.action === "EXPORT_CRM") {
    const convs = await prisma.conversation.findMany({
      where: { id: { in: body.conversationIds } },
      include: { lead: true, sender: true, campaign: true },
    });
    for (const c of convs) {
      await dispatchWorkspaceWebhookEvent(c.workspaceId, "lead.interested", {
        exportedFromUnibox: true,
        lead: c.lead,
        senderName: c.sender.name,
        campaignName: c.campaign?.name ?? null,
        sentimentTag: c.sentimentTag,
      });
    }
    return NextResponse.json({ ok: true, exported: convs.length });
  }

  return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
}
