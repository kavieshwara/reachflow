import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchWorkspaceWebhookEvent } from "@/lib/webhooks";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const endpoint = await prisma.webhookEndpoint.findUnique({ where: { id } });
  if (!endpoint) {
    return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
  }

  await dispatchWorkspaceWebhookEvent(endpoint.workspaceId, "lead.interested", {
    test: true,
    leadName: "Test Prospect",
    company: "Example Corp",
    email: "test@example.com",
  });

  const latest = await prisma.webhookDelivery.findFirst({
    where: { webhookId: endpoint.id },
    orderBy: { deliveredAt: "desc" },
  });

  return NextResponse.json({ delivery: latest });
}
