import { NextRequest, NextResponse } from "next/server";
import { getSenderAdapter } from "@/lib/adapters/registry";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const sender = await prisma.senderAccount.findUnique({ where: { id } });
  if (!sender) {
    return NextResponse.json({ error: "Sender not found" }, { status: 404 });
  }

  const adapter = getSenderAdapter(sender.adapterType);
  const check = await adapter.healthCheck(sender.adapterConfig);
  return NextResponse.json({ senderId: sender.id, adapterType: sender.adapterType, ...check });
}
