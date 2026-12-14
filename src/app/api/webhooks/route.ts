import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const workspaceId = new URL(req.url).searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const webhooks = await prisma.webhookEndpoint.findMany({
    where: { workspaceId },
    include: {
      deliveries: { orderBy: { deliveredAt: "desc" }, take: 5 },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ webhooks });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    name?: string;
    url?: string;
    events?: string[];
  };
  if (!body.workspaceId || !body.name?.trim() || !body.url?.trim()) {
    return NextResponse.json(
      { error: "workspaceId, name, and url are required" },
      { status: 400 },
    );
  }

  const secret = `whsec_${crypto.randomBytes(12).toString("hex")}`;
  const webhook = await prisma.webhookEndpoint.create({
    data: {
      workspaceId: body.workspaceId,
      name: body.name.trim(),
      url: body.url.trim(),
      secret,
      events: JSON.stringify(
        body.events?.length ? body.events : ["lead.replied", "lead.interested"],
      ),
      isActive: true,
    },
    include: { deliveries: true },
  });

  return NextResponse.json({ webhook }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  await prisma.webhookEndpoint.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
