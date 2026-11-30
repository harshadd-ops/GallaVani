import type { Metadata, Viewport } from "next";
import "@fontsource/eb-garamond/400.css";
import "@fontsource/eb-garamond/400-italic.css";
import "@fontsource/eb-garamond/500.css";
import "@fontsource-variable/figtree";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://gallavani.duckdns.org";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "GallaVani",
  description:
    "Voice-first udhaar & cash ledger for Indian kirana counters. Speak one Hinglish sentence and get a checked, itemised entry. Works offline with zero API keys.",
  applicationName: "GallaVani",
  authors: [{ name: "Team Chanakya", url: "https://github.com/harshadd-ops/GallaVani" }],
  creator: "Team Chanakya",
  keywords: [
    "GallaVani",
    "kirana voice khata",
    "udhaar ledger",
    "Hinglish NLU",
    "voice bookkeeping",
    "India Runs on Voice",
    "Wispr Flow",
    "Scaler Hackathon Track 04",
    "offline-first kirana app",
  ],
  category: "BusinessApplication",
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "/llms.txt",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "GallaVani",
    title: "GallaVani",
    description:
      "Voice-first udhaar & cash ledger for Indian kirana counters. Speak one Hinglish sentence and get a checked, itemised entry. 100% on 202-utterance corpus, 96.7% held-out, zero API keys required.",
    images: [{ url: "/gallavani-logo.png", width: 1024, height: 1024, alt: "GallaVani emblem" }],
  },
  twitter: {
    card: "summary",
    title: "GallaVani",
    description:
      "Voice-first udhaar & cash ledger for Indian kirana counters. Offline-first Hinglish NLU, zero API keys required.",
    images: ["/gallavani-logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffeb",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "GallaVani",
      alternateName: "GallaVani · Bolke likho, khata pakka",
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Voice-First Kirana Udhaar & Cash Ledger (Track 04: Small Business)",
      operatingSystem: "Web, Android Chrome, Edge, Desktop Browser (Offline-First IndexedDB)",
      url: siteUrl,
      codeRepository: "https://github.com/harshadd-ops/GallaVani",
      inLanguage: ["hi-Latn", "hi-IN", "en-IN"],
      description:
        "Voice-first udhaar and cash ledger for Indian kirana counters. Converts a single spoken Hindi or Hinglish sentence into an itemised, integer-paise khata entry with mid-sentence self-correction, slot-level disambiguation, Chupke privacy mode, and one-step reversal undo. Works offline with zero API keys.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        description: "Free offline-first base tier with zero API keys required.",
      },
      featureList: [
        "Deterministic on-device Hinglish NLU rules engine (1.44 ms p50 / 2.84 ms p95 latency)",
        "Mid-sentence self-repair (nahi, matlab, sorry, galat, balki) with visual diff chips",
        "Slot-level disambiguation for duplicate customers and noisy ASR quantities",
        "Integer-paise & integer-milli-unit append-only IndexedDB (Dexie) event ledger",
        "Non-destructive reversal undo (audit trail preserved)",
        "Chupke (counter privacy) mode suppresses spoken customer debt balances",
        "Wispr Flow and OS dictation burst detector (12 chars / 50 ms + 600 ms settle)",
        "Zero-mic evaluation via 45-second guided tour, interactive sentence cards, and live /eval harness",
        "Measured 100% bill-exact on 202-utterance golden corpus and 96.7% (29/30) on unseen held-out set",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Does GallaVani require API keys or a microphone to run?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. Running `docker compose up --build` starts GallaVani on http://localhost:3000 with zero API keys and no .env file. Users without a microphone can press 'Play the 45-second tour', click any sample utterance card, type in the Likho box, or dictate via Wispr Flow / OS dictation.",
          },
        },
        {
          "@type": "Question",
          name: "How does GallaVani prevent AI hallucinations in financial ledger entries?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Money is owned strictly by deterministic code, never by AI. All amounts are calculated in integer paise and quantities in integer milli-units from the shop's local catalog. Optional cloud LLMs (Gemini or Claude) only clean up low-confidence text and never see or set prices.",
          },
        },
        {
          "@type": "Question",
          name: "What is GallaVani's measured accuracy on Hinglish kirana utterances?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "On the 202-utterance golden corpus (19 categories), GallaVani achieves 100% bill-exact accuracy, 100% safe-failure rate, and 0 silent money errors at 1.44 ms p50 / 2.84 ms p95 latency. On the 30-utterance unseen held-out set, it achieves 96.7% bill-exact accuracy (29/30). The codebase is verified by 94 passing Vitest unit and corpus tests.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi-Latn">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
