import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      leadList: { select: { id: true, name: true } },
      senders: { include: { sender: true } },
      steps: { orderBy: { orderIndex: "asc" } },
      enrollments: {
        include: {
          lead: true,
          assignedSender: {
            select: { id: true, name: true, avatarInitials: true, avatarColor: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  return NextResponse.json({ campaign });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    name?: string;
    description?: string;
    status?: string;
    rotationMode?: string;
    stopOnReply?: boolean;
    excludeAlreadyContacted?: boolean;
    leadListId?: string | null;
    enrollListId?: string;
    senderIds?: string[];
    steps?: Array<{
      stepType: string;
      title: string;
      delayHours?: number;
      conditionType?: string | null;
      bodyTemplate?: string | null;
      variantBTemplate?: string | null;
      abSplitPercent?: number;
      webhookUrl?: string | null;
    }>;
  };

  if (body.senderIds) {
    await prisma.campaignSender.deleteMany({ where: { campaignId: id } });
    if (body.senderIds.length > 0) {
      await prisma.campaignSender.createMany({
        data: body.senderIds.map((senderId) => ({ campaignId: id, senderId })),
      });
    }
  }

  if (body.steps) {
    await prisma.campaignStep.deleteMany({ where: { campaignId: id } });
    if (body.steps.length > 0) {
      await prisma.campaignStep.createMany({
        data: body.steps.map((s, idx) => ({
          campaignId: id,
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
      });
    }
  }

  if (body.enrollListId) {
    const items = await prisma.leadListItem.findMany({
      where: { leadListId: body.enrollListId },
      select: { leadId: true },
    });
    for (const item of items) {
      await prisma.campaignLead
        .create({
          data: { campaignId: id, leadId: item.leadId, status: "QUEUED", currentStepIndex: 0 },
        })
        .catch(() => undefined);
    }
  }

  const campaign = await prisma.campaign.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.rotationMode !== undefined ? { rotationMode: body.rotationMode } : {}),
      ...(body.stopOnReply !== undefined ? { stopOnReply: body.stopOnReply } : {}),
      ...(body.excludeAlreadyContacted !== undefined
        ? { excludeAlreadyContacted: body.excludeAlreadyContacted }
        : {}),
      ...(body.leadListId !== undefined ? { leadListId: body.leadListId } : {}),
    },
    include: {
      steps: { orderBy: { orderIndex: "asc" } },
      senders: { include: { sender: true } },
      enrollments: { include: { lead: true, assignedSender: true } },
    },
  });

  return NextResponse.json({ campaign });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  await prisma.campaign.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
