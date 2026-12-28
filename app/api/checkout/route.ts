import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

const PACKS = {
  starter_50: { name: "ronFrame 50 Credits", amount: 500, credits: 50 },
  creator_200: { name: "ronFrame 200 Credits", amount: 1500, credits: 200 },
  pro_500: { name: "ronFrame 500 Credits", amount: 2900, credits: 500 },
} as const;

type PackId = keyof typeof PACKS;

export async function POST(req: NextRequest) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        { error: "STRIPE_SECRET_KEY is not configured." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const packId = String(body?.packId ?? "starter_50") as PackId;
    const pack = PACKS[packId];
    if (!pack) {
      return NextResponse.json({ error: "Invalid credit pack." }, { status: 400 });
    }

    const stripe = new Stripe(secretKey);
    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://ronframe-studio.vercel.app";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: pack.name },
            unit_amount: pack.amount,
          },
          quantity: 1,
        },
      ],
      metadata: {
        packId,
        credits: String(pack.credits),
      },
      success_url: `${origin}/?checkout=success&pack=${packId}`,
      cancel_url: `${origin}/?checkout=cancel`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
