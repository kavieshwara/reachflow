import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface StepInput {
  stepType: string;
  title: string;
  delayHours?: number;
  conditionType?: string | null;
  bodyTemplate?: string | null;
  variantBTemplate?: string | null;
  abSplitPercent?: number;
  webhookUrl?: string | null;
}

export async function GET(req: NextRequest) {
  const workspaceId = new URL(req.url).searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const campaigns = await prisma.campaign.findMany({
    where: { workspaceId },
    include: {
      leadList: { select: { id: true, name: true } },
      senders: {
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              avatarInitials: true,
              avatarColor: true,
              status: true,
            },
          },
        },
      },
      steps: { orderBy: { orderIndex: "asc" } },
      _count: { select: { enrollments: true, events: true, conversations: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Compute enrollment status breakdowns
  const enrollments = await prisma.campaignLead.groupBy({
    by: ["campaignId", "status"],
    where: { campaign: { workspaceId } },
    _count: { _all: true },
  });

  const breakdownMap = new Map<string, Record<string, number>>();
  for (const row of enrollments) {
    const existing = breakdownMap.get(row.campaignId) ?? {};
    existing[row.status] = row._count._all;
    breakdownMap.set(row.campaignId, existing);
  }

  const enriched = campaigns.map((c) => ({
    ...c,
    enrollmentBreakdown: breakdownMap.get(c.id) ?? {},
  }));

  return NextResponse.json({ campaigns: enriched });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    name?: string;
    description?: string;
    leadListId?: string | null;
    rotationMode?: string;
    excludeAlreadyContacted?: boolean;
    stopOnReply?: boolean;
    senderIds?: string[];
    steps?: StepInput[];
    activateNow?: boolean;
  };

  if (!body.workspaceId || !body.name?.trim()) {
    return NextResponse.json(
      { error: "workspaceId and campaign name are required" },
      { status: 400 },
    );
  }

  const defaultSteps: StepInput[] = body.steps?.length
    ? body.steps
    : [
        { stepType: "PROFILE_VIEW", title: "View LinkedIn profile", delayHours: 0 },
        {
          stepType: "CONNECTION_REQUEST",
          title: "Send Connection Request",
          delayHours: 12,
          bodyTemplate:
            "Hi {{firstName}}, saw your work at {{company}} as {{title}} — would love to connect!",
          variantBTemplate:
            "Hey {{firstName}}, following {{company}}'s growth. Let's connect!",
          abSplitPercent: 50,
        },
        { stepType: "DELAY", title: "Wait 48 hours", delayHours: 48 },
        {
          stepType: "CONDITION",
          title: "If Connected",
          conditionType: "IF_CONNECTED",
          delayHours: 0,
        },
        {
          stepType: "MESSAGE",
          title: "Follow-up Value Message",
          delayHours: 24,
          bodyTemplate:
            "Thanks for connecting, {{firstName}}! Quick question about how {{company}} handles outbound workflows?",
        },
      ];

  const campaign = await prisma.campaign.create({
    data: {
      workspaceId: body.workspaceId,
      name: body.name.trim(),
      description: body.description?.trim() || "",
      status: body.activateNow ? "ACTIVE" : "DRAFT",
      leadListId: body.leadListId || null,
      rotationMode: body.rotationMode || "ROUND_ROBIN",
      excludeAlreadyContacted: body.excludeAlreadyContacted ?? true,
      stopOnReply: body.stopOnReply ?? true,
      senders: {
        create: (body.senderIds ?? []).map((senderId) => ({ senderId })),
      },
      steps: {
        create: defaultSteps.map((s, idx) => ({
          orderIndex: idx,
          stepType: s.stepType,
          title: s.title,
          delayHours: s.delayHours ?? 24,
          conditionType: s.conditionType ?? null,
          bodyTemplate: s.bodyTemplate ?? null,
          variantBTemplate: s.variantBTemplate ?? null,
          abSplitPercent: s.abSplitPercent ?? 50,
          webhookUrl: s.webhookUrl ?? null,
        })),
      },
    },
    include: {
      steps: { orderBy: { orderIndex: "asc" } },
      senders: { include: { sender: true } },
    },
  });

  // Enroll leads from selected leadListId if provided
  if (body.leadListId) {
    const items = await prisma.leadListItem.findMany({
      where: { leadListId: body.leadListId },
      select: { leadId: true },
    });

    for (const item of items) {
      if (body.excludeAlreadyContacted ?? true) {
        const already = await prisma.campaignLead.findFirst({
          where: { leadId: item.leadId, campaign: { workspaceId: body.workspaceId } },
        });
        if (already) continue;
      }
      await prisma.campaignLead
        .create({
          data: {
            campaignId: campaign.id,
            leadId: item.leadId,
            status: "QUEUED",
            currentStepIndex: 0,
          },
        })
        .catch(() => undefined);
    }
  }

  return NextResponse.json({ campaign }, { status: 201 });
}
