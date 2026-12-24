import { PrismaClient, Criticality, ActivityCategory, ActivityStatus, AppProjectStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { dossierBlocksArraySchema, type DossierBlock } from "../src/lib/validation";
import { getWibWeekInfo, getWeekInfoFromWeekKey } from "../src/lib/week";

const prisma = new PrismaClient();

function buildSearchText(
  header: { code: string; name: string; aliases: string[]; summary?: string | null },
  blocks: DossierBlock[]
): string {
  const parts: string[] = [
    header.code,
    header.name,
    ...header.aliases,
    header.summary ?? "",
  ];

  for (const block of blocks) {
    parts.push(block.title);
    switch (block.type) {
      case "MARKDOWN":
        parts.push(block.body);
        break;
      case "KEY_VALUE":
        for (const item of block.items) {
          parts.push(item.key, item.value, item.env ?? "");
        }
        break;
      case "LINK_CARD":
        parts.push(block.url, block.description ?? "", block.category);
        break;
      case "CONTACT":
        for (const item of block.items) {
          parts.push(item.name, item.role, item.unitOrVendor ?? "", item.contact ?? "");
        }
        break;
      case "MILESTONE":
        for (const item of block.items) {
          parts.push(item.date, item.label, item.status ?? "");
        }
        break;
      case "INCIDENT_NOTE":
        parts.push(
          block.date,
          block.ticketRef ?? "",
          block.issue,
          block.rca ?? "",
          block.resolution ?? ""
        );
        break;
    }
  }

  return parts.filter(Boolean).join(" ").toLowerCase();
}

function makeDemoBlocks(appIndex: number, appCode: string, appName: string): DossierBlock[] {
  const idx = String(appIndex).padStart(2, "0");
  const blocks: DossierBlock[] = [
    {
      id: `10000000-0000-4000-8000-00000000${idx}01`,
      type: "MARKDOWN",
      order: 0,
      title: "Operational Overview",
      body: `[DEMO] **${appName}** (${appCode}) operational runbook summary.\n\n- Service window: 24x7 core monitoring\n- Escalation tier: L2 Squad SME -> Team Lead`,
    },
    {
      id: `10000000-0000-4000-8000-00000000${idx}02`,
      type: "KEY_VALUE",
      order: 1,
      title: "Environment Endpoints (Non-Secret)",
      items: [
        { key: "App Node [DEMO]", value: `10.240.${appIndex}.10:8080`, env: "PROD-DEMO" },
        { key: "DR Replica [DEMO]", value: `192.0.2.${appIndex}`, env: "DRC-DEMO" },
      ],
    },
    {
      id: `10000000-0000-4000-8000-00000000${idx}03`,
      type: "LINK_CARD",
      order: 2,
      title: `[DEMO] ${appName} Architecture & Runbook`,
      url: `https://example.com/demo-docs/${appCode.toLowerCase()}/runbook`,
      description: "[DEMO] Placeholder link card pointing to external SharePoint/Confluence documentation.",
      category: "RUNBOOK",
    },
    {
      id: `10000000-0000-4000-8000-00000000${idx}04`,
      type: "CONTACT",
      order: 3,
      title: "Escalation Contacts",
      items: [
        {
          name: `[DEMO] ${appCode} Business Owner`,
          role: "Product Custodian",
          unitOrVendor: "Internal Business Unit [DEMO]",
          contact: "ext-4100",
        },
      ],
    },
    {
      id: `10000000-0000-4000-8000-00000000${idx}05`,
      type: "MILESTONE",
      order: 4,
      title: "Release & Audit Milestones",
      items: [
        {
          date: "2026-12-15",
          label: "[DEMO] Q4 Preventive Maintenance & DR Drill",
          status: "Completed",
        },
      ],
    },
    {
      id: `10000000-0000-4000-8000-00000000${idx}06`,
      type: "INCIDENT_NOTE",
      order: 5,
      title: "Recent Incident Reference",
      date: "2026-12-18",
      ticketRef: `PIR-2026-0${appIndex}`,
      issue: "[DEMO] Transient upstream timeout observed during batch cutoff window.",
      rca: "[DEMO] Connection pool threshold reached under year-end peak simulation.",
      resolution: "[DEMO] Tuned worker pool concurrency and verified health metrics.",
    },
  ];

  return dossierBlocksArraySchema.parse(blocks);
}

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim();

  if (!adminPassword || !demoPassword) {
    throw new Error(
      "Missing required environment variables: SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD must both be set (non-empty) before running `npx prisma db seed`."
    );
  }

  const [adminHash, demoHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash(demoPassword, 10),
  ]);

  // 1. Seed 3 Department Units
  const unitDefs = [
    { code: "EIAS", name: "Enterprise & Internal Application System" },
    { code: "BCOS", name: "Branch & Central Operations System" },
    { code: "RAS", name: "Robotic Automation System" },
  ] as const;

  const unitsByCode: Record<string, { id: string; code: string }> = {};
  for (const u of unitDefs) {
    const unit = await prisma.departmentUnit.upsert({
      where: { code: u.code },
      update: { name: u.name },
      create: { code: u.code, name: u.name },
    });
    unitsByCode[u.code] = unit;
  }

  // 2. Seed 4 Active Teams (TL-Rima / NCMS explicitly excluded)
  const squadDefs = [
    {
      code: "TEAM-YAN",
      name: "Team Yan - Enterprise & Internal Application System",
      unitCode: "EIAS",
      tl: { username: "yan", displayName: "Yan Achsri", email: "yan.demo@example.com" },
      officer: { username: "irza", displayName: "Irza", email: "irza.demo@example.com" },
    },
    {
      code: "TEAM-FAJAR",
      name: "Team Fajar - Digital Channel & Assistant",
      unitCode: "BCOS",
      tl: { username: "fajar", displayName: "Fajar", email: "fajar.demo@example.com" },
      officer: { username: "diki", displayName: "Diki", email: "diki.demo@example.com" },
    },
    {
      code: "TEAM-TATO",
      name: "Team Tato - Branch & Operations Platform",
      unitCode: "BCOS",
      tl: { username: "tato", displayName: "Tato", email: "tato.demo@example.com" },
      officer: { username: "nisa", displayName: "Nisa", email: "nisa.demo@example.com" },
    },
    {
      code: "TEAM-FAIQ",
      name: "Team Faiq - Robotic Process Automation",
      unitCode: "RAS",
      tl: { username: "faiq", displayName: "Faiq", email: "faiq.demo@example.com" },
      officer: { username: "andhini", displayName: "Andhini", email: "andhini.demo@example.com" },
    },
  ] as const;

  const squadsByCode: Record<string, { id: string; code: string }> = {};
  for (const s of squadDefs) {
    const squad = await prisma.squad.upsert({
      where: { code: s.code },
      update: {
        name: s.name,
        unitId: unitsByCode[s.unitCode].id,
        isActive: true,
      },
      create: {
        code: s.code,
        name: s.name,
        unitId: unitsByCode[s.unitCode].id,
        isActive: true,
      },
    });
    squadsByCode[s.code] = squad;
  }

  // 3. Seed Admin (Pak Suhendra) + 4 Team Leads + 4 Officers = 9 Users
  const adminUser = await prisma.user.upsert({
    where: { username: "suhendra" },
    update: {
      displayName: "Pak Suhendra",
      email: "suhendra.demo@example.com",
      passwordHash: adminHash,
      role: "ADMIN",
      squadId: null,
      mustChangePassword: false,
      isActive: true,
    },
    create: {
      username: "suhendra",
      displayName: "Pak Suhendra",
      email: "suhendra.demo@example.com",
      passwordHash: adminHash,
      role: "ADMIN",
      squadId: null,
      mustChangePassword: false,
      isActive: true,
    },
  });

  const usersByUsername: Record<string, { id: string; username: string }> = {
    suhendra: adminUser,
  };

  for (const s of squadDefs) {
    const squadId = squadsByCode[s.code].id;

    const tlUser = await prisma.user.upsert({
      where: { username: s.tl.username },
      update: {
        displayName: s.tl.displayName,
        email: s.tl.email,
        passwordHash: demoHash,
        role: "TEAM_LEAD",
        squadId,
        mustChangePassword: false,
        isActive: true,
        createdById: adminUser.id,
      },
      create: {
        username: s.tl.username,
        displayName: s.tl.displayName,
        email: s.tl.email,
        passwordHash: demoHash,
        role: "TEAM_LEAD",
        squadId,
        mustChangePassword: false,
        isActive: true,
        createdById: adminUser.id,
      },
    });

    await prisma.squad.update({
      where: { id: squadId },
      data: { teamLeadId: tlUser.id },
    });

    const officerUser = await prisma.user.upsert({
      where: { username: s.officer.username },
      update: {
        displayName: s.officer.displayName,
        email: s.officer.email,
        passwordHash: demoHash,
        role: "OFFICER",
        squadId,
        mustChangePassword: false,
        isActive: true,
        createdById: tlUser.id,
      },
      create: {
        username: s.officer.username,
        displayName: s.officer.displayName,
        email: s.officer.email,
        passwordHash: demoHash,
        role: "OFFICER",
        squadId,
        mustChangePassword: false,
        isActive: true,
        createdById: tlUser.id,
      },
    });

    usersByUsername[s.tl.username] = tlUser;
    usersByUsername[s.officer.username] = officerUser;
  }

  // 4. Seed 8 Demo Applications (sme1Id = squad Officer, sme2Id = null)
  const appDefs: Array<{
    code: string;
    name: string;
    aliases: string[];
    summary: string;
    squadCode: string;
    tlUsername: string;
    officerUsername: string;
    criticality: Criticality;
  }> = [
      {
        code: "MEDALLION",
        name: "Medallion",
        aliases: ["MDL", "Enterprise Medallion"],
        summary: "[DEMO] Enterprise internal operations and workflow orchestration platform.",
        squadCode: "TEAM-YAN",
        tlUsername: "yan",
        officerUsername: "irza",
        criticality: "CRITICAL",
      },
      {
        code: "OPICS",
        name: "OPICS",
        aliases: ["Treasury OPICS"],
        summary: "[DEMO] Treasury back-office settlement, FX, and money-market processing system.",
        squadCode: "TEAM-YAN",
        tlUsername: "yan",
        officerUsername: "irza",
        criticality: "CRITICAL",
      },
      {
        code: "OMNICHANNEL",
        name: "Omnichannel",
        aliases: ["OMNI", "Branch Omni"],
        summary: "[DEMO] Unified customer engagement and assisted service channel hub.",
        squadCode: "TEAM-FAJAR",
        tlUsername: "fajar",
        officerUsername: "diki",
        criticality: "HIGH",
      },
      {
        code: "AISYAH",
        name: "Chatbot Aisyah",
        aliases: ["Aisyah Virtual Assistant"],
        summary: "[DEMO] Conversational banking virtual assistant and FAQ triage engine.",
        squadCode: "TEAM-FAJAR",
        tlUsername: "fajar",
        officerUsername: "diki",
        criticality: "HIGH",
      },
      {
        code: "EXA",
        name: "EXA",
        aliases: ["EXA Branch"],
        summary: "[DEMO] Branch operational execution and teller support application.",
        squadCode: "TEAM-TATO",
        tlUsername: "tato",
        officerUsername: "nisa",
        criticality: "HIGH",
      },
      {
        code: "MAGIC",
        name: "MAGIC",
        aliases: ["MAGIC Ops"],
        summary: "[DEMO] Central operations reconciliation and exception management portal.",
        squadCode: "TEAM-TATO",
        tlUsername: "tato",
        officerUsername: "nisa",
        criticality: "MODERATE",
      },
      {
        code: "RPA-SUKUK",
        name: "RPA - Otomasi Distribusi Kupon Sukuk",
        aliases: ["Bot Kupon Sukuk"],
        summary: "[DEMO] Automated Sukuk coupon distribution validation and posting bot.",
        squadCode: "TEAM-FAIQ",
        tlUsername: "faiq",
        officerUsername: "andhini",
        criticality: "HIGH",
      },
      {
        code: "RPA-QRIS",
        name: "RPA - Settlement Disburse QRIS",
        aliases: ["Bot Settlement QRIS"],
        summary: "[DEMO] Automated merchant QRIS settlement reconciliation and disbursement workflow.",
        squadCode: "TEAM-FAIQ",
        tlUsername: "faiq",
        officerUsername: "andhini",
        criticality: "CRITICAL",
      },
    ];

  const appsByCode: Record<string, { id: string; code: string }> = {};
  for (let i = 0; i < appDefs.length; i++) {
    const def = appDefs[i];
    const blocks = makeDemoBlocks(i + 1, def.code, def.name);
    const searchText = buildSearchText(
      { code: def.code, name: def.name, aliases: def.aliases, summary: def.summary },
      blocks
    );
    const squadId = squadsByCode[def.squadCode].id;
    const ownerTeamLeadId = usersByUsername[def.tlUsername].id;
    const sme1Id = usersByUsername[def.officerUsername].id;

    const app = await prisma.application.upsert({
      where: { code: def.code },
      update: {
        name: def.name,
        aliases: def.aliases,
        summary: def.summary,
        squadId,
        ownerTeamLeadId,
        sme1Id,
        sme2Id: null,
        status: "ACTIVE",
        criticality: def.criticality,
        dossierBlocks: blocks,
        dossierBlockCount: blocks.length,
        searchText,
        archivedAt: null,
        updatedById: ownerTeamLeadId,
      },
      create: {
        code: def.code,
        name: def.name,
        aliases: def.aliases,
        summary: def.summary,
        squadId,
        ownerTeamLeadId,
        sme1Id,
        sme2Id: null,
        status: "ACTIVE",
        criticality: def.criticality,
        dossierBlocks: blocks,
        dossierBlockCount: blocks.length,
        searchText,
        createdById: adminUser.id,
        updatedById: ownerTeamLeadId,
      },
    });
    appsByCode[def.code] = app;
  }

  // 4b. Seed 2 Demo Projects under Medallion (idempotent by unique code)
  const medallionApp = appsByCode["MEDALLION"];
  const medallionSquadId = squadsByCode["TEAM-YAN"].id;
  const projectsByCode: Record<string, { id: string; code: string }> = {};
  const demoProjects: Array<{
    code: string;
    name: string;
    description: string;
    status: AppProjectStatus;
    startDate: Date;
    targetDate: Date;
    leadUsername: string;
    notes: string;
    links: Array<{
      id: string;
      title: string;
      url: string;
      description: string;
      category: string;
    }>;
  }> = [
      {
        code: "PRJ-MDL-A",
        name: "Fase A - Core Upgrade [DEMO]",
        description:
          "[DEMO] Core workflow engine upgrade and settlement index optimization for Medallion.",
        status: "IN_PROGRESS",
        startDate: new Date("2026-11-01T00:00:00.000Z"),
        targetDate: new Date("2027-01-31T00:00:00.000Z"),
        leadUsername: "yan",
        notes: "[DEMO] SIT sign-off completed; final cutover readiness checks underway.",
        links: [
          {
            id: "30000000-0000-4000-8000-000000000001",
            title: "[DEMO] Fase A Architecture & Cutover Runbook",
            url: "https://example.com/demo-docs/medallion/fase-a-runbook",
            description: "[DEMO] Cutover checklist and rollback steps.",
            category: "RUNBOOK",
          },
        ],
      },
      {
        code: "PRJ-MDL-B",
        name: "Fase B - Settlement Integration [DEMO]",
        description:
          "[DEMO] Downstream settlement API integration and automated reconciliation batch.",
        status: "PLANNED",
        startDate: new Date("2027-02-01T00:00:00.000Z"),
        targetDate: new Date("2027-04-30T00:00:00.000Z"),
        leadUsername: "irza",
        notes: "[DEMO] Pending Fase A production stabilization.",
        links: [
          {
            id: "30000000-0000-4000-8000-000000000002",
            title: "[DEMO] Fase B Integration Spec",
            url: "https://example.com/demo-docs/medallion/fase-b-spec",
            description: "[DEMO] API contract and reconciliation schedule.",
            category: "ARCHITECTURE",
          },
        ],
      },
    ];

  for (const p of demoProjects) {
    const leadUserId = usersByUsername[p.leadUsername].id;
    const proj = await prisma.appProject.upsert({
      where: { code: p.code },
      update: {
        applicationId: medallionApp.id,
        squadId: medallionSquadId,
        name: p.name,
        description: p.description,
        status: p.status,
        startDate: p.startDate,
        targetDate: p.targetDate,
        leadUserId,
        notes: p.notes,
        links: p.links,
        archivedAt: null,
        updatedById: adminUser.id,
      },
      create: {
        applicationId: medallionApp.id,
        squadId: medallionSquadId,
        code: p.code,
        name: p.name,
        description: p.description,
        status: p.status,
        startDate: p.startDate,
        targetDate: p.targetDate,
        leadUserId,
        notes: p.notes,
        links: p.links,
        createdById: adminUser.id,
        updatedById: adminUser.id,
      },
    });
    projectsByCode[p.code] = { id: proj.id, code: proj.code };
  }

  // 5. Seed Idempotent Daily Activities across statuses, multi-PIC, and TL Self-Approve
  const demoActivities: Array<{
    id: string;
    squadCode: string;
    appCode: string | null;
    projectCode?: string | null;
    dateStr: string;
    category: ActivityCategory;
    title: string;
    description: string;
    ticketRef?: string;
    keyUpdate?: string;
    nextWeekPlan?: string;
    progressPct: number;
    status: ActivityStatus;
    creatorUsername: string;
    picUsernames: string[];
    approverUsername?: string;
    isSelfApproved?: boolean;
    reviewComment?: string;
  }> = [
      {
        id: "20000000-0000-4000-8000-000000000101",
        squadCode: "TEAM-YAN",
        appCode: "MEDALLION",
        projectCode: "PRJ-MDL-A",
        dateStr: "2026-12-22",
        category: "PROD_ISSUE",
        title: "[DEMO] Year-end Medallion batch settlement latency tuning",
        description:
          "Issue: [DEMO] EOD batch cutoff exceeded 18-minute SLA threshold.\nRCA: [DEMO] Stale index stats on settlement staging table.\nStatus: Resolved and verified in PROD.",
        ticketRef: "PIR-2026-104",
        keyUpdate: "Cutoff duration reduced from 22m to 9m during joint verification.",
        nextWeekPlan: "Monitor Dec 28–31 year-end peak settlement runs.",
        progressPct: 100,
        status: "APPROVED",
        creatorUsername: "irza",
        picUsernames: ["yan", "irza"],
        approverUsername: "yan",
        isSelfApproved: false,
      },
      {
        id: "20000000-0000-4000-8000-000000000102",
        squadCode: "TEAM-YAN",
        appCode: "OPICS",
        dateStr: "2026-12-23",
        category: "CHANGE",
        title: "[DEMO] OPICS holiday calendar & FX revaluation parameter verification",
        description:
          "[DEMO] Verified 2027 holiday calendar entries and year-end FX revaluation cut-off window with Treasury operations.",
        ticketRef: "CRQ-2026-882",
        keyUpdate: "Parameters validated and signed off by Treasury operations lead.",
        nextWeekPlan: "Execute post-cutoff sanity check on Jan 2.",
        progressPct: 100,
        status: "APPROVED",
        creatorUsername: "yan",
        picUsernames: ["yan"],
        approverUsername: "yan",
        isSelfApproved: true,
      },
      {
        id: "20000000-0000-4000-8000-000000000103",
        squadCode: "TEAM-YAN",
        appCode: "MEDALLION",
        dateStr: "2026-12-24",
        category: "BAU",
        title: "[DEMO] Medallion user access recertification Q4 check",
        description: "[DEMO] Reconciling active privileged role matrix against HR roster.",
        progressPct: 75,
        status: "SUBMITTED",
        creatorUsername: "irza",
        picUsernames: ["irza"],
      },
      {
        id: "20000000-0000-4000-8000-000000000104",
        squadCode: "TEAM-YAN",
        appCode: "OPICS",
        dateStr: "2026-12-21",
        category: "IMPROVEMENT",
        title: "[DEMO] Automate OPICS EOD log archival check",
        description: "[DEMO] Drafted housekeeping threshold alert thresholds.",
        progressPct: 40,
        status: "REVISION_REQUESTED",
        creatorUsername: "irza",
        picUsernames: ["irza"],
        reviewComment: "[DEMO] Please attach the CRQ reference number and disk retention target before approval.",
      },
      {
        id: "20000000-0000-4000-8000-000000000201",
        squadCode: "TEAM-FAJAR",
        appCode: "AISYAH",
        dateStr: "2026-12-23",
        category: "PROJECT",
        title: "[DEMO] Chatbot Aisyah intent fallback response optimization",
        description: "[DEMO] Updated top-20 year-end FAQ intents and fallback routing.",
        ticketRef: "CRQ-2026-901",
        progressPct: 100,
        status: "APPROVED",
        creatorUsername: "diki",
        picUsernames: ["fajar", "diki"],
        approverUsername: "fajar",
        isSelfApproved: false,
      },
      {
        id: "20000000-0000-4000-8000-000000000202",
        squadCode: "TEAM-FAJAR",
        appCode: "OMNICHANNEL",
        dateStr: "2026-12-24",
        category: "BAU",
        title: "[DEMO] Omnichannel session gateway health review",
        description: "[DEMO] Work-in-progress daily latency trend review.",
        progressPct: 30,
        status: "DRAFT",
        creatorUsername: "diki",
        picUsernames: ["diki"],
      },
      {
        id: "20000000-0000-4000-8000-000000000301",
        squadCode: "TEAM-TATO",
        appCode: "EXA",
        dateStr: "2026-12-24",
        category: "CHANGE",
        title: "[DEMO] EXA branch end-of-year teller cut-off banner update",
        description: "[DEMO] Prepared teller notification schedule for year-end closing.",
        ticketRef: "CRQ-2026-915",
        progressPct: 90,
        status: "SUBMITTED",
        creatorUsername: "nisa",
        picUsernames: ["tato", "nisa"],
      },
      {
        id: "20000000-0000-4000-8000-000000000401",
        squadCode: "TEAM-FAIQ",
        appCode: "RPA-QRIS",
        dateStr: "2026-12-23",
        category: "BAU",
        title: "[DEMO] RPA QRIS settlement bot holiday schedule dry-run",
        description: "[DEMO] Verified unattended bot trigger queue for holiday settlement files.",
        progressPct: 100,
        status: "APPROVED",
        creatorUsername: "andhini",
        picUsernames: ["faiq", "andhini"],
        approverUsername: "faiq",
        isSelfApproved: false,
      },
    ];

  const seededTimestamp = new Date("2026-12-24T02:00:00.000Z");

  for (const act of demoActivities) {
    const weekInfo = getWibWeekInfo(act.dateStr);
    const squadId = squadsByCode[act.squadCode].id;
    const applicationId = act.appCode ? appsByCode[act.appCode].id : null;
    const projectId = act.projectCode ? projectsByCode[act.projectCode]?.id ?? null : null;
    const creatorId = usersByUsername[act.creatorUsername].id;
    const approverId = act.approverUsername ? usersByUsername[act.approverUsername].id : null;
    const isSubmittedOrBeyond = act.status !== "DRAFT";

    await prisma.dailyActivity.upsert({
      where: { id: act.id },
      update: {
        squadId,
        applicationId,
        projectId,
        activityDate: weekInfo.activityDate,
        weekKey: weekInfo.weekKey,
        periodMonth: weekInfo.periodMonth,
        category: act.category,
        title: act.title,
        description: act.description,
        ticketRef: act.ticketRef ?? null,
        keyUpdate: act.keyUpdate ?? null,
        nextWeekPlan: act.nextWeekPlan ?? null,
        progressPct: act.progressPct,
        status: act.status,
        createdById: creatorId,
        updatedById: creatorId,
        submittedAt: isSubmittedOrBeyond ? seededTimestamp : null,
        approvedById: act.status === "APPROVED" ? approverId : null,
        approvedAt: act.status === "APPROVED" ? seededTimestamp : null,
        isSelfApproved: act.status === "APPROVED" ? Boolean(act.isSelfApproved) : false,
        reviewComment: act.reviewComment ?? null,
      },
      create: {
        id: act.id,
        squadId,
        applicationId,
        projectId,
        activityDate: weekInfo.activityDate,
        weekKey: weekInfo.weekKey,
        periodMonth: weekInfo.periodMonth,
        category: act.category,
        title: act.title,
        description: act.description,
        ticketRef: act.ticketRef ?? null,
        keyUpdate: act.keyUpdate ?? null,
        nextWeekPlan: act.nextWeekPlan ?? null,
        progressPct: act.progressPct,
        status: act.status,
        createdById: creatorId,
        updatedById: creatorId,
        submittedAt: isSubmittedOrBeyond ? seededTimestamp : null,
        approvedById: act.status === "APPROVED" ? approverId : null,
        approvedAt: act.status === "APPROVED" ? seededTimestamp : null,
        isSelfApproved: act.status === "APPROVED" ? Boolean(act.isSelfApproved) : false,
        reviewComment: act.reviewComment ?? null,
      },
    });

    const picUserIds = act.picUsernames.map((u) => usersByUsername[u].id);
    await prisma.activityPic.deleteMany({
      where: {
        activityId: act.id,
        userId: { notIn: picUserIds },
      },
    });
    for (const userId of picUserIds) {
      await prisma.activityPic.upsert({
        where: {
          activityId_userId: {
            activityId: act.id,
            userId,
          },
        },
        update: {},
        create: {
          activityId: act.id,
          userId,
        },
      });
    }
  }

  // 6. Seed 1 SUBMITTED Weekly Report (TEAM-YAN, 2026-W52) with 1 Highlighted item for Pak Suhendra's review demo
  const w52 = getWeekInfoFromWeekKey("2026-W52");
  const sqYanId = squadsByCode["TEAM-YAN"].id;
  const yanId = usersByUsername["yan"].id;

  const weeklyReport = await prisma.weeklyReport.upsert({
    where: {
      squadId_weekKey: {
        squadId: sqYanId,
        weekKey: w52.weekKey,
      },
    },
    update: {
      periodLabel: w52.periodLabel,
      weekStartDate: w52.weekStartDate,
      weekEndDate: w52.weekEndDate,
      status: "SUBMITTED",
      executiveSummary:
        "[DEMO] TEAM-YAN completed Medallion EOD settlement tuning (cutting batch duration by >50%) and finalized OPICS 2027 holiday/FX parameters ahead of year-end closing.",
      submittedById: yanId,
      submittedAt: seededTimestamp,
      reviewedById: null,
      reviewedAt: null,
      reviewComment: null,
    },
    create: {
      squadId: sqYanId,
      weekKey: w52.weekKey,
      periodLabel: w52.periodLabel,
      weekStartDate: w52.weekStartDate,
      weekEndDate: w52.weekEndDate,
      status: "SUBMITTED",
      executiveSummary:
        "[DEMO] TEAM-YAN completed Medallion EOD settlement tuning (cutting batch duration by >50%) and finalized OPICS 2027 holiday/FX parameters ahead of year-end closing.",
      submittedById: yanId,
      submittedAt: seededTimestamp,
    },
  });

  // Note: Activity 101 has multi-PIC [yan, irza] -> appears ONCE via unique dailyActivityId
  await prisma.weeklyReportItem.upsert({
    where: { dailyActivityId: "20000000-0000-4000-8000-000000000101" },
    update: {
      weeklyReportId: weeklyReport.id,
      applicationId: appsByCode["MEDALLION"].id,
      progressFromLastWeek: "[DEMO] Investigated intermittent EOD batch slowdown reported in W51.",
      statusThisWeek: "[DEMO] Rebuilt staging statistics and cut batch cutoff window from 22m to 9m (100%).",
      nextWeekPlan: "[DEMO] Active standby monitoring during Dec 28–31 closing.",
      isHighlight: true,
      highlightReason:
        "[DEMO] Critical year-end settlement SLA recovery on Medallion requiring Dept Head visibility.",
      sortOrder: 0,
    },
    create: {
      weeklyReportId: weeklyReport.id,
      dailyActivityId: "20000000-0000-4000-8000-000000000101",
      applicationId: appsByCode["MEDALLION"].id,
      progressFromLastWeek: "[DEMO] Investigated intermittent EOD batch slowdown reported in W51.",
      statusThisWeek: "[DEMO] Rebuilt staging statistics and cut batch cutoff window from 22m to 9m (100%).",
      nextWeekPlan: "[DEMO] Active standby monitoring during Dec 28–31 closing.",
      isHighlight: true,
      highlightReason:
        "[DEMO] Critical year-end settlement SLA recovery on Medallion requiring Dept Head visibility.",
      sortOrder: 0,
    },
  });

  // Activity 102 is TL Self-Approved -> included cleanly in weekly rollup
  await prisma.weeklyReportItem.upsert({
    where: { dailyActivityId: "20000000-0000-4000-8000-000000000102" },
    update: {
      weeklyReportId: weeklyReport.id,
      applicationId: appsByCode["OPICS"].id,
      progressFromLastWeek: "[DEMO] Drafted 2027 holiday calendar checklist with Treasury.",
      statusThisWeek: "[DEMO] Signed off 2027 holiday & FX revaluation cut-off settings (Self-Approved by TL).",
      nextWeekPlan: "[DEMO] Verify first business day opening batch on Jan 2.",
      isHighlight: false,
      highlightReason: null,
      sortOrder: 1,
    },
    create: {
      weeklyReportId: weeklyReport.id,
      dailyActivityId: "20000000-0000-4000-8000-000000000102",
      applicationId: appsByCode["OPICS"].id,
      progressFromLastWeek: "[DEMO] Drafted 2027 holiday calendar checklist with Treasury.",
      statusThisWeek: "[DEMO] Signed off 2027 holiday & FX revaluation cut-off settings (Self-Approved by TL).",
      nextWeekPlan: "[DEMO] Verify first business day opening batch on Jan 2.",
      isHighlight: false,
      highlightReason: null,
      sortOrder: 1,
    },
  });

  const [unitCount, squadCount, userCount, appCount] = await Promise.all([
    prisma.departmentUnit.count(),
    prisma.squad.count(),
    prisma.user.count(),
    prisma.application.count(),
  ]);

  console.log(
    `Seed completed: ${unitCount} units, ${squadCount} squads, ${userCount} users, ${appCount} applications.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
