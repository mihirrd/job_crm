import { NextRequest, NextResponse } from "next/server";
import { getDb, Resume } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();

  const resume = db
    .prepare("SELECT * FROM resumes WHERE id = ?")
    .get(id) as Resume | undefined;
  if (!resume) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(resume.content, {
    headers: {
      "Content-Type": "application/x-latex",
      "Content-Disposition": `attachment; filename="${resume.filename}"`,
    },
  });
}
