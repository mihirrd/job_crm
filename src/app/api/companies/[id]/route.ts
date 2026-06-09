import { NextRequest, NextResponse } from "next/server";
import { getDb, Company } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const company = db
    .prepare("SELECT * FROM companies WHERE id = ?")
    .get(id) as Company | undefined;

  if (!company) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(company);
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const { name, notes } = body;

  const existing = db
    .prepare("SELECT * FROM companies WHERE id = ?")
    .get(id) as Company | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  db.prepare(
    `UPDATE companies SET name = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(name ?? existing.name, notes ?? existing.notes, id);

  const updated = db
    .prepare("SELECT * FROM companies WHERE id = ?")
    .get(id) as Company;
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM companies WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
