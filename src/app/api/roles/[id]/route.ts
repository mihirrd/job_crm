import { NextRequest, NextResponse } from "next/server";
import { getDb, Role, CompanyStatus } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const role = db
    .prepare("SELECT * FROM roles WHERE id = ?")
    .get(id) as Role | undefined;
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(role);
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const { title, status, jd, notes } = body;

  const existing = db
    .prepare("SELECT * FROM roles WHERE id = ?")
    .get(id) as Role | undefined;
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  db.prepare(
    `UPDATE roles SET title = ?, status = ?, jd = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    title ?? existing.title,
    (status as CompanyStatus) ?? existing.status,
    jd ?? existing.jd,
    notes ?? existing.notes,
    id
  );

  // touch parent company
  db.prepare(
    "UPDATE companies SET updated_at = datetime('now') WHERE id = ?"
  ).run(existing.company_id);

  const updated = db
    .prepare("SELECT * FROM roles WHERE id = ?")
    .get(id) as Role;
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM roles WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
