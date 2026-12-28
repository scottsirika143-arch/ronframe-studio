import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";


const DEFAULT_CREDITS_BY_TITLE: Record<string, number> = {
  "ronframe studio — 10 credits": 10,
  "ronframe studio — 50 credits": 50,
  "ronframe studio — 200 credits": 200,
  "ronframe studio — 500 credits": 500,
};

function verifyWhopSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;

  const cleaned = signatureHeader.replace(/^sha256=/i, "").trim();
  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(cleaned, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function resolveCreditsFromPayload(payload: Record<string, unknown>): number {
  const data = (payload.data ?? payload) as Record<string, unknown>;

  const productId = String(data.product_id ?? data.productId ?? "");
  const planId = String(data.plan_id ?? data.planId ?? "");
  if (process.env.WHOP_PRODUCT_CREDITS_JSON) {
    try {
      const map = JSON.parse(process.env.WHOP_PRODUCT_CREDITS_JSON) as Record<string, number>;
      if (productId && typeof map[productId] === "number") return map[productId];
      if (planId && typeof map[planId] === "number") return map[planId];
    } catch {
      // Ignore malformed JSON env var
    }
  }

  const title = String(data.product_title ?? data.title ?? data.name ?? "")
    .trim()
    .toLowerCase();
  if (title && DEFAULT_CREDITS_BY_TITLE[title]) {
    return DEFAULT_CREDITS_BY_TITLE[title];
  }

  const amountUsd = Number(data.amount ?? data.total ?? data.subtotal ?? 0);
  if (amountUsd >= 40) return 500;
  if (amountUsd >= 18) return 200;
  if (amountUsd >= 5) return 50;
  if (amountUsd >= 1) return 10;

  return 0;
}

async function addUserCreditsServerSide(params: {
  email: string;
  creditsToAdd: number;
  eventId: string;
  productId: string;
}): Promise<void> {
  // TODO: Replace with idempotent DB/KV credit increment (Supabase / Firebase Admin)
  console.log("[WHOP_CREDITS_GRANTED]", params);
}

export async function POST(req: NextRequest) {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const rawBody = await req.text();
  const sig =
    req.headers.get("whop-signature") ||
    req.headers.get("x-whop-signature") ||
    req.headers.get("x-signature");

  if (!verifyWhopSignature(rawBody, sig, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventName = String(payload.event ?? payload.type ?? "");
  const data = (payload.data ?? payload) as Record<string, unknown>;

  const isPaidEvent =
    eventName.includes("paid") ||
    eventName.includes("succeeded") ||
    eventName.includes("completed");

  if (!isPaidEvent) {
    return NextResponse.json({ ok: true, ignored: eventName });
  }

  const creditsToAdd = resolveCreditsFromPayload(payload);
  if (creditsToAdd <= 0) {
    return NextResponse.json(
      { ok: true, warning: "Could not map event to credits" },
      { status: 200 }
    );
  }

  const email = String(
    data.email ??
      data.user_email ??
      (data.user as Record<string, unknown> | undefined)?.email ??
      ""
  )
    .trim()
    .toLowerCase();

  const eventId = String(
    payload.id ?? data.id ?? crypto.createHash("sha256").update(rawBody).digest("hex")
  );
  const productId = String(data.product_id ?? data.productId ?? "");

  if (email) {
    await addUserCreditsServerSide({ email, creditsToAdd, eventId, productId });
  }

  return NextResponse.json({ ok: true, credited: creditsToAdd, eventId });
}
