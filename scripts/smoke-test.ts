import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE_URL = (process.env.BASE_URL ?? process.env.APP_URL ?? "http://127.0.0.1:3000").replace(
  /\/+$/,
  ""
);

const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD?.trim();
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD?.trim();

if (!ADMIN_PASSWORD || !DEMO_PASSWORD) {
  console.error(
    "Missing SEED_ADMIN_PASSWORD or SEED_DEMO_PASSWORD in environment."
  );
  process.exit(1);
}

interface SessionActor {
  cookie: string;
  user: {
    id: string;
    username: string;
    role: string;
    squadId: string | null;
  };
}

async function login(username: string, password: string): Promise<SessionActor> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  assert.equal(res.status, 200, `Expected 200 login for ${username}, got ${res.status}`);
  const rawSetCookie = res.headers.get("set-cookie") ?? "";
  assert.match(rawSetCookie, /opscore_session=/, "Session cookie missing");
  assert.match(rawSetCookie, /HttpOnly/i, "HttpOnly cookie flag missing");
  const cookie = rawSetCookie.split(";")[0];
  const body = (await res.json()) as { user: SessionActor["user"] & { passwordHash?: unknown } };
  assert.equal("passwordHash" in body.user, false, "passwordHash must never leak");
  return { cookie, user: body.user };
}

async function apiJson(
  path: string,
  options: RequestInit & { cookie?: string } = {}
): Promise<{ status: number; headers: Headers; data: Record<string, unknown> }> {
  const { cookie, headers, ...rest } = options;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, headers: res.headers, data };
}

async function main() {
  const prisma = process.env.DATABASE_URL ? new PrismaClient() : null;
  const createdAppIds: string[] = [];
  const createdActivityIds: string[] = [];
  let createdWeeklyReportId: string | null = null;
  const activeActors: SessionActor[] = [];

  try {
    // 0. Health & Security Headers verification
    const health = await apiJson("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.status, "ok");
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-frame-options"), "DENY");
    assert.equal(
      health.headers.get("referrer-policy"),
      "strict-origin-when-cross-origin"
    );
    assert.match(
      health.headers.get("content-security-policy") ?? "",
      /default-src 'self'/
    );

    // 1. Login verification for suhendra, yan, irza, fajar, diki
    const suhendra = await login("suhendra", ADMIN_PASSWORD!);
    const yan = await login("yan", DEMO_PASSWORD!);
    const irza = await login("irza", DEMO_PASSWORD!);
    const fajar = await login("fajar", DEMO_PASSWORD!);
    const diki = await login("diki", DEMO_PASSWORD!);
    activeActors.push(suhendra, yan, irza, fajar, diki);

    // 2. Cross-squad application isolation: irza GET /api/apps/[fajarAppId] -> 403
    const fajarAppsRes = await apiJson("/api/apps", { cookie: fajar.cookie });
    assert.equal(fajarAppsRes.status, 200);
    const fajarApps = fajarAppsRes.data.apps as Array<{ id: string; code: string }>;
    assert.ok(fajarApps.length > 0, "Expected SQ-FAJAR apps");
    const fajarAppId = fajarApps[0].id;

    const irzaCrossApp = await apiJson(`/api/apps/${fajarAppId}`, {
      cookie: irza.cookie,
    });
    assert.equal(irzaCrossApp.status, 403, "Officer cross-squad app GET must return 403");

    // 2b. Application creation RBAC:
    //     - OFFICER POST /api/apps -> 403
    //     - TEAM_LEAD POST /api/apps for another squad -> 403
    //     - TEAM_LEAD POST /api/apps for own squad -> 201 (immediately ACTIVE, owner = TL)
    //     - ADMIN POST /api/apps for target squad -> 201 (owner = squad TL)
    const officerCreateApp = await apiJson("/api/apps", {
      method: "POST",
      cookie: irza.cookie,
      body: JSON.stringify({
        squadId: irza.user.squadId,
        code: "SMOKE-OFF-DENY",
        name: "[SMOKE] Officer Denied App",
      }),
    });
    assert.equal(officerCreateApp.status, 403, "Officer POST /api/apps must return 403");

    const tlCrossCreateApp = await apiJson("/api/apps", {
      method: "POST",
      cookie: yan.cookie,
      body: JSON.stringify({
        squadId: fajar.user.squadId,
        code: "SMOKE-TL-CROSS",
        name: "[SMOKE] TL Cross-Squad Denied App",
      }),
    });
    assert.equal(tlCrossCreateApp.status, 403, "TL cross-squad POST /api/apps must return 403");

    const tlCreateApp = await apiJson("/api/apps", {
      method: "POST",
      cookie: yan.cookie,
      body: JSON.stringify({
        squadId: yan.user.squadId,
        code: "SMOKE-TL-OWN",
        name: "[SMOKE] TL Created App",
      }),
    });
    assert.equal(tlCreateApp.status, 201, "TL own-squad POST /api/apps must return 201");
    const tlCreatedApp = tlCreateApp.data.app as {
      id: string;
      status: string;
      ownerTeamLeadId: string;
      squadId: string;
    };
    createdAppIds.push(tlCreatedApp.id);
    assert.equal(tlCreatedApp.status, "ACTIVE");
    assert.equal(tlCreatedApp.squadId, yan.user.squadId);
    assert.equal(tlCreatedApp.ownerTeamLeadId, yan.user.id);

    const adminCreateApp = await apiJson("/api/apps", {
      method: "POST",
      cookie: suhendra.cookie,
      body: JSON.stringify({
        squadId: yan.user.squadId,
        code: "SMOKE-ADM-APP",
        name: "[SMOKE] Admin Created App",
      }),
    });
    assert.equal(adminCreateApp.status, 201, "ADMIN POST /api/apps must return 201");
    const adminCreatedApp = adminCreateApp.data.app as {
      id: string;
      status: string;
      ownerTeamLeadId: string;
    };
    createdAppIds.push(adminCreatedApp.id);
    assert.equal(adminCreatedApp.status, "ACTIVE");
    assert.equal(adminCreatedApp.ownerTeamLeadId, yan.user.id);

    // 3. Account hierarchy boundaries:
    //    - irza POST /api/users -> 403
    //    - yan creating ADMIN, TEAM_LEAD, or cross-squad OFFICER -> 403
    const irzaCreateUser = await apiJson("/api/users", {
      method: "POST",
      cookie: irza.cookie,
      body: JSON.stringify({
        username: "smoke.denied.off",
        displayName: "Denied",
        password: "SmokeTestPassword123!",
        role: "OFFICER",
        squadId: irza.user.squadId,
      }),
    });
    assert.equal(irzaCreateUser.status, 403);

    for (const badPayload of [
      {
        username: "smoke.denied.admin",
        displayName: "Denied Admin",
        password: "SmokeTestPassword123!",
        role: "ADMIN",
        squadId: null,
      },
      {
        username: "smoke.denied.tl",
        displayName: "Denied TL",
        password: "SmokeTestPassword123!",
        role: "TEAM_LEAD",
        squadId: yan.user.squadId,
      },
      {
        username: "smoke.denied.cross",
        displayName: "Denied Cross",
        password: "SmokeTestPassword123!",
        role: "OFFICER",
        squadId: fajar.user.squadId,
      },
    ]) {
      const res = await apiJson("/api/users", {
        method: "POST",
        cookie: yan.cookie,
        body: JSON.stringify(badPayload),
      });
      assert.equal(res.status, 403, `Expected 403 for yan creating ${badPayload.role}`);
    }

    // 4. Unsafe javascript: LINK_CARD -> 400
    const yanAppsRes = await apiJson("/api/apps", { cookie: yan.cookie });
    const yanApp = (
      yanAppsRes.data.apps as Array<{ id: string; version: number }>
    )[0];
    const unsafeLinkRes = await apiJson(`/api/apps/${yanApp.id}`, {
      method: "PATCH",
      cookie: yan.cookie,
      body: JSON.stringify({
        version: yanApp.version,
        dossierBlocks: [
          {
            id: "90000000-0000-4000-8000-000000000001",
            type: "LINK_CARD",
            order: 0,
            title: "[SMOKE] Unsafe Link",
            url: "javascript:alert(1)",
            category: "OTHER",
          },
        ],
      }),
    });
    assert.equal(unsafeLinkRes.status, 400, "javascript: LINK_CARD must return 400");

    // 5. Daily activity RBAC, multi-PIC, TL self-approve, and weekly rollup deduplication (week 2025-W02: 2025-01-07 & 2025-01-08)
    const multiPicCreate = await apiJson("/api/activities", {
      method: "POST",
      cookie: irza.cookie,
      body: JSON.stringify({
        applicationId: yanApp.id,
        activityDate: "2025-01-07",
        category: "BAU",
        title: "[SMOKE] Multi-PIC Officer Log",
        description: "[SMOKE] Joint check by Yan and Irza",
        progressPct: 100,
        picIds: [yan.user.id, irza.user.id],
        status: "SUBMITTED",
      }),
    });
    assert.equal(multiPicCreate.status, 201);
    const offActivity = multiPicCreate.data.activity as { id: string; weekKey: string };
    createdActivityIds.push(offActivity.id);
    assert.equal(offActivity.weekKey, "2025-W02");

    // Officer irza approve & self-approve -> 403
    assert.equal(
      (
        await apiJson(`/api/activities/${offActivity.id}/approve`, {
          method: "POST",
          cookie: irza.cookie,
        })
      ).status,
      403
    );
    assert.equal(
      (
        await apiJson(`/api/activities/${offActivity.id}/self-approve`, {
          method: "POST",
          cookie: irza.cookie,
        })
      ).status,
      403
    );

    // TL yan approves Officer's multi-PIC activity -> 200
    assert.equal(
      (
        await apiJson(`/api/activities/${offActivity.id}/approve`, {
          method: "POST",
          cookie: yan.cookie,
        })
      ).status,
      200
    );

    // TL yan creates own SUBMITTED activity -> /approve returns 400, /self-approve returns 200 (isSelfApproved=true)
    const tlOwnCreate = await apiJson("/api/activities", {
      method: "POST",
      cookie: yan.cookie,
      body: JSON.stringify({
        applicationId: yanApp.id,
        activityDate: "2025-01-08",
        category: "CHANGE",
        title: "[SMOKE] TL Own Activity",
        description: "[SMOKE] TL self-approval verification",
        progressPct: 100,
        picIds: [yan.user.id],
        status: "SUBMITTED",
      }),
    });
    assert.equal(tlOwnCreate.status, 201);
    const tlActivity = tlOwnCreate.data.activity as { id: string };
    createdActivityIds.push(tlActivity.id);

    const yanApproveOwn = await apiJson(`/api/activities/${tlActivity.id}/approve`, {
      method: "POST",
      cookie: yan.cookie,
    });
    assert.equal(yanApproveOwn.status, 400, "TL /approve on own activity must return 400");

    const yanSelfApprove = await apiJson(
      `/api/activities/${tlActivity.id}/self-approve`,
      {
        method: "POST",
        cookie: yan.cookie,
      }
    );
    assert.equal(yanSelfApprove.status, 200);
    assert.equal(
      (yanSelfApprove.data.activity as { isSelfApproved: boolean }).isSelfApproved,
      true
    );

    // 6. Weekly rollup sync deduplication + ADMIN-only weekly approval
    const genWeekly = await apiJson("/api/weekly-reports", {
      method: "POST",
      cookie: yan.cookie,
      body: JSON.stringify({ weekKey: "2025-W02" }),
    });
    assert.ok(genWeekly.status === 201 || genWeekly.status === 200);
    const weeklyReport = genWeekly.data.report as {
      id: string;
      items: Array<{ dailyActivityId: string }>;
    };
    createdWeeklyReportId = weeklyReport.id;
    assert.equal(
      weeklyReport.items.length,
      2,
      "Multi-PIC activity + TL self-approved activity must yield exactly 2 weekly items (no duplicate)"
    );

    // Submit weekly report as TL yan -> 200
    assert.equal(
      (
        await apiJson(`/api/weekly-reports/${createdWeeklyReportId}/submit`, {
          method: "POST",
          cookie: yan.cookie,
        })
      ).status,
      200
    );

    // TL yan trying to approve weekly report -> 403; ADMIN suhendra -> 200
    assert.equal(
      (
        await apiJson(`/api/weekly-reports/${createdWeeklyReportId}/approve`, {
          method: "POST",
          cookie: yan.cookie,
        })
      ).status,
      403
    );

    const suhendraApprove = await apiJson(
      `/api/weekly-reports/${createdWeeklyReportId}/approve`,
      {
        method: "POST",
        cookie: suhendra.cookie,
        body: JSON.stringify({ reviewComment: "[SMOKE] Approved" }),
      }
    );
    assert.equal(suhendraApprove.status, 200);
    assert.equal(
      (suhendraApprove.data.report as { status: string }).status,
      "APPROVED"
    );

    console.log("ALL SMOKE & RBAC CHECKS PASSED");
  } finally {
    for (const actor of activeActors) {
      await apiJson("/api/auth/logout", {
        method: "POST",
        cookie: actor.cookie,
      }).catch(() => {});
    }

    if (prisma) {
      if (createdWeeklyReportId) {
        await prisma.weeklyReport
          .delete({ where: { id: createdWeeklyReportId } })
          .catch(() => {});
      }
      if (createdActivityIds.length > 0) {
        await prisma.dailyActivity
          .deleteMany({ where: { id: { in: createdActivityIds } } })
          .catch(() => {});
      }
      if (createdAppIds.length > 0) {
        await prisma.application
          .deleteMany({ where: { id: { in: createdAppIds } } })
          .catch(() => {});
      }
      await prisma.auditLog
        .deleteMany({
          where: {
            OR: [
              {
                entityId: {
                  in: [
                    ...createdAppIds,
                    ...createdActivityIds,
                    ...(createdWeeklyReportId ? [createdWeeklyReportId] : []),
                  ],
                },
              },
              { entityType: "User", action: { in: ["AUTH_LOGIN", "AUTH_LOGOUT"] } },
            ],
          },
        })
        .catch(() => {});
      await prisma.$disconnect();
    }
  }
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
