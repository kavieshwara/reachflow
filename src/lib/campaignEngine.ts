import { Prisma, SenderAccount } from "@prisma/client";
import { getSenderAdapter } from "./adapters/registry";
import { prisma } from "./prisma";
import { classifyReplySentiment, renderTemplate } from "./sentiment";
import { dispatchWorkspaceWebhookEvent } from "./webhooks";

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Reset daily usage counters if the sender's lastResetDate is not today. */
export async function ensureFreshDailyQuota(sender: SenderAccount): Promise<SenderAccount> {
  const today = todayDateKey();
  if (sender.lastResetDate === today) return sender;
  return prisma.senderAccount.update({
    where: { id: sender.id },
    data: {
      todayConnections: 0,
      todayMessages: 0,
      todayInmails: 0,
      todayViews: 0,
      lastResetDate: today,
    },
  });
}

function hasQuotaForStep(sender: SenderAccount, stepType: string): boolean {
  if (sender.status !== "ACTIVE") return false;
  switch (stepType) {
    case "CONNECTION_REQUEST":
      return sender.todayConnections < sender.dailyConnectionLimit;
    case "MESSAGE":
      return sender.todayMessages < sender.dailyMessageLimit;
    case "INMAIL":
      return sender.todayInmails < sender.dailyInmailLimit;
    case "PROFILE_VIEW":
      return sender.todayViews < sender.dailyViewLimit;
    default:
      return true;
  }
}

function quotaIncrementForStep(stepType: string): Prisma.SenderAccountUpdateInput {
  switch (stepType) {
    case "CONNECTION_REQUEST":
      return { todayConnections: { increment: 1 } };
    case "MESSAGE":
      return { todayMessages: { increment: 1 } };
    case "INMAIL":
      return { todayInmails: { increment: 1 } };
    case "PROFILE_VIEW":
      return { todayViews: { increment: 1 } };
    default:
      return {};
  }
}

export async function recordInboundReply(params: {
  workspaceId: string;
  senderId: string;
  leadId: string;
  campaignId?: string | null;
  body: string;
  channel?: string;
}): Promise<{ conversationId: string; sentimentTag: string }> {
  const [sender, lead] = await Promise.all([
    prisma.senderAccount.findUniqueOrThrow({ where: { id: params.senderId } }),
    prisma.lead.findUniqueOrThrow({ where: { id: params.leadId } }),
  ]);

  const sentimentTag = classifyReplySentiment(params.body);
  const preview = params.body.trim().slice(0, 140);
  const now = new Date();

  const existingConv = await prisma.conversation.findUnique({
    where: { senderId_leadId: { senderId: sender.id, leadId: lead.id } },
  });

  const conversation = existingConv
    ? await prisma.conversation.update({
        where: { id: existingConv.id },
        data: {
          campaignId: existingConv.campaignId ?? params.campaignId ?? null,
          sentimentTag: existingConv.sentimentTag === "UNSET" ? sentimentTag : sentimentTag,
          unreadCount: { increment: 1 },
          needsReply: sentimentTag !== "NOT_INTERESTED" && sentimentTag !== "OOO",
          status: "OPEN",
          lastMessageAt: now,
          lastMessagePreview: preview,
        },
      })
    : await prisma.conversation.create({
        data: {
          workspaceId: params.workspaceId,
          senderId: sender.id,
          leadId: lead.id,
          campaignId: params.campaignId ?? null,
          isCampaignThread: Boolean(params.campaignId),
          sentimentTag,
          unreadCount: 1,
          needsReply: sentimentTag !== "NOT_INTERESTED" && sentimentTag !== "OOO",
          lastMessageAt: now,
          lastMessagePreview: preview,
        },
      });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      direction: "INBOUND",
      channel: params.channel ?? "LINKEDIN_DM",
      body: params.body,
      senderName: lead.fullName,
      sentAt: now,
    },
  });

  await prisma.outreachEvent.create({
    data: {
      workspaceId: params.workspaceId,
      campaignId: params.campaignId ?? null,
      senderId: sender.id,
      leadId: lead.id,
      eventType: params.channel === "INMAIL" ? "INMAIL_REPLIED" : "MESSAGE_REPLIED",
      metadata: JSON.stringify({ sentimentTag }),
      occurredAt: now,
    },
  });

  if (sentimentTag === "INTERESTED") {
    await prisma.outreachEvent.create({
      data: {
        workspaceId: params.workspaceId,
        campaignId: params.campaignId ?? null,
        senderId: sender.id,
        leadId: lead.id,
        eventType: "LEAD_INTERESTED",
        metadata: JSON.stringify({ autoTagged: true }),
        occurredAt: now,
      },
    });
  }

  // Stop campaign progression if stopOnReply is enabled
  if (params.campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: params.campaignId } });
    if (campaign?.stopOnReply) {
      await prisma.campaignLead.updateMany({
        where: { campaignId: params.campaignId, leadId: lead.id },
        data: { status: "REPLIED", lastActionAt: now, nextRunAt: null },
      });
    }
  }

  await dispatchWorkspaceWebhookEvent(params.workspaceId, "lead.replied", {
    leadId: lead.id,
    leadName: lead.fullName,
    senderId: sender.id,
    senderName: sender.name,
    campaignId: params.campaignId ?? null,
    sentimentTag,
    body: params.body,
  });

  if (sentimentTag === "INTERESTED") {
    await dispatchWorkspaceWebhookEvent(params.workspaceId, "lead.interested", {
      leadId: lead.id,
      leadName: lead.fullName,
      company: lead.company,
      email: lead.email,
      senderId: sender.id,
      campaignId: params.campaignId ?? null,
    });
  }

  return { conversationId: conversation.id, sentimentTag };
}

export interface CampaignTickSummary {
  campaignId: string;
  processed: number;
  succeeded: number;
  skippedQuota: number;
  completed: number;
  simulatedReplies: number;
  logs: Array<{ leadName: string; stepTitle: string; senderName: string; result: string }>;
}

/**
 * Execute one batch of queued/ready campaign steps across pooled senders with rotation.
 */
export async function runCampaignBatch(
  campaignId: string,
  batchSize = 10,
): Promise<CampaignTickSummary> {
  const campaign = await prisma.campaign.findUniqueOrThrow({
    where: { id: campaignId },
    include: {
      steps: { orderBy: { orderIndex: "asc" } },
      senders: { include: { sender: true } },
    },
  });

  if (campaign.steps.length === 0 || campaign.senders.length === 0) {
    return {
      campaignId,
      processed: 0,
      succeeded: 0,
      skippedQuota: 0,
      completed: 0,
      simulatedReplies: 0,
      logs: [],
    };
  }

  // Refresh daily quotas on all campaign senders
  const refreshedSenders = await Promise.all(
    campaign.senders.map(async (cs) => ({
      campaignSender: cs,
      sender: await ensureFreshDailyQuota(cs.sender),
    })),
  );

  const enrollments = await prisma.campaignLead.findMany({
    where: {
      campaignId,
      status: { in: ["QUEUED", "IN_PROGRESS", "WAITING_DELAY"] },
    },
    include: { lead: true },
    orderBy: { updatedAt: "asc" },
    take: batchSize,
  });

  const summary: CampaignTickSummary = {
    campaignId,
    processed: 0,
    succeeded: 0,
    skippedQuota: 0,
    completed: 0,
    simulatedReplies: 0,
    logs: [],
  };

  let rrCursor = 0;

  for (const enrollment of enrollments) {
    summary.processed += 1;
    const step = campaign.steps[enrollment.currentStepIndex];

    if (!step) {
      await prisma.campaignLead.update({
        where: { id: enrollment.id },
        data: { status: "COMPLETED", nextRunAt: null },
      });
      summary.completed += 1;
      continue;
    }

    // Handle DELAY step immediately when ticked manually or ready
    if (step.stepType === "DELAY") {
      const nextIdx = enrollment.currentStepIndex + 1;
      const done = nextIdx >= campaign.steps.length;
      await prisma.campaignLead.update({
        where: { id: enrollment.id },
        data: {
          currentStepIndex: nextIdx,
          status: done ? "COMPLETED" : "IN_PROGRESS",
          lastActionAt: new Date(),
          nextRunAt: done ? null : new Date(Date.now() + step.delayHours * 3600_000),
        },
      });
      if (done) summary.completed += 1;
      summary.succeeded += 1;
      summary.logs.push({
        leadName: enrollment.lead.fullName,
        stepTitle: step.title,
        senderName: "Scheduler",
        result: `Delay (${step.delayHours}h) advanced`,
      });
      continue;
    }

    // Handle CONDITION step
    if (step.stepType === "CONDITION") {
      const lead = enrollment.lead;
      const passed =
        step.conditionType === "IF_CONNECTED"
          ? lead.connectionStatus === "CONNECTED"
          : step.conditionType === "IF_REPLIED"
            ? enrollment.status === "REPLIED"
            : true;

      if (!passed) {
        await prisma.campaignLead.update({
          where: { id: enrollment.id },
          data: { status: "STOPPED", lastActionAt: new Date(), nextRunAt: null },
        });
        summary.logs.push({
          leadName: lead.fullName,
          stepTitle: step.title,
          senderName: "Rule Engine",
          result: `Condition ${step.conditionType ?? "CHECK"} not met -> stopped`,
        });
        continue;
      }

      const nextIdx = enrollment.currentStepIndex + 1;
      const done = nextIdx >= campaign.steps.length;
      await prisma.campaignLead.update({
        where: { id: enrollment.id },
        data: {
          currentStepIndex: nextIdx,
          status: done ? "COMPLETED" : "IN_PROGRESS",
          lastActionAt: new Date(),
        },
      });
      if (done) summary.completed += 1;
      summary.succeeded += 1;
      summary.logs.push({
        leadName: lead.fullName,
        stepTitle: step.title,
        senderName: "Rule Engine",
        result: `Condition ${step.conditionType ?? "CHECK"} passed`,
      });
      continue;
    }

    // Handle standalone WEBHOOK step
    if (step.stepType === "WEBHOOK") {
      if (step.webhookUrl) {
        await fetch(step.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campaignId: campaign.id,
            campaignName: campaign.name,
            stepTitle: step.title,
            lead: enrollment.lead,
          }),
        }).catch(() => undefined);
      }
      const nextIdx = enrollment.currentStepIndex + 1;
      const done = nextIdx >= campaign.steps.length;
      await prisma.campaignLead.update({
        where: { id: enrollment.id },
        data: {
          currentStepIndex: nextIdx,
          status: done ? "COMPLETED" : "IN_PROGRESS",
          lastActionAt: new Date(),
        },
      });
      await prisma.campaignStep.update({
        where: { id: step.id },
        data: { statsSent: { increment: 1 } },
      });
      await prisma.outreachEvent.create({
        data: {
          workspaceId: campaign.workspaceId,
          campaignId: campaign.id,
          leadId: enrollment.leadId,
          stepId: step.id,
          eventType: "WEBHOOK_SENT",
        },
      });
      if (done) summary.completed += 1;
      summary.succeeded += 1;
      summary.logs.push({
        leadName: enrollment.lead.fullName,
        stepTitle: step.title,
        senderName: "Webhook",
        result: "Webhook triggered",
      });
      continue;
    }

    // Select sender: sticky if already assigned, otherwise rotate among eligible senders
    let selectedEntry = enrollment.assignedSenderId
      ? refreshedSenders.find((entry) => entry.sender.id === enrollment.assignedSenderId)
      : undefined;

    if (!selectedEntry || !hasQuotaForStep(selectedEntry.sender, step.stepType)) {
      const eligible = refreshedSenders.filter((entry) =>
        hasQuotaForStep(entry.sender, step.stepType),
      );
      if (eligible.length === 0) {
        summary.skippedQuota += 1;
        summary.logs.push({
          leadName: enrollment.lead.fullName,
          stepTitle: step.title,
          senderName: "Pool Exhausted",
          result: "Skipped (daily quota reached on all active senders)",
        });
        continue;
      }

      if (campaign.rotationMode === "LEAST_USED") {
        eligible.sort(
          (a, b) => a.campaignSender.assignedCount - b.campaignSender.assignedCount,
        );
        selectedEntry = eligible[0];
      } else {
        selectedEntry = eligible[rrCursor % eligible.length];
        rrCursor += 1;
      }
    }

    const sender = selectedEntry.sender;

    // A/B variant selection
    const hasVariantB = Boolean(step.variantBTemplate && step.variantBTemplate.trim().length > 0);
    const chosenVariant: "A" | "B" =
      enrollment.chosenVariant === "B" && hasVariantB
        ? "B"
        : enrollment.chosenVariant === "A"
          ? "A"
          : hasVariantB && Math.random() * 100 >= step.abSplitPercent
            ? "B"
            : "A";

    const rawTemplate = chosenVariant === "B" ? step.variantBTemplate : step.bodyTemplate;
    const renderedBody = renderTemplate(rawTemplate, enrollment.lead);

    const adapter = getSenderAdapter(sender.adapterType);
    const actionResult = await adapter.execute({
      actionType: step.stepType as
        | "PROFILE_VIEW"
        | "CONNECTION_REQUEST"
        | "MESSAGE"
        | "INMAIL",
      sender: {
        id: sender.id,
        name: sender.name,
        linkedinUrl: sender.linkedinUrl,
        adapterType: sender.adapterType,
        adapterConfig: sender.adapterConfig,
      },
      lead: {
        id: enrollment.lead.id,
        fullName: enrollment.lead.fullName,
        firstName: enrollment.lead.firstName,
        company: enrollment.lead.company,
        linkedinUrl: enrollment.lead.linkedinUrl,
        email: enrollment.lead.email,
      },
      campaignId: campaign.id,
      body: renderedBody,
    });

    if (!actionResult.ok) {
      await prisma.campaignLead.update({
        where: { id: enrollment.id },
        data: {
          status: "FAILED",
          errorMessage: actionResult.error ?? "Adapter execution failed",
          lastActionAt: new Date(),
        },
      });
      summary.logs.push({
        leadName: enrollment.lead.fullName,
        stepTitle: step.title,
        senderName: sender.name,
        result: `Failed: ${actionResult.error ?? "Unknown error"}`,
      });
      continue;
    }

    // Update sender daily quota & local cached copy
    const quotaUpdate = quotaIncrementForStep(step.stepType);
    selectedEntry.sender = await prisma.senderAccount.update({
      where: { id: sender.id },
      data: quotaUpdate,
    });

    if (!enrollment.assignedSenderId) {
      await prisma.campaignSender.update({
        where: { id: selectedEntry.campaignSender.id },
        data: { assignedCount: { increment: 1 } },
      });
      selectedEntry.campaignSender.assignedCount += 1;
    }

    // Record step stats
    await prisma.campaignStep.update({
      where: { id: step.id },
      data: {
        statsSent: { increment: 1 },
        ...(chosenVariant === "A"
          ? { statsVariantASent: { increment: 1 } }
          : { statsVariantBSent: { increment: 1 } }),
      },
    });

    const now = new Date();
    const eventType =
      step.stepType === "CONNECTION_REQUEST"
        ? "CONNECTION_SENT"
        : step.stepType === "MESSAGE"
          ? "MESSAGE_SENT"
          : step.stepType === "INMAIL"
            ? "INMAIL_SENT"
            : "PROFILE_VIEW";

    await prisma.outreachEvent.create({
      data: {
        workspaceId: campaign.workspaceId,
        campaignId: campaign.id,
        senderId: sender.id,
        leadId: enrollment.leadId,
        stepId: step.id,
        eventType,
        variant: chosenVariant,
        metadata: JSON.stringify(actionResult.metadata ?? {}),
        occurredAt: now,
      },
    });

    // Record outbound conversation message if body exists
    if (
      renderedBody &&
      (step.stepType === "CONNECTION_REQUEST" ||
        step.stepType === "MESSAGE" ||
        step.stepType === "INMAIL")
    ) {
      const channel =
        step.stepType === "CONNECTION_REQUEST"
          ? "CONNECTION_NOTE"
          : step.stepType === "INMAIL"
            ? "INMAIL"
            : "LINKEDIN_DM";

      const conv = await prisma.conversation.upsert({
        where: { senderId_leadId: { senderId: sender.id, leadId: enrollment.leadId } },
        update: {
          campaignId: campaign.id,
          isCampaignThread: true,
          lastMessageAt: now,
          lastMessagePreview: renderedBody.slice(0, 140),
          needsReply: false,
        },
        create: {
          workspaceId: campaign.workspaceId,
          senderId: sender.id,
          leadId: enrollment.leadId,
          campaignId: campaign.id,
          isCampaignThread: true,
          sentimentTag: "UNSET",
          lastMessageAt: now,
          lastMessagePreview: renderedBody.slice(0, 140),
        },
      });

      await prisma.message.create({
        data: {
          conversationId: conv.id,
          direction: "OUTBOUND",
          channel,
          body: renderedBody,
          senderName: sender.name,
          deliveredByAdapter: actionResult.adapterName,
          sentAt: now,
        },
      });
    }

    // Handle simulated connection acceptance
    if (step.stepType === "CONNECTION_REQUEST") {
      await prisma.lead.update({
        where: { id: enrollment.leadId },
        data: {
          connectionStatus: actionResult.simulatedAccepted ? "CONNECTED" : "PENDING",
        },
      });
      if (actionResult.simulatedAccepted) {
        await prisma.outreachEvent.create({
          data: {
            workspaceId: campaign.workspaceId,
            campaignId: campaign.id,
            senderId: sender.id,
            leadId: enrollment.leadId,
            stepId: step.id,
            eventType: "CONNECTION_ACCEPTED",
            variant: chosenVariant,
            occurredAt: now,
          },
        });
        await dispatchWorkspaceWebhookEvent(campaign.workspaceId, "connection.accepted", {
          leadId: enrollment.leadId,
          leadName: enrollment.lead.fullName,
          senderId: sender.id,
          senderName: sender.name,
          campaignId: campaign.id,
        });
      }
    }

    await dispatchWorkspaceWebhookEvent(campaign.workspaceId, "message.sent", {
      stepType: step.stepType,
      leadId: enrollment.leadId,
      senderId: sender.id,
      campaignId: campaign.id,
      variant: chosenVariant,
    });

    // Advance enrollment step
    const nextIdx = enrollment.currentStepIndex + 1;
    const isFinished = nextIdx >= campaign.steps.length;

    await prisma.campaignLead.update({
      where: { id: enrollment.id },
      data: {
        assignedSenderId: sender.id,
        chosenVariant,
        currentStepIndex: nextIdx,
        status: isFinished ? "COMPLETED" : "IN_PROGRESS",
        lastActionAt: now,
        errorMessage: null,
      },
    });

    // Handle simulated reply in Sandbox mode
    if (actionResult.simulatedReply) {
      await recordInboundReply({
        workspaceId: campaign.workspaceId,
        senderId: sender.id,
        leadId: enrollment.leadId,
        campaignId: campaign.id,
        body: actionResult.simulatedReply,
        channel: step.stepType === "INMAIL" ? "INMAIL" : "LINKEDIN_DM",
      });
      await prisma.campaignStep.update({
        where: { id: step.id },
        data:
          chosenVariant === "A"
            ? { statsVariantAReplies: { increment: 1 } }
            : { statsVariantBReplies: { increment: 1 } },
      });
      summary.simulatedReplies += 1;
    }

    if (isFinished) summary.completed += 1;
    summary.succeeded += 1;
    summary.logs.push({
      leadName: enrollment.lead.fullName,
      stepTitle: step.title,
      senderName: sender.name,
      result: actionResult.simulatedReply
        ? `${step.stepType} (${chosenVariant}) sent + simulated reply`
        : actionResult.simulatedAccepted
          ? `${step.stepType} (${chosenVariant}) sent + accepted`
          : `${step.stepType} (${chosenVariant}) executed`,
    });
  }

  return summary;
}
