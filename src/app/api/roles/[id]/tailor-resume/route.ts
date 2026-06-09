import { NextRequest, NextResponse } from "next/server";
import { getDb, Role, BaseResume, Resume } from "@/lib/db";
import { tailorResume } from "@/lib/claude";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();

  const role = db
    .prepare("SELECT * FROM roles WHERE id = ?")
    .get(id) as Role | undefined;
  if (!role) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }

  const baseResume = db
    .prepare("SELECT * FROM base_resume ORDER BY uploaded_at DESC LIMIT 1")
    .get() as BaseResume | undefined;
  if (!baseResume) {
    return NextResponse.json(
      { error: "No base resume uploaded. Go to Settings to upload one." },
      { status: 400 }
    );
  }

  if (!role.jd?.trim()) {
    return NextResponse.json(
      { error: "No job description for this role. Add one first." },
      { status: 400 }
    );
  }

  const tailored = await tailorResume(baseResume.content, role.jd);

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const safeTitle = role.title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filename = `${safeTitle}_${timestamp}.tex`;

  const result = db
    .prepare("INSERT INTO resumes (role_id, filename, content) VALUES (?, ?, ?)")
    .run(id, filename, tailored);

  const resume = db
    .prepare("SELECT id, role_id, filename, created_at FROM resumes WHERE id = ?")
    .get(result.lastInsertRowid) as Omit<Resume, "content">;

  return NextResponse.json(resume, { status: 201 });
}
