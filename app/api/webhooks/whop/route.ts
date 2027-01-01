import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_CREDITS_BY_TITLE: Record<string, number> = {
  "ronframe studio — 10 credits": 10,
  "ronframe studio — 50 credits": 50,
  "ronframe studio — 200 credits": 200,
  "ronframe studio — 500 credits": 500,
};

function verifyWhopSignature(rawBody: string, sig: string | null, secret: string): boolean {
  if (!sig || !secret) return false;
  const cleaned = sig.replace(/^sha256=/i, "").trim();
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(cleaned, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function resolveCredits(payload: Record<string, unknown>): number {
  const data = (payload.data ?? payload) as Record<string, unknown>;
  const title = String(data.product_title ?? data.title ?? data.name ?? "").trim().toLowerCase();
  if (title && DEFAULT_CREDITS_BY_TITLE[title]) return DEFAULT_CREDITS_BY_TITLE[title];
  const amt = Number(data.amount ?? data.total ?? data.subtotal ?? 0);
  if (amt >= 40) return 500;
  if (amt >= 18) return 200;
  if (amt >= 5) return 50;
  if (amt >= 1) return 10;
  return 0;
}

async function addUserCreditsSupabase(params: { email: string; creditsToAdd: number; eventId: string; productId: string }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase env vars");

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  const ledgerRes = await fetch(`${url}/rest/v1/credit_ledger`, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ event_id: params.eventId, email: params.email, credits: params.creditsToAdd, product_id: params.productId }),
  });
  if (!ledgerRes.ok) throw new Error(`Ledger error: ${await ledgerRes.text()}`);

  const getRes = await fetch(`${url}/rest/v1/user_credits?email=eq.${encodeURIComponent(params.email)}&select=credits`, { headers });
  const rows = (await getRes.json()) as Array<{ credits: number }>;
  const current = rows[0]?.credits ?? 0;

  const upsertRes = await fetch(`${url}/rest/v1/user_credits?on_conflict=email`, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ email: params.email, credits: current + params.creditsToAdd, updated_at: new Date().toISOString() }),
  });
  if (!upsertRes.ok) throw new Error(`Upsert error: ${await upsertRes.text()}`);
}

export async function POST(req: NextRequest) {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });

  const rawBody = await req.text();
  const sig = req.headers.get("whop-signature") || req.headers.get("x-whop-signature") || req.headers.get("x-signature");
  if (!verifyWhopSignature(rawBody, sig, secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let payload: Record<string, unknown>;
  try { payload = JSON.parse(rawBody) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const eventName = String(payload.event ?? payload.type ?? "");
  if (!/(paid|succeeded|completed)/i.test(eventName)) return NextResponse.json({ ok: true, ignored: eventName });

  const creditsToAdd = resolveCredits(payload);
  if (creditsToAdd <= 0) return NextResponse.json({ ok: true, warning: "Could not map event to credits" });

  const data = (payload.data ?? payload) as Record<string, unknown>;
  const email = String(data.email ?? data.user_email ?? (data.user as Record<string, unknown> | undefined)?.email ?? "").trim().toLowerCase();
  const eventId = String(payload.id ?? data.id ?? crypto.createHash("sha256").update(rawBody).digest("hex"));
  const productId = String(data.product_id ?? data.productId ?? "");

  if (email) await addUserCreditsSupabase({ email, creditsToAdd, eventId, productId });
  return NextResponse.json({ ok: true, credited: creditsToAdd, eventId });
}
