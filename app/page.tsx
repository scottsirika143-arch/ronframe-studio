"use client";

import { useEffect, useState } from "react";

const DAILY_LIMIT = 10;
const STORAGE_KEY = "ronframe_daily_usage";
const DEFAULT_BG =
  "https://image.pollinations.ai/prompt/abstract%20emerald%20and%20obsidian%20liquid%20glass%20waves%2C%20dramatic%20studio%20lighting%2C%20minimalist?width=1920&height=1080&seed=404&nologo=true";

export default function Home() {
  const [tab, setTab] = useState<"image" | "voice" | "video">("image");

  // Image Generator state
  const [prompt, setPrompt] = useState(
    "cinematic dark stoic statue in rain, dramatic lighting, 9:16 vertical"
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [bgUrl, setBgUrl] = useState<string>(DEFAULT_BG);
  const [loadingImg, setLoadingImg] = useState(false);

  // Daily free usage state
  const [imagesLeft, setImagesLeft] = useState<number>(DAILY_LIMIT);

  // TTS state
  const [text, setText] = useState(
    "Discipline is choosing between what you want now and what you want most."
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const syncUsage = () => {
      const today = new Date().toISOString().split("T")[0];
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.date === today && typeof parsed.count === "number") {
            setImagesLeft(Math.max(0, DAILY_LIMIT - parsed.count));
            return;
          }
        }
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ date: today, count: 0 })
        );
        setImagesLeft(DAILY_LIMIT);
      } catch {
        setImagesLeft(DAILY_LIMIT);
      }
    };

    queueMicrotask(syncUsage);
  }, []);

  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      if (available.length > 0 && !selectedVoice) {
        setSelectedVoice(available[0].name);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [selectedVoice]);

  const handleGenerateImage = () => {
    if (!prompt.trim() || imagesLeft <= 0) return;

    setLoadingImg(true);
    const seed = Math.floor(Math.random() * 100000);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      prompt
    )}?width=768&height=1344&seed=${seed}&nologo=true`;
    setImageUrl(url);
    setBgUrl(url);

    const today = new Date().toISOString().split("T")[0];
    const newLeft = Math.max(0, imagesLeft - 1);
    setImagesLeft(newLeft);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ date: today, count: DAILY_LIMIT - newLeft })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleSpeak = () => {
    if (!text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const match = voices.find((v) => v.name === selectedVoice);
    if (match) utterance.voice = match;
    utterance.rate = 0.92;
    utterance.pitch = 0.95;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <main
      suppressHydrationWarning
      className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 px-4 py-10"
    >
      {/* Dynamic Animated Background Image */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src={bgUrl}
          alt=""
          aria-hidden="true"
          onError={() => setBgUrl(DEFAULT_BG)}
          className="h-full w-full object-cover opacity-40 blur-sm animate-ken-burns transition-all duration-700"
        />
      </div>

      {/* Atmospheric Gradient & Emerald Tint Scrim */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-slate-950/75 via-emerald-950/35 to-slate-950/90" />

      <div className="relative z-10 max-w-3xl mx-auto">
        <header className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium tracking-wide mb-3 backdrop-blur-md">
            Creator Suite v1
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight uppercase drop-shadow">
            ronFrame Studio
          </h1>
          <p className="text-slate-300 mt-2 text-sm">
            Generate AI visuals &amp; multi-voice scripts directly in your browser.
          </p>
        </header>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 bg-slate-900/70 backdrop-blur-xl p-1.5 rounded-2xl border border-white/10 shadow-2xl">
          <button
            onClick={() => setTab("image")}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition ${
              tab === "image"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:text-white hover:bg-white/5"
            }`}
          >
            Image Generator
          </button>
          <button
            onClick={() => setTab("voice")}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition ${
              tab === "voice"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:text-white hover:bg-white/5"
            }`}
          >
            Voiceover (TTS)
          </button>
          <button
            onClick={() => setTab("video")}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition ${
              tab === "video"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/60"
                : "text-slate-300 hover:text-white hover:bg-white/5"
            }`}
          >
            Image-to-Video
          </button>
        </div>

        {/* Image Generator Panel */}
        {tab === "image" && (
          <section className="bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-medium text-slate-200">
                Image Prompt (9:16 Vertical)
              </label>
              <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-medium">
                {imagesLeft} / {DAILY_LIMIT} free today
              </span>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="w-full bg-slate-950/75 border border-white/10 rounded-2xl p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/70"
              placeholder="Describe the image you want to generate..."
            />

            <button
              onClick={handleGenerateImage}
              disabled={imagesLeft <= 0 || loadingImg}
              className={`w-full py-3.5 rounded-2xl font-semibold text-sm transition ${
                imagesLeft <= 0
                  ? "bg-slate-800/80 text-slate-500 cursor-not-allowed border border-white/5"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/50"
              }`}
            >
              {imagesLeft <= 0
                ? "Daily Free Limit Reached — Come Back Tomorrow"
                : loadingImg
                ? "Generating..."
                : "Generate Image (Free)"}
            </button>

            {imageUrl && (
              <div className="pt-4 space-y-3">
                <img
                  src={imageUrl}
                  alt={prompt}
                  onLoad={() => setLoadingImg(false)}
                  onError={() => setLoadingImg(false)}
                  className="w-full max-w-sm mx-auto rounded-2xl border border-white/15 shadow-2xl"
                />
                <div className="text-center">
                  <a
                    href={imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    download="ronframe-image.png"
                    className="inline-block px-5 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-sm font-medium transition"
                  >
                    Open / Download HD
                  </a>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Voiceover Panel */}
        {tab === "voice" && (
          <section className="bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl">
            <label className="block text-sm font-medium text-slate-200">
              Select Voice
            </label>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="w-full bg-slate-950/75 border border-white/10 rounded-2xl p-3.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-400/70"
            >
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>

            <label className="block text-sm font-medium text-slate-200">
              Script Text
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              className="w-full bg-slate-950/75 border border-white/10 rounded-2xl p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/70"
              placeholder="Paste your voiceover script..."
            />

            <div className="flex gap-3">
              <button
                onClick={handleSpeak}
                className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition shadow-lg shadow-emerald-950/50"
              >
                {speaking ? "Speaking..." : "Generate & Play Voice"}
              </button>
              <button
                onClick={() => {
                  window.speechSynthesis.cancel();
                  setSpeaking(false);
                }}
                className="px-5 py-3.5 rounded-2xl bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-sm font-medium transition"
              >
                Stop
              </button>
            </div>
          </section>
        )}

        {/* Image-to-Video Panel (Credit-Locked) */}
        {tab === "video" && (
          <section className="bg-slate-900/70 backdrop-blur-xl border border-white/10 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-xs font-medium uppercase tracking-wider">
              Pro Credits
            </div>
            <h2 className="text-xl font-semibold">Image-to-Video Engine</h2>
            <p className="text-slate-300 text-sm max-w-md mx-auto">
              Turn any generated 9:16 visual into a cinematic moving clip for
              TikTok, Reels, and Shorts. Credit packs unlock soon.
            </p>
            <button
              disabled
              className="px-6 py-3 rounded-2xl bg-slate-800/80 text-slate-500 border border-white/5 text-sm font-medium cursor-not-allowed"
            >
              Credits Coming Soon
            </button>
          </section>
        )}
      </div>
    </main>
  );
}