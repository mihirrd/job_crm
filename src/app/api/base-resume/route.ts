import { NextRequest, NextResponse } from "next/server";
import { getDb, BaseResume } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const resume = db
    .prepare("SELECT id, filename, uploaded_at FROM base_resume ORDER BY uploaded_at DESC LIMIT 1")
    .get() as Omit<BaseResume, "content"> | undefined;
  return NextResponse.json(resume ?? null);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!file.name.endsWith(".tex")) {
    return NextResponse.json({ error: "Only .tex files are accepted" }, { status: 400 });
  }

  const content = await file.text();

  const result = db
    .prepare("INSERT INTO base_resume (filename, content) VALUES (?, ?)")
    .run(file.name, content);

  const saved = db
    .prepare("SELECT id, filename, uploaded_at FROM base_resume WHERE id = ?")
    .get(result.lastInsertRowid) as Omit<BaseResume, "content">;

  return NextResponse.json(saved, { status: 201 });
}
