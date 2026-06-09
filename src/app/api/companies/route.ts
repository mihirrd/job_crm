import { NextRequest, NextResponse } from "next/server";
import { getDb, CompanyWithRoles, RoleSummary } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const whereClause =
    status && status !== "all"
      ? "WHERE c.id IN (SELECT company_id FROM roles WHERE status = ?)"
      : "";
  const query = `SELECT c.id, c.name, c.notes, c.created_at, c.updated_at,
       (SELECT json_group_array(json_object('id', r.id, 'title', r.title, 'status', r.status))
        FROM roles r WHERE r.company_id = c.id ORDER BY r.created_at ASC) AS roles_json
     FROM companies c
     ${whereClause}
     ORDER BY c.updated_at DESC`;

  const rows = (
    status && status !== "all"
      ? db.prepare(query).all(status)
      : db.prepare(query).all()
  ) as (Omit<CompanyWithRoles, "roles"> & { roles_json: string })[];

  const companies: CompanyWithRoles[] = rows.map(({ roles_json, ...rest }) => ({
    ...rest,
    roles: JSON.parse(roles_json ?? "[]") as RoleSummary[],
  }));

  return NextResponse.json(companies);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const { name, notes = "" } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const result = db
    .prepare("INSERT INTO companies (name, notes) VALUES (?, ?)")
    .run(name.trim(), notes);

  const company = db
    .prepare("SELECT * FROM companies WHERE id = ?")
    .get(result.lastInsertRowid);

  return NextResponse.json({ ...(company as object), roles: [] }, { status: 201 });
}
