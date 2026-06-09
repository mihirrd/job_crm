import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      new URL(`/settings?gmail_error=${error ?? "no_code"}`, req.url)
    );
  }

  // Exchange code for tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    console.error("Token exchange failed:", err);
    return NextResponse.redirect(new URL("/settings?gmail_error=token_exchange", req.url));
  }

  const tokens = await tokenRes.json();

  // Fetch connected email address
  let email = "";
  try {
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v1/userinfo?alt=json",
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    );
    const profile = await profileRes.json();
    email = profile.email ?? "";
  } catch {}

  const db = getDb();
  // Replace any existing token
  db.exec("DELETE FROM gmail_tokens");
  db.prepare(
    "INSERT INTO gmail_tokens (access_token, refresh_token, expiry_date, email) VALUES (?, ?, ?, ?)"
  ).run(
    tokens.access_token,
    tokens.refresh_token ?? "",
    Date.now() + (tokens.expires_in ?? 3600) * 1000,
    email
  );

  return NextResponse.redirect(new URL("/settings?gmail_connected=1", req.url));
}
