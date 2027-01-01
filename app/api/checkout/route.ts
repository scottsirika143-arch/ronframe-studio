import { NextRequest, NextResponse } from "next/server";

const WHOP_URLS: Record<string, string> = {
  credits_10: process.env.WHOP_CHECKOUT_10_URL || "",
  starter_50: process.env.WHOP_CHECKOUT_50_URL || "https://whop.com/httpswhopcomstore123/ronframe-studio-50-credits/",
  creator_200: process.env.WHOP_CHECKOUT_200_URL || "https://whop.com/httpswhopcomstore123/ronframe-studio-200-credits/",
  pro_500: process.env.WHOP_CHECKOUT_500_URL || "https://whop.com/httpswhopcomstore123/ronframe-studio-500-credits/",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const packId = String(body?.packId ?? "starter_50");
  const email = String(body?.email ?? "").trim();
  const baseUrl = WHOP_URLS[packId];
  if (!baseUrl) return NextResponse.json({ error: "Checkout URL not configured for pack." }, { status: 503 });
  const url = email ? `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}email=${encodeURIComponent(email)}` : baseUrl;
  return NextResponse.json({ url, provider: "whop" });
}
