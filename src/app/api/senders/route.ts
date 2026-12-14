import { NextRequest, NextResponse } from "next/server";
import { ensureFreshDailyQuota } from "@/lib/campaignEngine";
import { prisma } from "@/lib/prisma";

const AVATAR_COLORS = ["#4f46e5", "#0d9488", "#d97706", "#7c3aed", "#db2777", "#2563eb"];

export async function GET(req: NextRequest) {
  const workspaceId = new URL(req.url).searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const rawSenders = await prisma.senderAccount.findMany({
    where: { workspaceId },
    include: {
      _count: { select: { campaigns: true, conversations: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const senders = await Promise.all(
    rawSenders.map(async (s) => {
      const fresh = await ensureFreshDailyQuota(s);
      return { ...fresh, _count: s._count };
    }),
  );

  return NextResponse.json({ senders });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    name?: string;
    headline?: string;
    email?: string;
    linkedinUrl?: string;
    adapterType?: string;
    adapterConfig?: string;
    proxyLabel?: string;
    timezone?: string;
    workHoursStart?: number;
    workHoursEnd?: number;
    dailyConnectionLimit?: number;
    dailyMessageLimit?: number;
    dailyInmailLimit?: number;
    dailyViewLimit?: number;
  };

  if (!body.workspaceId || !body.name?.trim()) {
    return NextResponse.json(
      { error: "workspaceId and sender name are required" },
      { status: 400 },
    );
  }

  const name = body.name.trim();
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const sender = await prisma.senderAccount.create({
    data: {
      workspaceId: body.workspaceId,
      name,
      headline: body.headline?.trim() || "",
      email: body.email?.trim() || null,
      linkedinUrl: body.linkedinUrl?.trim() || "",
      avatarInitials: initials || "SA",
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      status: "ACTIVE",
      adapterType: body.adapterType || "SANDBOX",
      adapterConfig: body.adapterConfig || "{}",
      proxyLabel: body.proxyLabel?.trim() || null,
      timezone: body.timezone || "America/New_York",
      workHoursStart: body.workHoursStart ?? 9,
      workHoursEnd: body.workHoursEnd ?? 17,
      dailyConnectionLimit: body.dailyConnectionLimit ?? 25,
      dailyMessageLimit: body.dailyMessageLimit ?? 50,
      dailyInmailLimit: body.dailyInmailLimit ?? 15,
      dailyViewLimit: body.dailyViewLimit ?? 60,
      lastResetDate: new Date().toISOString().slice(0, 10),
    },
  });

  return NextResponse.json({ sender }, { status: 201 });
}
