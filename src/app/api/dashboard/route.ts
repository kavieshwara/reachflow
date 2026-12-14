import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function getStartDate(range: string): Date | undefined {
  const now = new Date();
  switch (range) {
    case "7d":
      return new Date(now.getTime() - 7 * 86400_000);
    case "14d":
      return new Date(now.getTime() - 14 * 86400_000);
    case "30d":
      return new Date(now.getTime() - 30 * 86400_000);
    case "90d":
      return new Date(now.getTime() - 90 * 86400_000);
    default:
      return undefined;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  const range = searchParams.get("range") || "14d";
  const campaignId = searchParams.get("campaignId") || "";
  const senderId = searchParams.get("senderId") || "";

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const startDate = getStartDate(range);

  const eventWhere = {
    workspaceId,
    ...(campaignId ? { campaignId } : {}),
    ...(senderId ? { senderId } : {}),
    ...(startDate ? { occurredAt: { gte: startDate } } : {}),
  };

  const [events, senders, campaigns, unreadConversations, interestedConvs] = await Promise.all([
    prisma.outreachEvent.findMany({
      where: eventWhere,
      orderBy: { occurredAt: "asc" },
    }),
    prisma.senderAccount.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.campaign.findMany({
      where: { workspaceId },
      select: { id: true, name: true, status: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.conversation.count({
      where: { workspaceId, unreadCount: { gt: 0 }, isCampaignThread: true },
    }),
    prisma.conversation.count({
      where: {
        workspaceId,
        sentimentTag: "INTERESTED",
        ...(campaignId ? { campaignId } : {}),
        ...(senderId ? { senderId } : {}),
      },
    }),
  ]);

  let connectionsSent = 0;
  let connectionsAccepted = 0;
  let messagesSent = 0;
  let messagesReplied = 0;
  let inmailsSent = 0;
  let inmailsReplied = 0;
  let profileViews = 0;
  let interestedLeads = 0;

  const dailyMap = new Map<
    string,
    {
      date: string;
      connectionsSent: number;
      connectionsAccepted: number;
      messagesSent: number;
      messagesReplied: number;
      inmailsSent: number;
      interested: number;
    }
  >();

  const senderStatsMap = new Map<
    string,
    {
      connectionsSent: number;
      connectionsAccepted: number;
      messagesSent: number;
      messagesReplied: number;
      inmailsSent: number;
      interested: number;
    }
  >();

  for (const s of senders) {
    senderStatsMap.set(s.id, {
      connectionsSent: 0,
      connectionsAccepted: 0,
      messagesSent: 0,
      messagesReplied: 0,
      inmailsSent: 0,
      interested: 0,
    });
  }

  for (const ev of events) {
    const dayKey = ev.occurredAt.toISOString().slice(0, 10);
    if (!dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, {
        date: dayKey,
        connectionsSent: 0,
        connectionsAccepted: 0,
        messagesSent: 0,
        messagesReplied: 0,
        inmailsSent: 0,
        interested: 0,
      });
    }
    const day = dailyMap.get(dayKey)!;
    const sStat = ev.senderId ? senderStatsMap.get(ev.senderId) : undefined;

    switch (ev.eventType) {
      case "CONNECTION_SENT":
        connectionsSent += 1;
        day.connectionsSent += 1;
        if (sStat) sStat.connectionsSent += 1;
        break;
      case "CONNECTION_ACCEPTED":
        connectionsAccepted += 1;
        day.connectionsAccepted += 1;
        if (sStat) sStat.connectionsAccepted += 1;
        break;
      case "MESSAGE_SENT":
        messagesSent += 1;
        day.messagesSent += 1;
        if (sStat) sStat.messagesSent += 1;
        break;
      case "MESSAGE_REPLIED":
        messagesReplied += 1;
        day.messagesReplied += 1;
        if (sStat) sStat.messagesReplied += 1;
        break;
      case "INMAIL_SENT":
        inmailsSent += 1;
        day.inmailsSent += 1;
        if (sStat) sStat.inmailsSent += 1;
        break;
      case "INMAIL_REPLIED":
        inmailsReplied += 1;
        day.messagesReplied += 1;
        if (sStat) sStat.messagesReplied += 1;
        break;
      case "PROFILE_VIEW":
        profileViews += 1;
        break;
      case "LEAD_INTERESTED":
        interestedLeads += 1;
        day.interested += 1;
        if (sStat) sStat.interested += 1;
        break;
    }
  }

  const sendersPerformance = senders.map((s) => {
    const stat = senderStatsMap.get(s.id)!;
    const acceptanceRate =
      stat.connectionsSent > 0
        ? Math.round((stat.connectionsAccepted / stat.connectionsSent) * 1000) / 10
        : 0;
    const replyRate =
      stat.messagesSent + stat.inmailsSent > 0
        ? Math.round(
            (stat.messagesReplied / (stat.messagesSent + stat.inmailsSent)) * 1000,
          ) / 10
        : 0;
    return {
      id: s.id,
      name: s.name,
      headline: s.headline,
      avatarInitials: s.avatarInitials,
      avatarColor: s.avatarColor,
      status: s.status,
      adapterType: s.adapterType,
      todayConnections: s.todayConnections,
      dailyConnectionLimit: s.dailyConnectionLimit,
      todayMessages: s.todayMessages,
      dailyMessageLimit: s.dailyMessageLimit,
      ...stat,
      acceptanceRate,
      replyRate,
    };
  });

  return NextResponse.json({
    metrics: {
      connectionsSent,
      connectionsAccepted,
      acceptanceRate:
        connectionsSent > 0
          ? Math.round((connectionsAccepted / connectionsSent) * 1000) / 10
          : 0,
      messagesSent,
      messagesReplied,
      replyRate:
        messagesSent > 0 ? Math.round((messagesReplied / messagesSent) * 1000) / 10 : 0,
      inmailsSent,
      inmailsReplied,
      profileViews,
      interestedLeads: Math.max(interestedLeads, interestedConvs),
      unreadConversations,
    },
    timeSeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    sendersPerformance,
    campaigns,
    senders: senders.map((s) => ({ id: s.id, name: s.name })),
  });
}
