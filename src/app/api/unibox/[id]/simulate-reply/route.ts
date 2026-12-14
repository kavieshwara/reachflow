import { NextRequest, NextResponse } from "next/server";
import { recordInboundReply } from "@/lib/campaignEngine";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json()) as { text?: string };
  const text =
    body.text?.trim() ||
    "Yes, sounds interesting! Could you share pricing and a time for a quick call?";

  const conversation = await prisma.conversation.findUnique({ where: { id } });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const res = await recordInboundReply({
    workspaceId: conversation.workspaceId,
    senderId: conversation.senderId,
    leadId: conversation.leadId,
    campaignId: conversation.campaignId,
    body: text,
  });

  return NextResponse.json(res, { status: 201 });
}
