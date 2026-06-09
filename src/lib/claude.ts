import Anthropic from "@anthropic-ai/sdk";
import { EmailSnippet } from "./gmail";
import { CompanyStatus } from "./db";

const client = new Anthropic();

export interface EmailClassification {
  emailId: string;
  companyId: number | null;
  roleId: number | null;
  newStatus: CompanyStatus | null; // null = no status change
  confidence: "high" | "low";
  reason: string;
}

export async function classifyEmails(
  emails: EmailSnippet[],
  companies: { id: number; name: string; roles: { id: number; title: string }[] }[]
): Promise<EmailClassification[]> {
  if (emails.length === 0) return [];

  const companyList = companies
    .map(
      (c) =>
        `- Company id=${c.id} "${c.name}": roles: ${c.roles.map((r) => `id=${r.id} "${r.title}"`).join(", ") || "none"}`
    )
    .join("\n");

  const emailList = emails
    .map(
      (e, i) =>
        `[${i}] id=${e.id}\nFrom: ${e.from}\nSubject: ${e.subject}\nPreview: ${e.preview}`
    )
    .join("\n\n");

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `You are parsing recruiter emails for a job application tracker.

Tracked companies and roles:
${companyList}

For each email below, determine:
1. Which company and role it relates to (match by name in subject/body/sender domain)
2. What status update it implies:
   - "applied" → application confirmation ("received your application", "thank you for applying")
   - "rejected" → rejection ("not moving forward", "other candidates", "wish you the best")
   - "interested" → no status change, or interview invite (keep as-is; interviews don't change status here)
   - null → unrelated, can't determine

Return ONLY a JSON array (no markdown), one object per email, in the same order:
[
  {
    "emailId": "<id>",
    "companyId": <number or null>,
    "roleId": <number or null>,
    "newStatus": "applied" | "rejected" | null,
    "confidence": "high" | "low",
    "reason": "<one short sentence>"
  }
]

Emails:
${emailList}`,
      },
    ],
  });

  const textBlock = message.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return [];

  try {
    let raw = textBlock.text.trim();
    if (raw.startsWith("```")) {
      raw = raw.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "").trim();
    }
    return JSON.parse(raw) as EmailClassification[];
  } catch {
    return [];
  }
}

export async function tailorResume(latex: string, jd: string): Promise<string> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `You are given a LaTeX resume. Tailor the text content to match the following job description.

Rules:
- Preserve ALL LaTeX commands, environments, packages, and structural formatting exactly as-is
- Only change human-readable text: bullet points, summaries, skill descriptions, section content
- Do not add or remove LaTeX environments or change the document structure
- Do not wrap your response in markdown code fences — return only the raw .tex content
- Keep the same sections, same number of bullet points per role (you may reword them)

Job Description:
${jd}

LaTeX Resume:
${latex}`,
      },
    ],
  });

  const textBlock = message.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  let result = textBlock.text.trim();
  // Strip any accidental markdown fences
  if (result.startsWith("```")) {
    result = result.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "").trim();
  }
  return result;
}
