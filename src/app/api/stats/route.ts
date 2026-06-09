import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare("SELECT status, COUNT(*) as count FROM roles GROUP BY status")
    .all() as { status: string; count: number }[];

  const counts = { interested: 0, applied: 0, rejected: 0, total: 0 };
  for (const row of rows) {
    const key = row.status as keyof typeof counts;
    if (key in counts) counts[key] = row.count;
    counts.total += row.count;
  }

  return NextResponse.json(counts);
}
