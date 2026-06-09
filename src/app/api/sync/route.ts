import { NextResponse } from "next/server";
import { getDb, GmailToken, Company, Role, SyncResult } from "@/lib/db";
import {
  isTokenExpired,
  refreshAccessToken,
  buildQuery,
  fetchEmailSnippets,
} from "@/lib/gmail";
import { classifyEmails } from "@/lib/claude";

// ─── GET — status ─────────────────────────────────────────────────────────────

export async function GET() {
  const db = getDb();
  const token = db
    .prepare("SELECT * FROM gmail_tokens ORDER BY created_at DESC LIMIT 1")
    .get() as GmailToken | undefined;

  const lastSyncRow = db
    .prepare("SELECT value FROM sync_state WHERE key = 'last_sync_at'")
    .get() as { value: string } | undefined;

  return NextResponse.json({
    connected: !!token,
    email: token?.email ?? null,
    lastSyncAt: lastSyncRow?.value ?? null,
  });
}

// ─── POST — run sync ──────────────────────────────────────────────────────────

export async function POST() {
  const db = getDb();

  // 1. Load + maybe refresh token
  let token = db
    .prepare("SELECT * FROM gmail_tokens ORDER BY created_at DESC LIMIT 1")
    .get() as GmailToken | undefined;

  if (!token) {
    return NextResponse.json({ error: "Gmail not connected" }, { status: 400 });
  }

  if (isTokenExpired(token)) {
    const refreshed = await refreshAccessToken(token);
    db.prepare(
      "UPDATE gmail_tokens SET access_token = ?, expiry_date = ? WHERE id = ?"
    ).run(refreshed.access_token, refreshed.expiry_date, token.id);
    token = { ...token, ...refreshed };
  }

  // 2. Get last sync timestamp (default: 30 days ago on first run)
  const lastSyncRow = db
    .prepare("SELECT value FROM sync_state WHERE key = 'last_sync_at'")
    .get() as { value: string } | undefined;

  const afterDate = lastSyncRow
    ? new Date(lastSyncRow.value)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const afterEpochSeconds = Math.floor(afterDate.getTime() / 1000);

  // 3. Build query from tracked companies + their contact domains
  const companies = db
    .prepare("SELECT * FROM companies")
    .all() as Company[];
  const roles = db
    .prepare("SELECT * FROM roles")
    .all() as Role[];

  const companyNames = companies.map((c) => c.name);

  // Extract unique email domains from contacts
  const contactEmails = db
    .prepare("SELECT email FROM contacts WHERE email != ''")
    .all() as { email: string }[];
  const contactDomains = [
    ...new Set(
      contactEmails
        .map((c) => c.email.split("@")[1])
        .filter(Boolean)
    ),
  ];

  const query = buildQuery(companyNames, contactDomains, afterEpochSeconds);
  if (!query) {
    return NextResponse.json({
      updatedRoles: 0,
      emailsScanned: 0,
      lastSyncAt: new Date().toISOString(),
    } as SyncResult);
  }

  // 4. Fetch email snippets
  const snippets = await fetchEmailSnippets(token.access_token, query);

  // 5. Build company+role map for Claude
  const companyMap = companies.map((c) => ({
    id: c.id,
    name: c.name,
    roles: roles
      .filter((r) => r.company_id === c.id)
      .map((r) => ({ id: r.id, title: r.title })),
  }));

  // 6. Classify with Claude (single call)
  const classifications = await classifyEmails(snippets, companyMap);

  // 7. Apply status updates — only "applied" and "rejected" trigger changes
  let updatedRoles = 0;
  for (const c of classifications) {
    if (
      c.newStatus &&
      c.newStatus !== "interested" &&
      c.roleId &&
      c.confidence === "high"
    ) {
      const existing = roles.find((r) => r.id === c.roleId);
      if (existing && existing.status !== c.newStatus) {
        db.prepare(
          "UPDATE roles SET status = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(c.newStatus, c.roleId);
        updatedRoles++;
      }
    }
  }

  // 8. Save sync timestamp
  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR REPLACE INTO sync_state (key, value) VALUES ('last_sync_at', ?)"
  ).run(now);

  const result: SyncResult = {
    updatedRoles,
    emailsScanned: snippets.length,
    lastSyncAt: now,
  };
  return NextResponse.json(result);
}
