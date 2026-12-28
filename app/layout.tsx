import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ronframe-studio.vercel.app"),
  title: "ronFrame Studio | Free AI Image & Voiceover Generator",
  description:
    "Generate dark cinematic AI visuals, multi-voice text-to-speech scripts, and 9:16 creator content right in your browser.",
  keywords: [
    "ronFrame Studio",
    "AI image generator",
    "text to speech voiceover",
    "stoic voiceover generator",
    "9:16 AI visual maker",
  ],
  openGraph: {
    title: "ronFrame Studio | AI Creator Studio",
    description:
      "Generate AI images and multi-voice scripts directly in your browser.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">
        {children}
      </body>
    </html>
  );
}