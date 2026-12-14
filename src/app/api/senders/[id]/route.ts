import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    status?: string;
    headline?: string;
    proxyLabel?: string | null;
    timezone?: string;
    workHoursStart?: number;
    workHoursEnd?: number;
    dailyConnectionLimit?: number;
    dailyMessageLimit?: number;
    dailyInmailLimit?: number;
    dailyViewLimit?: number;
    adapterType?: string;
    adapterConfig?: string;
    resetDailyQuota?: boolean;
  };

  const sender = await prisma.senderAccount.update({
    where: { id },
    data: {
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.headline !== undefined ? { headline: body.headline } : {}),
      ...(body.proxyLabel !== undefined ? { proxyLabel: body.proxyLabel } : {}),
      ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
      ...(body.workHoursStart !== undefined ? { workHoursStart: body.workHoursStart } : {}),
      ...(body.workHoursEnd !== undefined ? { workHoursEnd: body.workHoursEnd } : {}),
      ...(body.dailyConnectionLimit !== undefined
        ? { dailyConnectionLimit: body.dailyConnectionLimit }
        : {}),
      ...(body.dailyMessageLimit !== undefined
        ? { dailyMessageLimit: body.dailyMessageLimit }
        : {}),
      ...(body.dailyInmailLimit !== undefined
        ? { dailyInmailLimit: body.dailyInmailLimit }
        : {}),
      ...(body.dailyViewLimit !== undefined ? { dailyViewLimit: body.dailyViewLimit } : {}),
      ...(body.adapterType !== undefined ? { adapterType: body.adapterType } : {}),
      ...(body.adapterConfig !== undefined ? { adapterConfig: body.adapterConfig } : {}),
      ...(body.resetDailyQuota
        ? {
            todayConnections: 0,
            todayMessages: 0,
            todayInmails: 0,
            todayViews: 0,
            lastResetDate: new Date().toISOString().slice(0, 10),
          }
        : {}),
    },
  });

  return NextResponse.json({ sender });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  await prisma.senderAccount.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
