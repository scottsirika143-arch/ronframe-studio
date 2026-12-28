"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type TabId = "image" | "tts" | "video";

const DAILY_LIMIT = 10;
const QUOTA_STORAGE_KEY = "ronframe_daily_quota_v1";

interface QuotaState {
  date: string;
  used: number;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function hashSeed(input: string, seed: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function renderCanvasFrame(
  canvas: HTMLCanvasElement,
  prompt: string,
  seed: number
): void {
  const width = 1080;
  const height = 1920;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const h = hashSeed(prompt, seed);
  const hueShift = (h % 28) - 14;

  const bg = ctx.createLinearGradient(0, 0, width * 0.25, height);
  bg.addColorStop(0, "#040807");
  bg.addColorStop(0.45, `hsl(${160 + hueShift}, 55%, 8%)`);
  bg.addColorStop(1, "#020404");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(
    width * 0.5,
    height * 0.34,
    40,
    width * 0.5,
    height * 0.34,
    780
  );
  glow1.addColorStop(0, "rgba(16, 185, 129, 0.28)");
  glow1.addColorStop(0.55, "rgba(6, 78, 59, 0.12)");
  glow1.addColorStop(1, "rgba(2, 6, 5, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const monolithW = 360 + (h % 90);
  const monolithH = 980;
  const monolithX = (width - monolithW) / 2;
  const monolithY = height * 0.27;

  const monolithGrad = ctx.createLinearGradient(
    monolithX,
    monolithY,
    monolithX + monolithW,
    monolithY + monolithH
  );
  monolithGrad.addColorStop(0, "rgba(226, 232, 240, 0.16)");
  monolithGrad.addColorStop(0.35, "rgba(15, 23, 42, 0.85)");
  monolithGrad.addColorStop(1, "rgba(2, 6, 23, 0.96)");
  ctx.fillStyle = monolithGrad;
  ctx.fillRect(monolithX, monolithY, monolithW, monolithH);

  ctx.strokeStyle = "rgba(110, 231, 183, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(monolithX + 2, monolithY);
  ctx.lineTo(monolithX + 2, monolithY + monolithH);
  ctx.stroke();

  ctx.strokeStyle = "rgba(209, 250, 229, 0.09)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 140; i += 1) {
    const rx = ((h * (i + 13) * 7919) % width + width) % width;
    const ry = ((h * (i + 29) * 104729) % height + height) % height;
    const len = 70 + (i % 110);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + len);
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.25,
    width / 2,
    height / 2,
    height * 0.65
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.72)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  ctx.fillRect(72, height - 290, width - 144, 170);
  ctx.strokeStyle = "rgba(52, 211, 153, 0.3)";
  ctx.lineWidth = 2;
  ctx.strokeRect(72, height - 290, width - 144, 170);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("RONFRAME STUDIO  •  9:16 FRAME", 108, height - 234);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "400 32px system-ui, -apple-system, sans-serif";
  const words = prompt.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > width - 216) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  lines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, 108, height - 182 + idx * 42);
  });
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabId>("image");
  const [prompt, setPrompt] = useState(
    "cinematic dark stoic statue in rain, dramatic lighting, 9:16 vertical"
  );
  const [quota, setQuota] = useState<QuotaState>({
    date: "",
    used: 0,
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [script, setScript] = useState(
    "Discipline is choosing what matters most over what feels easiest right now."
  );
  const [rate, setRate] = useState(0.95);
  const [pitch, setPitch] = useState(0.9);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const today = getTodayKey();
        const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
        if (!raw) {
          const fresh = { date: today, used: 0 };
          window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(fresh));
          setQuota(fresh);
          return;
        }
        const parsed = JSON.parse(raw) as QuotaState;
        if (parsed.date !== today) {
          const reset = { date: today, used: 0 };
          window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(reset));
          setQuota(reset);
        } else {
          setQuota({
            date: today,
            used: Math.min(DAILY_LIMIT, Math.max(0, Number(parsed.used) || 0)),
          });
        }
      } catch {
        // Ignore storage access errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl && imageUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imageUrl);
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [imageUrl]);

  const remaining = useMemo(
    () => Math.max(0, DAILY_LIMIT - quota.used),
    [quota.used]
  );

  const consumeQuota = (): boolean => {
    const today = getTodayKey();
    const baseUsed = quota.date === today ? quota.used : 0;
    const currentRemaining = Math.max(0, DAILY_LIMIT - baseUsed);
    if (currentRemaining <= 0) {
      setErrorMsg("Daily free limit reached (10 / 10 used today).");
      return false;
    }
    const next: QuotaState = { date: today, used: baseUsed + 1 };
    setQuota(next);
    try {
      window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    return true;
  };

  const handleGenerateImage = async () => {
    setErrorMsg(null);
    setStatusNote(null);

    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setErrorMsg("Enter a prompt before generating.");
      return;
    }
    if (!consumeQuota()) return;

    setIsGenerating(true);
    const seed = Math.floor(Math.random() * 1_000_000);

    try {
      const res = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: cleanPrompt, seed }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.startsWith("image/")) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        if (imageUrl && imageUrl.startsWith("blob:")) {
          URL.revokeObjectURL(imageUrl);
        }
        setImageUrl(objectUrl);
        setStatusNote("Generated via Hugging Face (no watermark).");
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) {
        throw new Error("Canvas unavailable.");
      }
      renderCanvasFrame(canvas, cleanPrompt, seed);
      const dataUrl = canvas.toDataURL("image/png");
      if (imageUrl && imageUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imageUrl);
      }
      setImageUrl(dataUrl);
      setStatusNote(
        "Rendered clean 9:16 studio frame locally (add HF_TOKEN in Vercel for AI diffusion)."
      );
    } catch {
      setErrorMsg("Could not generate frame. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `ronframe-9x16-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setErrorMsg("Speech synthesis is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleStopSpeak = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(16,185,129,0.22),transparent_55%),linear-gradient(180deg,#020605_0%,#051b14_50%,#020605_100%)]"
      />

      <canvas ref={canvasRef} className="hidden" />

      <div className="relative z-10 mx-auto max-w-3xl">
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium tracking-wide text-emerald-300 backdrop-blur-md">
            Creator Suite v1
          </div>
          <h1 className="text-3xl font-bold uppercase tracking-tight drop-shadow sm:text-4xl">
            ronFrame Studio
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Generate watermark-free 9:16 visuals &amp; voiceover scripts in your browser.
          </p>
        </header>

        <div className="mb-6 flex gap-2 rounded-2xl border border-white/10 bg-slate-900/70 p-1.5 shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setActiveTab("image")}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
              activeTab === "image"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            Image Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tts")}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
              activeTab === "tts"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            Voiceover (TTS)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("video")}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
              activeTab === "video"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            Image-to-Video
          </button>
        </div>

        {activeTab === "image" && (
          <section className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="prompt-input"
                className="block text-sm font-medium text-slate-200"
              >
                Image Prompt (9:16 Vertical)
              </label>
              <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
                {remaining} / {DAILY_LIMIT} free today
              </span>
            </div>

            <textarea
              id="prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to generate..."
              className="w-full rounded-2xl border border-white/10 bg-slate-950/75 p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/70 focus:outline-none"
            />

            <button
              type="button"
              disabled={isGenerating || remaining <= 0}
              onClick={handleGenerateImage}
              className="w-full rounded-2xl bg-emerald-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isGenerating ? "Generating Frame..." : "Generate Image (Free)"}
            </button>

            {errorMsg && (
              <p className="rounded-xl border border-red-400/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
                {errorMsg}
              </p>
            )}

            {statusNote && (
              <p className="text-xs text-emerald-300/90">{statusNote}</p>
            )}

            {imageUrl && (
              <div className="space-y-3 pt-2">
                <div className="mx-auto aspect-[9/16] max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-slate-950">
                  <img
                    src={imageUrl}
                    alt={prompt}
                    className="h-full w-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full rounded-2xl border border-emerald-400/30 bg-emerald-500/15 py-3 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  Open / Download HD (PNG)
                </button>
              </div>
            )}
          </section>
        )}

        {activeTab === "tts" && (
          <section className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl backdrop-blur-xl">
            <label
              htmlFor="tts-input"
              className="block text-sm font-medium text-slate-200"
            >
              Voiceover Script
            </label>
            <textarea
              id="tts-input"
              rows={4}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-slate-950/75 p-3.5 text-sm text-slate-100 focus:border-emerald-400/70 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-4 text-xs text-slate-300">
              <label className="space-y-1">
                <span>Speed: {rate.toFixed(2)}x</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span>Pitch: {pitch.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleSpeak}
                disabled={isSpeaking}
                className="flex-1 rounded-2xl bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {isSpeaking ? "Playing..." : "Play Voiceover"}
              </button>
              <button
                type="button"
                onClick={handleStopSpeak}
                className="rounded-2xl border border-white/15 bg-slate-800 px-5 py-3 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
              >
                Stop
              </button>
            </div>
          </section>
        )}

        {activeTab === "video" && (
          <section className="space-y-3 rounded-3xl border border-white/10 bg-slate-900/70 p-6 text-center shadow-2xl backdrop-blur-xl">
            <span className="inline-block rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
              Locked - Coming Soon
            </span>
            <h2 className="text-lg font-semibold text-slate-100">
              Image-to-Video Export
            </h2>
            <p className="text-sm text-slate-400">
              9:16 motion rendering is queued for v2 after voiceover sync.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
