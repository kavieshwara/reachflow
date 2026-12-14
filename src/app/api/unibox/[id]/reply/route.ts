import { NextRequest, NextResponse } from "next/server";
import { getSenderAdapter } from "@/lib/adapters/registry";
import { prisma } from "@/lib/prisma";
import { renderTemplate } from "@/lib/sentiment";
import { dispatchWorkspaceWebhookEvent } from "@/lib/webhooks";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json()) as { message?: string; channel?: string };
  const text = body.message?.trim();
  if (!text) {
    return NextResponse.json({ error: "Reply message cannot be empty" }, { status: 400 });
  }

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: { sender: true, lead: true },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const rendered = renderTemplate(text, conversation.lead);
  const adapter = getSenderAdapter(conversation.sender.adapterType);
  const result = await adapter.execute({
    actionType: "REPLY",
    sender: {
      id: conversation.sender.id,
      name: conversation.sender.name,
      linkedinUrl: conversation.sender.linkedinUrl,
      adapterType: conversation.sender.adapterType,
      adapterConfig: conversation.sender.adapterConfig,
    },
    lead: {
      id: conversation.lead.id,
      fullName: conversation.lead.fullName,
      firstName: conversation.lead.firstName,
      company: conversation.lead.company,
      linkedinUrl: conversation.lead.linkedinUrl,
      email: conversation.lead.email,
    },
    campaignId: conversation.campaignId ?? undefined,
    body: rendered,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Failed to deliver reply via sender adapter" },
      { status: 502 },
    );
  }

  const now = new Date();
  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "OUTBOUND",
      channel: body.channel || "LINKEDIN_DM",
      body: rendered,
      senderName: conversation.sender.name,
      deliveredByAdapter: result.adapterName,
      sentAt: now,
    },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      needsReply: false,
      unreadCount: 0,
      lastMessageAt: now,
      lastMessagePreview: rendered.slice(0, 140),
    },
  });

  await prisma.outreachEvent.create({
    data: {
      workspaceId: conversation.workspaceId,
      campaignId: conversation.campaignId,
      senderId: conversation.senderId,
      leadId: conversation.leadId,
      eventType: "MESSAGE_SENT",
      metadata: JSON.stringify({ via: "unibox", adapter: result.adapterName }),
      occurredAt: now,
    },
  });

  await dispatchWorkspaceWebhookEvent(conversation.workspaceId, "message.sent", {
    via: "unibox",
    conversationId: conversation.id,
    leadId: conversation.leadId,
    senderId: conversation.senderId,
    body: rendered,
  });

  return NextResponse.json({ message, adapter: result.adapterName }, { status: 201 });
}
