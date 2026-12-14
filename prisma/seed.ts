import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function daysAgo(days: number, hour = 10): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d;
}

async function main() {
  const existing = await prisma.workspace.count();
  if (existing > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  const todayKey = new Date().toISOString().slice(0, 10);

  // 1. Workspaces
  const mainWs = await prisma.workspace.create({
    data: {
      name: "Growth Studio HQ",
      slug: "growth-studio-hq",
      plan: "AGENCY",
      apiKey: "rf_live_9f82a1c4d7e3b601a4e8c92f10ab34cd",
    },
  });

  const clientWs = await prisma.workspace.create({
    data: {
      name: "Client: Acme Cloud",
      slug: "acme-cloud",
      plan: "GROWTH",
      apiKey: "rf_live_4410be29c7d1a883f2019b4c5e6d7a89",
    },
  });

  // 2. Workspace Members
  await prisma.workspaceMember.createMany({
    data: [
      {
        workspaceId: mainWs.id,
        name: "Aarav Mehta",
        email: "aarav@growthstudio.io",
        role: "OWNER",
        avatarColor: "#4f46e5",
      },
      {
        workspaceId: mainWs.id,
        name: "Elena Rostova",
        email: "elena@growthstudio.io",
        role: "INBOX_MANAGER",
        avatarColor: "#0891b2",
      },
      {
        workspaceId: clientWs.id,
        name: "Aarav Mehta",
        email: "aarav@growthstudio.io",
        role: "OWNER",
        avatarColor: "#4f46e5",
      },
    ],
  });

  // 3. Sender Accounts (Multi-sender pool)
  const sender1 = await prisma.senderAccount.create({
    data: {
      workspaceId: mainWs.id,
      name: "Aarav Mehta",
      headline: "Founder @ Growth Studio | Helping B2B SaaS Scale Pipeline",
      email: "aarav@growthstudio.io",
      linkedinUrl: "https://linkedin.com/in/aarav-mehta-demo",
      avatarInitials: "AM",
      avatarColor: "#4f46e5",
      status: "ACTIVE",
      adapterType: "SANDBOX",
      adapterConfig: JSON.stringify({ acceptRate: 0.68, replyRate: 0.36 }),
      proxyLabel: "US-East Residential #04",
      timezone: "America/New_York",
      workHoursStart: 9,
      workHoursEnd: 17,
      dailyConnectionLimit: 25,
      dailyMessageLimit: 50,
      dailyInmailLimit: 15,
      dailyViewLimit: 60,
      todayConnections: 14,
      todayMessages: 28,
      todayInmails: 4,
      todayViews: 32,
      lastResetDate: todayKey,
    },
  });

  const sender2 = await prisma.senderAccount.create({
    data: {
      workspaceId: mainWs.id,
      name: "Maya Lin",
      headline: "VP Partnerships | B2B Outbound Systems",
      email: "maya@growthstudio.io",
      linkedinUrl: "https://linkedin.com/in/maya-lin-demo",
      avatarInitials: "ML",
      avatarColor: "#0d9488",
      status: "ACTIVE",
      adapterType: "SANDBOX",
      adapterConfig: JSON.stringify({ acceptRate: 0.72, replyRate: 0.4 }),
      proxyLabel: "US-West Residential #11",
      timezone: "America/Los_Angeles",
      workHoursStart: 8,
      workHoursEnd: 17,
      dailyConnectionLimit: 25,
      dailyMessageLimit: 50,
      dailyInmailLimit: 15,
      dailyViewLimit: 60,
      todayConnections: 19,
      todayMessages: 22,
      todayInmails: 2,
      todayViews: 41,
      lastResetDate: todayKey,
    },
  });

  const sender3 = await prisma.senderAccount.create({
    data: {
      workspaceId: mainWs.id,
      name: "Lucas Vance",
      headline: "Head of Revenue Operations",
      email: "lucas@growthstudio.io",
      linkedinUrl: "https://linkedin.com/in/lucas-vance-demo",
      avatarInitials: "LV",
      avatarColor: "#d97706",
      status: "WARMING_UP",
      adapterType: "SANDBOX",
      adapterConfig: JSON.stringify({ acceptRate: 0.6, replyRate: 0.3 }),
      proxyLabel: "EU-London Residential #02",
      timezone: "Europe/London",
      workHoursStart: 9,
      workHoursEnd: 18,
      dailyConnectionLimit: 15,
      dailyMessageLimit: 30,
      dailyInmailLimit: 10,
      dailyViewLimit: 40,
      todayConnections: 7,
      todayMessages: 11,
      todayInmails: 0,
      todayViews: 15,
      lastResetDate: todayKey,
    },
  });

  const clientSender = await prisma.senderAccount.create({
    data: {
      workspaceId: clientWs.id,
      name: "Jordan Blake",
      headline: "Enterprise AE @ Acme Cloud",
      email: "jordan@acmecloud.io",
      linkedinUrl: "https://linkedin.com/in/jordan-blake-demo",
      avatarInitials: "JB",
      avatarColor: "#7c3aed",
      status: "ACTIVE",
      adapterType: "SANDBOX",
      adapterConfig: JSON.stringify({ acceptRate: 0.65, replyRate: 0.35 }),
      proxyLabel: "US-Central Residential #07",
      timezone: "America/Chicago",
      lastResetDate: todayKey,
    },
  });

  // 4. Lead Lists
  const foundersList = await prisma.leadList.create({
    data: {
      workspaceId: mainWs.id,
      name: "Series A SaaS Founders (US)",
      source: "SALES_NAV",
      description: "Founders & CEOs at 15-120 employee B2B SaaS startups",
    },
  });

  const revopsList = await prisma.leadList.create({
    data: {
      workspaceId: mainWs.id,
      name: "VP RevOps & Growth Leaders",
      source: "CLAY",
      description: "Enriched via Clay + intent signals",
    },
  });

  const clientList = await prisma.leadList.create({
    data: {
      workspaceId: clientWs.id,
      name: "Cloud Infrastructure CTOs",
      source: "CSV",
      description: "Imported target accounts for Q4",
    },
  });

  // 5. Leads
  const leadInputs = [
    {
      firstName: "Sophia",
      lastName: "Chen",
      email: "sophia@vergeai.io",
      company: "VergeAI",
      title: "Co-Founder & CEO",
      location: "San Francisco, CA",
      linkedinUrl: "https://linkedin.com/in/sophia-chen-verge",
      connectionStatus: "CONNECTED",
      tags: ["ICP", "AI", "Hot"],
      customFields: { icebreaker: "Saw VergeAI's Series A announcement!" },
      listId: foundersList.id,
    },
    {
      firstName: "Marcus",
      lastName: "Thorne",
      email: "m.thorne@stackpulse.dev",
      company: "StackPulse",
      title: "Founder",
      location: "New York, NY",
      linkedinUrl: "https://linkedin.com/in/marcus-thorne-stackpulse",
      connectionStatus: "CONNECTED",
      tags: ["ICP", "DevTools"],
      customFields: { icebreaker: "Loved your breakdown on developer onboarding." },
      listId: foundersList.id,
    },
    {
      firstName: "Claire",
      lastName: "Dubois",
      email: "claire@metricflow.co",
      company: "MetricFlow",
      title: "Chief Executive Officer",
      location: "Austin, TX",
      linkedinUrl: "https://linkedin.com/in/claire-dubois-metricflow",
      connectionStatus: "CONNECTED",
      tags: ["Analytics", "SaaS"],
      customFields: { icebreaker: "Congrats on hitting 500 enterprise teams." },
      listId: foundersList.id,
    },
    {
      firstName: "Devon",
      lastName: "Brooks",
      email: "devon@kinetixops.com",
      company: "KinetixOps",
      title: "VP of Revenue Operations",
      location: "Chicago, IL",
      linkedinUrl: "https://linkedin.com/in/devon-brooks-kinetix",
      connectionStatus: "CONNECTED",
      tags: ["RevOps", "Mid-Market"],
      customFields: { icebreaker: "Noticed you're hiring 4 SDRs in Chicago." },
      listId: revopsList.id,
    },
    {
      firstName: "Hannah",
      lastName: "Kowalski",
      email: "hannah@orbitcrm.com",
      company: "OrbitCRM",
      title: "Head of Growth",
      location: "Boston, MA",
      linkedinUrl: "https://linkedin.com/in/hannah-kowalski-orbit",
      connectionStatus: "PENDING",
      tags: ["Growth", "PLG"],
      customFields: { icebreaker: "Big fan of OrbitCRM's PLG benchmark report." },
      listId: revopsList.id,
    },
    {
      firstName: "Liam",
      lastName: "O'Connor",
      email: "liam@northstarhq.io",
      company: "NorthstarHQ",
      title: "Co-Founder",
      location: "Seattle, WA",
      linkedinUrl: "https://linkedin.com/in/liam-oconnor-northstar",
      connectionStatus: "NOT_CONNECTED",
      tags: ["ICP"],
      customFields: { icebreaker: "Saw your talk at SaaStr last month." },
      listId: foundersList.id,
    },
    {
      firstName: "Priya",
      lastName: "Nair",
      email: "priya@luminaops.ai",
      company: "LuminaOps",
      title: "VP of Sales",
      location: "San Jose, CA",
      linkedinUrl: "https://linkedin.com/in/priya-nair-lumina",
      connectionStatus: "NOT_CONNECTED",
      tags: ["Sales", "AI"],
      customFields: { icebreaker: "Impressive launch on Product Hunt!" },
      listId: foundersList.id,
    },
    {
      firstName: "Noah",
      lastName: "Goldberg",
      email: "noah@relaycloud.net",
      company: "RelayCloud",
      title: "Director of Demand Gen",
      location: "Denver, CO",
      linkedinUrl: "https://linkedin.com/in/noah-goldberg-relay",
      connectionStatus: "CONNECTED",
      tags: ["DemandGen"],
      customFields: { icebreaker: "Liked your post on outbound attribution." },
      listId: revopsList.id,
    },
    {
      firstName: "Amara",
      lastName: "Okafor",
      email: "amara@finledger.io",
      company: "FinLedger",
      title: "Founder & CEO",
      location: "Atlanta, GA",
      linkedinUrl: "https://linkedin.com/in/amara-okafor-finledger",
      connectionStatus: "NOT_CONNECTED",
      tags: ["Fintech", "ICP"],
      customFields: { icebreaker: "Great podcast interview on fintech compliance." },
      listId: foundersList.id,
    },
    {
      firstName: "Ethan",
      lastName: "Park",
      email: "ethan@vectordata.co",
      company: "VectorData",
      title: "Head of Revenue",
      location: "Los Angeles, CA",
      linkedinUrl: "https://linkedin.com/in/ethan-park-vector",
      connectionStatus: "NOT_CONNECTED",
      tags: ["Data", "Outbound"],
      customFields: { icebreaker: "Saw VectorData expanded to EMEA." },
      listId: revopsList.id,
    },
  ];

  const createdLeads = [];
  for (const l of leadInputs) {
    const lead = await prisma.lead.create({
      data: {
        workspaceId: mainWs.id,
        firstName: l.firstName,
        lastName: l.lastName,
        fullName: `${l.firstName} ${l.lastName}`,
        email: l.email,
        company: l.company,
        title: l.title,
        location: l.location,
        linkedinUrl: l.linkedinUrl,
        connectionStatus: l.connectionStatus,
        tags: JSON.stringify(l.tags),
        customFields: JSON.stringify(l.customFields),
      },
    });
    await prisma.leadListItem.create({
      data: { leadListId: l.listId, leadId: lead.id },
    });
    createdLeads.push(lead);
  }

  const clientLead = await prisma.lead.create({
    data: {
      workspaceId: clientWs.id,
      firstName: "Victor",
      lastName: "Stone",
      fullName: "Victor Stone",
      email: "victor@skygrid.io",
      company: "SkyGrid",
      title: "CTO",
      location: "San Francisco, CA",
      linkedinUrl: "https://linkedin.com/in/victor-stone-skygrid",
      connectionStatus: "CONNECTED",
      tags: JSON.stringify(["Enterprise"]),
    },
  });
  await prisma.leadListItem.create({
    data: { leadListId: clientList.id, leadId: clientLead.id },
  });

  // 6. Campaigns & Multi-step Sequences
  const campaign1 = await prisma.campaign.create({
    data: {
      workspaceId: mainWs.id,
      name: "Q4 SaaS Founders Multi-Sender Outbound",
      description: "Rotates across Aarav & Maya with A/B tested connection notes and follow-ups.",
      status: "ACTIVE",
      leadListId: foundersList.id,
      rotationMode: "ROUND_ROBIN",
      excludeAlreadyContacted: true,
      stopOnReply: true,
    },
  });

  await prisma.campaignSender.createMany({
    data: [
      { campaignId: campaign1.id, senderId: sender1.id, assignedCount: 4 },
      { campaignId: campaign1.id, senderId: sender2.id, assignedCount: 3 },
    ],
  });

  const c1Step1 = await prisma.campaignStep.create({
    data: {
      campaignId: campaign1.id,
      orderIndex: 0,
      stepType: "PROFILE_VIEW",
      title: "Warm up: View LinkedIn profile",
      delayHours: 0,
      statsSent: 42,
      statsVariantASent: 42,
    },
  });

  const c1Step2 = await prisma.campaignStep.create({
    data: {
      campaignId: campaign1.id,
      orderIndex: 1,
      stepType: "CONNECTION_REQUEST",
      title: "Send Connection Request (A/B)",
      delayHours: 12,
      bodyTemplate:
        "Hey {{firstName}}, {{icebreaker}} Would love to connect and swap notes on scaling {{company}}.",
      variantBTemplate:
        "Hi {{firstName}} — following your work at {{company}} as {{title}}. Happy to connect!",
      abSplitPercent: 50,
      statsSent: 38,
      statsVariantASent: 20,
      statsVariantBSent: 18,
      statsVariantAReplies: 6,
      statsVariantBReplies: 4,
    },
  });

  await prisma.campaignStep.create({
    data: {
      campaignId: campaign1.id,
      orderIndex: 2,
      stepType: "DELAY",
      title: "Wait 48 hours after invite",
      delayHours: 48,
    },
  });

  await prisma.campaignStep.create({
    data: {
      campaignId: campaign1.id,
      orderIndex: 3,
      stepType: "CONDITION",
      title: "Check if connection accepted",
      conditionType: "IF_CONNECTED",
      delayHours: 0,
    },
  });

  const c1Step5 = await prisma.campaignStep.create({
    data: {
      campaignId: campaign1.id,
      orderIndex: 4,
      stepType: "MESSAGE",
      title: "Primary Value Follow-Up",
      delayHours: 24,
      bodyTemplate:
        "Thanks for connecting, {{firstName}}! Quick question: how is {{company}} currently coordinating multi-rep outbound on LinkedIn without hitting daily caps?",
      variantBTemplate:
        "Appreciate the connect {{firstName}}! Curious if {{company}}'s growth team is testing multi-sender LinkedIn rotation this quarter?",
      abSplitPercent: 50,
      statsSent: 24,
      statsVariantASent: 13,
      statsVariantBSent: 11,
      statsVariantAReplies: 5,
      statsVariantBReplies: 3,
    },
  });

  const campaign2 = await prisma.campaign.create({
    data: {
      workspaceId: mainWs.id,
      name: "RevOps & Clay Intent Sequence",
      description: "Targets Clay-enriched RevOps leaders with InMail fallback.",
      status: "ACTIVE",
      leadListId: revopsList.id,
      rotationMode: "LEAST_USED",
      excludeAlreadyContacted: true,
      stopOnReply: true,
    },
  });

  await prisma.campaignSender.createMany({
    data: [
      { campaignId: campaign2.id, senderId: sender2.id, assignedCount: 2 },
      { campaignId: campaign2.id, senderId: sender3.id, assignedCount: 2 },
    ],
  });

  const c2Step1 = await prisma.campaignStep.create({
    data: {
      campaignId: campaign2.id,
      orderIndex: 0,
      stepType: "CONNECTION_REQUEST",
      title: "Connect with RevOps Lead",
      bodyTemplate: "Hi {{firstName}}, {{icebreaker}} Let's connect!",
      statsSent: 18,
      statsVariantASent: 18,
    },
  });

  await prisma.campaignStep.create({
    data: {
      campaignId: campaign2.id,
      orderIndex: 1,
      stepType: "INMAIL",
      title: "Sales Navigator InMail Touch",
      bodyTemplate:
        "Hey {{firstName}}, saw your RevOps work at {{company}}. Built a unified inbox + rotation playbook that helped similar teams 3x reply volume—open to a quick look?",
      statsSent: 9,
      statsVariantASent: 9,
      statsVariantAReplies: 2,
    },
  });

  const clientCampaign = await prisma.campaign.create({
    data: {
      workspaceId: clientWs.id,
      name: "Enterprise Cloud CTO Outreach",
      description: "Targeted CTO outreach for Acme Cloud.",
      status: "ACTIVE",
      leadListId: clientList.id,
    },
  });

  await prisma.campaignSender.create({
    data: { campaignId: clientCampaign.id, senderId: clientSender.id, assignedCount: 1 },
  });

  await prisma.campaignStep.create({
    data: {
      campaignId: clientCampaign.id,
      orderIndex: 0,
      stepType: "MESSAGE",
      title: "CTO Intro Message",
      bodyTemplate: "Hi {{firstName}}, saw SkyGrid's infra scaling posts—would love to connect.",
      statsSent: 1,
      statsVariantASent: 1,
    },
  });

  // Enroll leads into Campaign 1 & 2 (leaving some QUEUED so user can immediately click "Run Next Batch"!)
  await prisma.campaignLead.createMany({
    data: [
      {
        campaignId: campaign1.id,
        leadId: createdLeads[0].id,
        assignedSenderId: sender1.id,
        currentStepIndex: 4,
        status: "REPLIED",
        chosenVariant: "A",
        lastActionAt: daysAgo(1),
      },
      {
        campaignId: campaign1.id,
        leadId: createdLeads[1].id,
        assignedSenderId: sender2.id,
        currentStepIndex: 4,
        status: "REPLIED",
        chosenVariant: "B",
        lastActionAt: daysAgo(2),
      },
      {
        campaignId: campaign1.id,
        leadId: createdLeads[2].id,
        assignedSenderId: sender1.id,
        currentStepIndex: 4,
        status: "REPLIED",
        chosenVariant: "A",
        lastActionAt: daysAgo(3),
      },
      {
        campaignId: campaign1.id,
        leadId: createdLeads[5].id,
        assignedSenderId: null,
        currentStepIndex: 0,
        status: "QUEUED",
      },
      {
        campaignId: campaign1.id,
        leadId: createdLeads[6].id,
        assignedSenderId: null,
        currentStepIndex: 0,
        status: "QUEUED",
      },
      {
        campaignId: campaign1.id,
        leadId: createdLeads[8].id,
        assignedSenderId: null,
        currentStepIndex: 0,
        status: "QUEUED",
      },
      {
        campaignId: campaign2.id,
        leadId: createdLeads[3].id,
        assignedSenderId: sender2.id,
        currentStepIndex: 1,
        status: "REPLIED",
        chosenVariant: "A",
        lastActionAt: daysAgo(1),
      },
      {
        campaignId: campaign2.id,
        leadId: createdLeads[4].id,
        assignedSenderId: sender3.id,
        currentStepIndex: 1,
        status: "IN_PROGRESS",
        chosenVariant: "A",
        lastActionAt: daysAgo(1),
      },
      {
        campaignId: campaign2.id,
        leadId: createdLeads[7].id,
        assignedSenderId: sender2.id,
        currentStepIndex: 1,
        status: "REPLIED",
        chosenVariant: "A",
        lastActionAt: daysAgo(2),
      },
      {
        campaignId: campaign2.id,
        leadId: createdLeads[9].id,
        assignedSenderId: null,
        currentStepIndex: 0,
        status: "QUEUED",
      },
    ],
  });

  // 7. 14 Days of Time-Series OutreachEvents for Dashboard Charts
  const eventRows: Array<{
    workspaceId: string;
    campaignId: string;
    senderId: string;
    leadId: string;
    stepId?: string;
    eventType: string;
    variant?: string;
    occurredAt: Date;
  }> = [];

  for (let d = 13; d >= 0; d--) {
    const connCount = 8 + ((13 - d) % 6);
    const acceptCount = Math.floor(connCount * 0.62);
    const msgCount = 10 + ((13 - d) % 7);
    const replyCount = Math.max(1, Math.floor(msgCount * 0.32));

    for (let i = 0; i < connCount; i++) {
      const useSender1 = i % 2 === 0;
      eventRows.push({
        workspaceId: mainWs.id,
        campaignId: i % 3 === 0 ? campaign2.id : campaign1.id,
        senderId: useSender1 ? sender1.id : sender2.id,
        leadId: createdLeads[i % createdLeads.length].id,
        stepId: i % 3 === 0 ? c2Step1.id : c1Step2.id,
        eventType: "CONNECTION_SENT",
        variant: i % 2 === 0 ? "A" : "B",
        occurredAt: daysAgo(d, 9 + (i % 7)),
      });
    }

    for (let i = 0; i < acceptCount; i++) {
      eventRows.push({
        workspaceId: mainWs.id,
        campaignId: campaign1.id,
        senderId: i % 2 === 0 ? sender1.id : sender2.id,
        leadId: createdLeads[i % createdLeads.length].id,
        stepId: c1Step2.id,
        eventType: "CONNECTION_ACCEPTED",
        variant: i % 2 === 0 ? "A" : "B",
        occurredAt: daysAgo(d, 11 + (i % 5)),
      });
    }

    for (let i = 0; i < msgCount; i++) {
      eventRows.push({
        workspaceId: mainWs.id,
        campaignId: i % 4 === 0 ? campaign2.id : campaign1.id,
        senderId: i % 3 === 0 ? sender3.id : i % 2 === 0 ? sender1.id : sender2.id,
        leadId: createdLeads[i % createdLeads.length].id,
        stepId: c1Step5.id,
        eventType: i % 7 === 0 ? "INMAIL_SENT" : "MESSAGE_SENT",
        variant: i % 2 === 0 ? "A" : "B",
        occurredAt: daysAgo(d, 13 + (i % 4)),
      });
    }

    for (let i = 0; i < replyCount; i++) {
      eventRows.push({
        workspaceId: mainWs.id,
        campaignId: campaign1.id,
        senderId: i % 2 === 0 ? sender1.id : sender2.id,
        leadId: createdLeads[i % createdLeads.length].id,
        stepId: c1Step5.id,
        eventType: "MESSAGE_REPLIED",
        variant: i % 2 === 0 ? "A" : "B",
        occurredAt: daysAgo(d, 15 + (i % 3)),
      });
      if (i === 0) {
        eventRows.push({
          workspaceId: mainWs.id,
          campaignId: campaign1.id,
          senderId: sender1.id,
          leadId: createdLeads[0].id,
          stepId: c1Step5.id,
          eventType: "LEAD_INTERESTED",
          occurredAt: daysAgo(d, 16),
        });
      }
    }

    // Profile views
    for (let i = 0; i < 6; i++) {
      eventRows.push({
        workspaceId: mainWs.id,
        campaignId: campaign1.id,
        senderId: i % 2 === 0 ? sender1.id : sender2.id,
        leadId: createdLeads[i % createdLeads.length].id,
        stepId: c1Step1.id,
        eventType: "PROFILE_VIEW",
        occurredAt: daysAgo(d, 8 + i),
      });
    }
  }

  await prisma.outreachEvent.createMany({ data: eventRows });

  // 8. Unibox Conversations & Messages
  const conv1 = await prisma.conversation.create({
    data: {
      workspaceId: mainWs.id,
      senderId: sender1.id,
      leadId: createdLeads[0].id,
      campaignId: campaign1.id,
      isCampaignThread: true,
      sentimentTag: "INTERESTED",
      customTags: JSON.stringify(["Series A", "Demo Requested"]),
      status: "OPEN",
      unreadCount: 1,
      needsReply: true,
      internalNote: "High priority! Send Cal.com link + case study.",
      lastMessageAt: daysAgo(0, 11),
      lastMessagePreview:
        "Yes, very interested! We have 6 SDRs hitting LinkedIn caps every week. Can we book a quick demo Thursday?",
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv1.id,
        direction: "OUTBOUND",
        channel: "CONNECTION_NOTE",
        body: "Hey Sophia, Saw VergeAI's Series A announcement! Would love to connect and swap notes on scaling VergeAI.",
        senderName: sender1.name,
        deliveredByAdapter: "SandboxSimulatorAdapter",
        sentAt: daysAgo(2, 10),
      },
      {
        conversationId: conv1.id,
        direction: "OUTBOUND",
        channel: "LINKEDIN_DM",
        body: "Thanks for connecting, Sophia! Quick question: how is VergeAI currently coordinating multi-rep outbound on LinkedIn without hitting daily caps?",
        senderName: sender1.name,
        deliveredByAdapter: "SandboxSimulatorAdapter",
        sentAt: daysAgo(1, 14),
      },
      {
        conversationId: conv1.id,
        direction: "INBOUND",
        channel: "LINKEDIN_DM",
        body: "Yes, very interested! We have 6 SDRs hitting LinkedIn caps every week. Can we book a quick demo Thursday?",
        senderName: createdLeads[0].fullName,
        sentAt: daysAgo(0, 11),
      },
    ],
  });

  const conv2 = await prisma.conversation.create({
    data: {
      workspaceId: mainWs.id,
      senderId: sender2.id,
      leadId: createdLeads[1].id,
      campaignId: campaign1.id,
      isCampaignThread: true,
      sentimentTag: "FOLLOW_UP",
      customTags: JSON.stringify(["Q1 Follow-up"]),
      status: "OPEN",
      unreadCount: 1,
      needsReply: true,
      lastMessageAt: daysAgo(1, 16),
      lastMessagePreview:
        "Appreciate the note Maya. We're wrapping up SOC2 right now—can you follow up next month?",
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv2.id,
        direction: "OUTBOUND",
        channel: "LINKEDIN_DM",
        body: "Appreciate the connect Marcus! Curious if StackPulse's growth team is testing multi-sender LinkedIn rotation this quarter?",
        senderName: sender2.name,
        deliveredByAdapter: "SandboxSimulatorAdapter",
        sentAt: daysAgo(2, 11),
      },
      {
        conversationId: conv2.id,
        direction: "INBOUND",
        channel: "LINKEDIN_DM",
        body: "Appreciate the note Maya. We're wrapping up SOC2 right now—can you follow up next month?",
        senderName: createdLeads[1].fullName,
        sentAt: daysAgo(1, 16),
      },
    ],
  });

  const conv3 = await prisma.conversation.create({
    data: {
      workspaceId: mainWs.id,
      senderId: sender2.id,
      leadId: createdLeads[3].id,
      campaignId: campaign2.id,
      isCampaignThread: true,
      sentimentTag: "INTERESTED",
      customTags: JSON.stringify(["RevOps", "Multi-Channel"]),
      status: "OPEN",
      unreadCount: 0,
      needsReply: true,
      lastMessageAt: daysAgo(1, 10),
      lastMessagePreview:
        "Sounds great—please send pricing and how it syncs with HubSpot & Clay.",
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv3.id,
        direction: "OUTBOUND",
        channel: "INMAIL",
        body: "Hey Devon, saw your RevOps work at KinetixOps. Built a unified inbox + rotation playbook that helped similar teams 3x reply volume—open to a quick look?",
        senderName: sender2.name,
        deliveredByAdapter: "SandboxSimulatorAdapter",
        sentAt: daysAgo(1, 9),
      },
      {
        conversationId: conv3.id,
        direction: "INBOUND",
        channel: "INMAIL",
        body: "Sounds great—please send pricing and how it syncs with HubSpot & Clay.",
        senderName: createdLeads[3].fullName,
        sentAt: daysAgo(1, 10),
      },
    ],
  });

  const conv4 = await prisma.conversation.create({
    data: {
      workspaceId: mainWs.id,
      senderId: sender1.id,
      leadId: createdLeads[2].id,
      campaignId: campaign1.id,
      isCampaignThread: true,
      sentimentTag: "NOT_INTERESTED",
      customTags: JSON.stringify([]),
      status: "DONE",
      unreadCount: 0,
      needsReply: false,
      lastMessageAt: daysAgo(3, 15),
      lastMessagePreview: "No thanks, we built an internal workflow for this already.",
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv4.id,
        direction: "OUTBOUND",
        channel: "LINKEDIN_DM",
        body: "Thanks for connecting, Claire! Quick question: how is MetricFlow currently coordinating multi-rep outbound on LinkedIn?",
        senderName: sender1.name,
        deliveredByAdapter: "SandboxSimulatorAdapter",
        sentAt: daysAgo(3, 12),
      },
      {
        conversationId: conv4.id,
        direction: "INBOUND",
        channel: "LINKEDIN_DM",
        body: "No thanks, we built an internal workflow for this already.",
        senderName: createdLeads[2].fullName,
        sentAt: daysAgo(3, 15),
      },
    ],
  });

  // Personal (non-campaign) thread to demonstrate HeyReach's "Keep personal messages private" toggle
  const convPersonal = await prisma.conversation.create({
    data: {
      workspaceId: mainWs.id,
      senderId: sender1.id,
      leadId: createdLeads[7].id,
      campaignId: null,
      isCampaignThread: false,
      sentimentTag: "GENERIC",
      customTags: JSON.stringify(["Personal"]),
      status: "OPEN",
      unreadCount: 0,
      needsReply: false,
      lastMessageAt: daysAgo(4, 17),
      lastMessagePreview: "Great catching up at SaaStr—let's grab coffee next time you're in NYC!",
    },
  });

  await prisma.message.create({
    data: {
      conversationId: convPersonal.id,
      direction: "INBOUND",
      channel: "LINKEDIN_DM",
      body: "Great catching up at SaaStr—let's grab coffee next time you're in NYC!",
      senderName: createdLeads[7].fullName,
      sentAt: daysAgo(4, 17),
    },
  });

  // 9. Webhooks & Integrations
  await prisma.webhookEndpoint.create({
    data: {
      workspaceId: mainWs.id,
      name: "CRM Interested Lead Sync",
      url: "https://httpbin.org/post",
      secret: "whsec_reachflow_demo_987654321",
      events: JSON.stringify(["lead.interested", "lead.replied", "connection.accepted"]),
      isActive: true,
    },
  });

  await prisma.integrationConfig.createMany({
    data: [
      {
        workspaceId: mainWs.id,
        provider: "HUBSPOT",
        name: "HubSpot CRM",
        isEnabled: true,
        configJson: JSON.stringify({ syncOnTag: "INTERESTED", pipeline: "Outbound Sales" }),
        lastSyncedAt: daysAgo(0, 9),
      },
      {
        workspaceId: mainWs.id,
        provider: "PIPEDRIVE",
        name: "Pipedrive",
        isEnabled: false,
        configJson: JSON.stringify({}),
      },
      {
        workspaceId: mainWs.id,
        provider: "SLACK",
        name: "Slack Reply Alerts",
        isEnabled: false,
        configJson: JSON.stringify({ channel: "#outbound-replies", webhookUrl: "" }),
      },
      {
        workspaceId: mainWs.id,
        provider: "CLAY",
        name: "Clay Enrichment",
        isEnabled: true,
        configJson: JSON.stringify({ targetListId: revopsList.id }),
        lastSyncedAt: daysAgo(1, 12),
      },
      {
        workspaceId: mainWs.id,
        provider: "INSTANTLY",
        name: "Instantly.ai Cold Email",
        isEnabled: false,
        configJson: JSON.stringify({}),
      },
      {
        workspaceId: mainWs.id,
        provider: "SMARTLEAD",
        name: "Smartlead Multichannel",
        isEnabled: false,
        configJson: JSON.stringify({}),
      },
    ],
  });

  console.log("Seeded ReachFlow database successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
