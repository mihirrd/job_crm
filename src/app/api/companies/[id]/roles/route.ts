import { NextRequest, NextResponse } from "next/server";
import { getDb, Role } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const roles = db
    .prepare(
      "SELECT * FROM roles WHERE company_id = ? ORDER BY created_at ASC"
    )
    .all(id) as Role[];
  return NextResponse.json(roles);
}

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const { title = "", status = "interested", jd = "", notes = "" } = body;

  if (!title.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const result = db
    .prepare(
      "INSERT INTO roles (company_id, title, status, jd, notes) VALUES (?, ?, ?, ?, ?)"
    )
    .run(id, title.trim(), status, jd, notes);

  // touch company updated_at
  db.prepare(
    "UPDATE companies SET updated_at = datetime('now') WHERE id = ?"
  ).run(id);

  const role = db
    .prepare("SELECT * FROM roles WHERE id = ?")
    .get(result.lastInsertRowid) as Role;
  return NextResponse.json(role, { status: 201 });
}
