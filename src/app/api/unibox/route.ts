import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  const senderId = searchParams.get("senderId") || "";
  const campaignId = searchParams.get("campaignId") || "";
  const sentimentTag = searchParams.get("sentimentTag") || "";
  const status = searchParams.get("status") || "";
  const needsReply = searchParams.get("needsReply") === "true";
  const onlyCampaignThreads = searchParams.get("onlyCampaignThreads") === "true";
  const search = searchParams.get("search")?.trim().toLowerCase() || "";

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      workspaceId,
      ...(senderId ? { senderId } : {}),
      ...(campaignId ? { campaignId } : {}),
      ...(sentimentTag ? { sentimentTag } : {}),
      ...(status ? { status } : {}),
      ...(needsReply ? { needsReply: true } : {}),
      ...(onlyCampaignThreads ? { isCampaignThread: true } : {}),
    },
    include: {
      sender: {
        select: { id: true, name: true, avatarInitials: true, avatarColor: true },
      },
      lead: true,
      campaign: { select: { id: true, name: true } },
    },
    orderBy: { lastMessageAt: "desc" },
  });

  const filtered = search
    ? conversations.filter(
        (c) =>
          c.lead.fullName.toLowerCase().includes(search) ||
          c.lead.company.toLowerCase().includes(search) ||
          c.lastMessagePreview.toLowerCase().includes(search),
      )
    : conversations;

  return NextResponse.json({ conversations: filtered });
}
