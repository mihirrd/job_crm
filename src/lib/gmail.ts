import { GmailToken } from "./db";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

// ─── Token management ─────────────────────────────────────────────────────────

export function isTokenExpired(token: GmailToken): boolean {
  // refresh 60s before actual expiry
  return Date.now() >= token.expiry_date - 60_000;
}

export async function refreshAccessToken(
  token: GmailToken
): Promise<{ access_token: string; expiry_date: number }> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: token.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Token refresh failed: ${err}`);
  }
  const data = await res.json();
  return {
    access_token: data.access_token,
    expiry_date: Date.now() + data.expires_in * 1000,
  };
}

// ─── Search & fetch ────────────────────────────────────────────────────────────

interface RawMessage {
  id: string;
  threadId: string;
}

export interface EmailSnippet {
  id: string;
  from: string;
  subject: string;
  preview: string; // first 400 chars of plain text
}

/** List message IDs matching a Gmail search query. */
async function listMessageIds(
  accessToken: string,
  query: string,
  maxResults = 50
): Promise<string[]> {
  const params = new URLSearchParams({
    q: query,
    maxResults: String(maxResults),
  });
  const res = await fetch(`${GMAIL_API}/messages?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Gmail list failed: ${await res.text()}`);
  const data = await res.json();
  return ((data.messages ?? []) as RawMessage[]).map((m) => m.id);
}

/** Fetch a single message and extract From, Subject, and first 400 chars. */
async function fetchSnippet(
  accessToken: string,
  id: string
): Promise<EmailSnippet> {
  const res = await fetch(`${GMAIL_API}/messages/${id}?format=full`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Gmail fetch failed: ${id}`);
  const msg = await res.json();

  const headers: { name: string; value: string }[] =
    msg.payload?.headers ?? [];
  const get = (name: string) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ??
    "";

  const preview = extractText(msg.payload).slice(0, 400);
  return { id, from: get("From"), subject: get("Subject"), preview };
}

function extractText(payload: Record<string, unknown>): string {
  if (!payload) return "";

  // Simple message
  const body = payload.body as { data?: string } | undefined;
  if (body?.data) {
    const raw = Buffer.from(body.data, "base64url").toString("utf-8");
    const mimeType = (payload.mimeType as string) ?? "";
    return mimeType.includes("html") ? stripHtml(raw) : raw;
  }

  // Multipart — prefer text/plain
  const parts = (payload.parts as Record<string, unknown>[] | undefined) ?? [];
  const plain = parts.find((p) => p.mimeType === "text/plain");
  if (plain) return extractText(plain);
  const html = parts.find((p) => p.mimeType === "text/html");
  if (html) return extractText(html);
  // recurse into first nested part
  if (parts.length > 0) return extractText(parts[0]);
  return "";
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// ─── Main export ───────────────────────────────────────────────────────────────

/**
 * Build a Gmail search query from tracked company domains + ATS senders,
 * scoped to emails received after `afterEpochSeconds`.
 */
export function buildQuery(
  companyNames: string[],
  contactDomains: string[],
  afterEpochSeconds: number
): string {
  const atsDomains = [
    "greenhouse.io",
    "lever.co",
    "workday.com",
    "icims.com",
    "smartrecruiters.com",
    "jobvite.com",
    "ashbyhq.com",
    "myworkdayjobs.com",
  ];

  const fromParts = [...new Set([...contactDomains, ...atsDomains])].map(
    (d) => `from:${d}`
  );

  const subjectParts = companyNames
    .filter((n) => n.length > 2)
    .map((n) => `subject:"${n.replace(/"/g, "")}"`)
    .slice(0, 10); // Gmail query length limit

  const orClauses = [...fromParts, ...subjectParts];
  const combined = orClauses.length > 0 ? `(${orClauses.join(" OR ")})` : "";
  const after = afterEpochSeconds > 0 ? ` after:${afterEpochSeconds}` : "";

  return `${combined}${after}`.trim();
}

/**
 * Fetch all relevant email snippets since `afterEpochSeconds`.
 * Returns at most `maxResults` snippets.
 */
export async function fetchEmailSnippets(
  accessToken: string,
  query: string,
  maxResults = 50
): Promise<EmailSnippet[]> {
  const ids = await listMessageIds(accessToken, query, maxResults);
  // fetch in parallel, up to 10 at a time
  const results: EmailSnippet[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = ids.slice(i, i + 10);
    const snippets = await Promise.all(
      batch.map((id) => fetchSnippet(accessToken, id))
    );
    results.push(...snippets);
  }
  return results;
}
