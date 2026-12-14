import { NextRequest, NextResponse } from "next/server";
import { runCampaignBatch } from "@/lib/campaignEngine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let batchSize = 10;
  try {
    const body = (await req.json()) as { batchSize?: number };
    if (typeof body.batchSize === "number" && body.batchSize > 0 && body.batchSize <= 50) {
      batchSize = body.batchSize;
    }
  } catch {
    // Empty body is fine
  }

  const summary = await runCampaignBatch(id, batchSize);
  return NextResponse.json({ summary });
}
