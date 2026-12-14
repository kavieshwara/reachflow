import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      sender: true,
      lead: true,
      campaign: { select: { id: true, name: true } },
      messages: { orderBy: { sentAt: "asc" } },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  if (conversation.unreadCount > 0) {
    await prisma.conversation.update({
      where: { id },
      data: { unreadCount: 0 },
    });
  }

  return NextResponse.json({ conversation: { ...conversation, unreadCount: 0 } });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    sentimentTag?: string;
    customTags?: string[];
    status?: string;
    needsReply?: boolean;
    internalNote?: string;
  };

  const conversation = await prisma.conversation.update({
    where: { id },
    data: {
      ...(body.sentimentTag !== undefined ? { sentimentTag: body.sentimentTag } : {}),
      ...(body.customTags !== undefined
        ? { customTags: JSON.stringify(body.customTags) }
        : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.needsReply !== undefined ? { needsReply: body.needsReply } : {}),
      ...(body.internalNote !== undefined ? { internalNote: body.internalNote } : {}),
    },
    include: {
      sender: true,
      lead: true,
      campaign: { select: { id: true, name: true } },
      messages: { orderBy: { sentAt: "asc" } },
    },
  });

  return NextResponse.json({ conversation });
}
