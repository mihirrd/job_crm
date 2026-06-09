import { NextRequest, NextResponse } from "next/server";
import { getDb, Contact } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const contacts = db
    .prepare("SELECT * FROM contacts WHERE company_id = ?")
    .all(id) as Contact[];
  return NextResponse.json(contacts);
}

export async function POST(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();
  const { name = "", role = "", email = "" } = body;

  const result = db
    .prepare(
      "INSERT INTO contacts (company_id, name, role, email) VALUES (?, ?, ?, ?)"
    )
    .run(id, name, role, email);

  const contact = db
    .prepare("SELECT * FROM contacts WHERE id = ?")
    .get(result.lastInsertRowid) as Contact;

  return NextResponse.json(contact, { status: 201 });
}
