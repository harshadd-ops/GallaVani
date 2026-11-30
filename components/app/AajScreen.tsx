"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./context";
import { ScreenTitle } from "./ui";
import { EventRow } from "./KhataScreen";
import { dayStats, startOfDay } from "@/lib/ledger/ledger";
import { formatRupees } from "@/lib/ledger/money";
import { downloadTextFile, localDateStamp, todayHisaabText } from "@/lib/ledger/receipt";
import { DownloadIcon, UndoIcon } from "./icons";

export function AajScreen() {
  const { api } = useApp();
  const priv = api.settings.privacy;
  const sod = startOfDay();
  const s = useMemo(() => dayStats(api.events, sod), [api.events, sod]);
  const list = useMemo(() => [...api.events].reverse().filter((e) => e.kind !== "OPENING"), [api.events]);
  const today = list.filter((e) => e.createdAt >= sod);
  const older = list.filter((e) => e.createdAt < sod);
  const z = s.zeroEditRate;
  const dateLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
  const [downloaded, setDownloaded] = useState(false);
  const dlTimer = useRef<number | null>(null);

  useEffect(() => () => { if (dlTimer.current) window.clearTimeout(dlTimer.current); }, []);

  const downloadHisaab = () => {
    const content = todayHisaabText(api.events, api.customers, s, api.settings.owner, sod);
    downloadTextFile(`gallavani-aaj-hisaab-${localDateStamp()}.txt`, content);
    setDownloaded(true);
    if (dlTimer.current) window.clearTimeout(dlTimer.current);
    dlTimer.current = window.setTimeout(() => setDownloaded(false), 2000);
  };

  return (
    <div className="pb-6">
      <ScreenTitle eyebrow={dateLabel} title={<>Aaj ka <em>hisaab</em></>}
        right={api.lastSaved ? <button className="btn btn--sm btn--ghost" onClick={() => api.actions.reverse(api.lastSaved!.id)}><UndoIcon size={16} /> Pichli wapas</button> : undefined} />
      <div className="px-4">
        <div className="grid grid-cols-2 gap-2">
          <Tile k="Udhaar diya" v={formatRupees(s.udhaarAddedPaise)} dark priv={priv} />
          <Tile k="Nagad aaya" v={formatRupees(s.jamaPaise)} priv={priv} />
          <Tile k="Bill" v={String(s.bills)} />
          <Tile k="Nagad bikri" v={formatRupees(s.cashSalesPaise)} priv={priv} />
        </div>
        <button onClick={downloadHisaab} className="btn btn--sm btn--ghost mt-2 w-full bg-white">
          <DownloadIcon size={16} /> {downloaded ? "Aaj ka hisaab download ho gaya ✓" : "Download aaj ka hisaab"}
        </button>
        <span className="sr-only" aria-live="polite">{downloaded ? "Aaj ka hisaab download ho gaya" : ""}</span>
        <div className="mt-2 rounded-[1.25rem] bg-panel px-4 py-3">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Pehli baar mein sahi (zero-edit)</p>
            <span className="money">{z === null ? "—" : `${z}%`}</span>
          </div>
          <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={z ?? 0} aria-valuetext={z === null ? "abhi koi voice bill nahi" : `${z} pratishat`} className="relative mt-2 h-2.5 rounded-full bg-[var(--dark-10)]">
            <div className="h-2.5 rounded-full transition-[width] duration-700" style={{ width: `${z ?? 0}%`, background: z === null ? "var(--dark-15)" : z >= 90 ? "var(--fathom)" : z >= 70 ? "var(--glow)" : "var(--flare)" }} />
            <div className="absolute top-[-3px] h-4 w-0.5 bg-vast" style={{ left: "90%" }} aria-hidden />
          </div>
          <p className="mono mt-1.5 !text-[.75rem] text-muted">lakshya 90% · {s.voiceBills} voice bill{s.medianSpeakToCommitMs ? ` · bol→save ${(s.medianSpeakToCommitMs / 1000).toFixed(1)}s` : ""}</p>
        </div>

        <h3 className="eyebrow mt-5">Aaj · {today.length} entry</h3>
        {today.length ? (
          <ol className="divide-y divide-[var(--dark-10)]">{today.map((e) => <EventRow key={e.id} e={e} showCustomer />)}</ol>
        ) : (
          <p className="mt-2 rounded-[1rem] bg-panel px-4 py-4 text-[.9375rem] text-muted">Aaj abhi koi entry nahi. Bolo tab mein mic dabaiye ya ▶ Tour chalaiye.</p>
        )}
        {older.length > 0 && (
          <>
            <h3 className="eyebrow mt-5">Pehle</h3>
            <ol className="divide-y divide-[var(--dark-10)]">{older.slice(0, 30).map((e) => <EventRow key={e.id} e={e} showCustomer />)}</ol>
          </>
        )}
        <p className="mt-4 text-[.8125rem] leading-snug text-muted">Koi entry kabhi delete nahi hoti. “Wapas” ek ulti entry jodta hai, taaki hisaab ka poora record bana rahe.</p>
      </div>
    </div>
  );
}

function Tile({ k, v, dark, priv }: { k: string; v: string; dark?: boolean; priv?: boolean }) {
  return (
    <div className={`rounded-[1.25rem] px-4 py-3 ${dark ? "bg-fathom text-lumen" : "bg-panel"}`}>
      <div className={`text-[.75rem] font-medium tracking-[.06em] uppercase ${dark ? "text-[var(--light-70)]" : "text-muted"}`}>{k}</div>
      <div className={`mt-1 font-serif text-[1.75rem] leading-none tracking-[-0.02em] money ${priv ? "privacy-blur" : ""}`} tabIndex={priv ? 0 : undefined}>{v}</div>
    </div>
  );
}
