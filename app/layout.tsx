import type { Metadata, Viewport } from "next";
import "@fontsource/eb-garamond/400.css";
import "@fontsource/eb-garamond/400-italic.css";
import "@fontsource/eb-garamond/500.css";
import "@fontsource-variable/figtree";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "GallaVani · Bolke likho, khata pakka",
  description:
    "Voice-first udhaar & cash ledger for Indian kirana counters. Speak one Hinglish sentence and get a checked, itemised entry. Works offline with zero API keys.",
  icons: {
    icon: [{ url: "/gallavani-icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "GallaVani · Bolke likho, khata pakka",
    description:
      "Voice-first udhaar & cash ledger for Indian kirana counters. Speak one Hinglish sentence and get a checked, itemised entry.",
    images: [{ url: "/gallavani-logo.png", width: 1024, height: 1024, alt: "GallaVani emblem" }],
  },
  twitter: {
    card: "summary",
    title: "GallaVani · Bolke likho, khata pakka",
    description:
      "Voice-first udhaar & cash ledger for Indian kirana counters.",
    images: ["/gallavani-logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffeb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi-Latn">
      <body>{children}</body>
    </html>
  );
}
