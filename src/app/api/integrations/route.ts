import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const workspaceId = new URL(req.url).searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const integrations = await prisma.integrationConfig.findMany({
    where: { workspaceId },
    orderBy: { provider: "asc" },
  });

  return NextResponse.json({ integrations });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    provider?: string;
    name?: string;
    isEnabled?: boolean;
    configJson?: string;
  };

  if (!body.workspaceId || !body.provider) {
    return NextResponse.json(
      { error: "workspaceId and provider are required" },
      { status: 400 },
    );
  }

  const integration = await prisma.integrationConfig.upsert({
    where: {
      workspaceId_provider: {
        workspaceId: body.workspaceId,
        provider: body.provider,
      },
    },
    update: {
      ...(body.isEnabled !== undefined ? { isEnabled: body.isEnabled } : {}),
      ...(body.configJson !== undefined ? { configJson: body.configJson } : {}),
      lastSyncedAt: new Date(),
    },
    create: {
      workspaceId: body.workspaceId,
      provider: body.provider,
      name: body.name || body.provider,
      isEnabled: body.isEnabled ?? true,
      configJson: body.configJson || "{}",
      lastSyncedAt: new Date(),
    },
  });

  return NextResponse.json({ integration });
}
