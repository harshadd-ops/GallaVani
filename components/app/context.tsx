"use client";

import { createContext, useContext } from "react";
import type { CounterApi } from "@/components/counter/useCounter";

export type Tab = "bolo" | "khata" | "aaj" | "aur";

export interface AppUi {
  tab: Tab;
  setTab: (t: Tab) => void;
  /** Send a sentence to the live phone app exactly as if it was spoken (used by landing "Try" buttons). */
  trySentence: (text: string) => void;
  /** Bring the phone into view (mobile/tablet: the app is already full-screen). */
  focusPhone: () => void;
}

export const AppCtx = createContext<{ api: CounterApi; ui: AppUi } | null>(null);

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error("useApp outside AppCtx");
  return v;
}

/** Tap-to-say samples, filtered by the conversation state. */
export const SAMPLES: Array<{ label: string; text: string; when: string[] }> = [
  { label: "Ramesh: atta + tel, galti sudhaar", text: "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Sunita ne ₹100 diye", text: "Sunita Devi ne sau rupaye diye", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Arif: naya item", text: "Arif ko ek packet Haldiram bhujia aur dhai kilo chini", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Ramesh Gali 5 ka baaki?", text: "Ramesh gali paanch ka baaki kitna hai", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "रमेश को दो मैगी", text: "रमेश शर्मा गली पांच के खाते में दो मैगी और आधा किलो चीनी", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Aaj ka hisaab", text: "aaj ka hisaab batao", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Pichli entry wapas", text: "pichli entry cancel karo", when: ["IDLE", "COMMITTED"] },
  { label: "“Gali do wale”", text: "Gali do wale", when: ["DISAMBIGUATING", "KEYPAD"] },
  { label: "“Pehla wala”", text: "pehla wala", when: ["DISAMBIGUATING", "KEYPAD"] },
  { label: "“Pachpan rupaye packet”", text: "pachpan rupaye packet", when: ["ASK_PRICE"] },
  { label: "“Haan, bhej do”", text: "Haan, bhej do", when: ["CONFIRMING"] },
  { label: "“Ek Maggi aur jodo”", text: "ek Maggi aur jodo", when: ["CONFIRMING"] },
  { label: "“Tel teen litre karo”", text: "tel teen litre karo", when: ["CONFIRMING"] },
  { label: "“Nahi, cancel”", text: "nahi cancel karo", when: ["CONFIRMING", "DISAMBIGUATING", "ASK_PRICE"] },
];
