"use client";

import dynamic from "next/dynamic";

/** IndexedDB + Web Speech live only in the browser, so the app renders client-side. */
const Shell = dynamic(() => import("@/components/app/Shell"), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-serif text-[2.5rem] tracking-[-0.03em]">
        Galla<em>Vani</em> <span className="text-[1rem] font-sans text-muted">khul raha hai…</span>
      </p>
    </div>
  ),
});

export default function ClientApp() {
  return <Shell />;
}
