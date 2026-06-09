import { NextRequest, NextResponse } from "next/server";
import { getDb, Resume } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const resumes = db
    .prepare(
      "SELECT id, role_id, filename, created_at FROM resumes WHERE role_id = ? ORDER BY created_at DESC"
    )
    .all(id) as Omit<Resume, "content">[];
  return NextResponse.json(resumes);
}
