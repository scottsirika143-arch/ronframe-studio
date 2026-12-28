import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = String(body?.prompt ?? "").trim();
    const seed = Number.isFinite(Number(body?.seed)) ? Number(body.seed) : Date.now();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const hfToken = process.env.HF_TOKEN;
    if (hfToken) {
      const hfResponse = await fetch(
        "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${hfToken}`,
            "Content-Type": "application/json",
            Accept: "image/png",
          },
          body: JSON.stringify({
            inputs: `${prompt}, 9:16 vertical composition, crisp lighting, zero text, zero watermark, zero logo`,
          }),
        }
      );

      if (hfResponse.ok) {
        const buffer = Buffer.from(await hfResponse.arrayBuffer());
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "no-store",
          },
        });
      }
    }

    return NextResponse.json(
      { fallback: "canvas", seed },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { fallback: "canvas", seed: Date.now() },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
}
