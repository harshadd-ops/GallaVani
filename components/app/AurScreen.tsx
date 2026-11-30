"use client";

import { useEffect, useState } from "react";
import { useApp } from "./context";
import { Avatar, ScreenTitle, Segmented, Sheet, Toggle, field, usePhone } from "./ui";
import type { CatalogItem, Unit } from "@/lib/types";
import { formatRupees } from "@/lib/ledger/money";
import { ttsVoiceLabel } from "@/lib/voice/tts";
import type { NoiseLevel } from "@/lib/voice/noise";
import {
  BagIcon, ChartIcon, ChevronLeft, ChevronRight, DownloadIcon, EyeOffIcon, GlobeIcon, InfoIcon, MicIcon, NoiseIcon,
  PlayIcon, PlusIcon, ResetIcon, SearchIcon, SpeakerIcon, StopIcon,
} from "./icons";

export function AurScreen() {
  const phone = usePhone();
  if (phone.sub === "items") return <ItemsScreen />;
  if (phone.sub === "about") return <AboutScreen />;
  return <Settings />;
}

function Settings() {
  const { api, ui } = useApp();
  const phone = usePhone();
  const s = api.settings;
  const o = s.owner;
  const c = api.config;
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="space-y-5 px-4 pb-8">
      <ScreenTitle eyebrow="Settings · सेटिंग" title={<>Aur</>} />
      <button onClick={phone.openProfile}
        className="-mt-2 flex w-full items-center gap-3 rounded-[1.25rem] border-2 border-lumen-dark bg-white px-4 py-3.5 text-left transition-colors hover:border-vast">
        <Avatar name={o.ownerName || o.shopName || "GV"} tone="dark" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.0625rem] font-semibold leading-tight">{o.shopName}</span>
          <span className="mt-0.5 block truncate text-[.8125rem] text-muted">{o.ownerName}{o.phone ? ` · ${o.phone}` : ""}</span>
          {(o.address || o.upiId) && <span className="block truncate text-[.75rem] text-muted">{[o.address, o.upiId ? `UPI: ${o.upiId}` : ""].filter(Boolean).join(" · ")}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[.8125rem] font-semibold text-muted">Edit <ChevronRight size={16} /></span>
      </button>
      <div className="space-y-2">
        <Toggle on={s.privacy} onChange={(v) => api.actions.updateSettings({ privacy: v })} icon={<EyeOffIcon size={20} />} label="Chupke mode"
          hint="Baaki ki raqam zor se nahi boli jaati, screen pe dhundhli rehti hai. Bolke bhi: “chupke mode chalu”." />
        <Toggle on={s.handsFree} onChange={(v) => api.actions.updateSettings({ handsFree: v })} icon={<MicIcon size={20} />} label="Hands-free"
          hint="Sawaal ke baad mic khud chalu hota hai, “haan” bolne ke liye." />
        <Toggle on={s.muted} onChange={(v) => api.actions.updateSettings({ muted: v })} icon={<SpeakerIcon size={20} />} label="Awaaz band"
          hint="App bolegi nahi, sirf screen pe dikhayegi." />
      </div>

      <section>
        <p className="eyebrow mb-2 flex items-center gap-1.5"><GlobeIcon size={14} /> Mic ki bhasha</p>
        <Segmented label="Mic ki bhasha" value={s.lang} onChange={(v) => api.actions.updateSettings({ lang: v })}
          options={[{ v: "hi-IN", t: "हिंदी" }, { v: "en-IN", t: "Hinglish" }]} />
      </section>

      <section>
        <p className="eyebrow mb-2 flex items-center gap-1.5"><NoiseIcon size={14} /> Shor test (speaker se bazaar ki awaaz)</p>
        <Segmented<NoiseLevel> label="Shor test" value={api.noise} onChange={(v) => api.actions.setNoise(v)}
          options={[{ v: 0, t: "Band" }, { v: 1, t: "Halka" }, { v: 2, t: "Bazaar" }, { v: 3, t: "Tez" }]} />
        <p className="mt-1.5 text-[.8125rem] text-muted">Shor chalu karke boliye: dekhiye bheed mein bhi bill sahi aata hai ya sawaal poochha jaata hai.</p>
      </section>

      <nav className="divide-y divide-[var(--dark-10)] rounded-[1rem] bg-panel" aria-label="Aur">
        <Link icon={<BagIcon size={20} />} label="Saamaan aur daam" hint={`${api.catalog.length} items · daam yahin se aate hain`} onClick={() => phone.setSub("items")} />
        <Link icon={<InfoIcon size={20} />} label="GallaVani kya hai?" hint="2 minute mein samjhiye" onClick={() => phone.setSub("about")} />
        <Link icon={api.touring ? <StopIcon size={18} /> : <PlayIcon size={18} />} label={api.touring ? "Tour rokein" : "45-second tour"} hint="Bina mic ke poora flow dekhiye"
          onClick={() => { ui.setTab("bolo"); void api.actions.runTour(); }} />
        <a href="/eval" target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5">
          <span className="grid size-10 place-items-center rounded-full bg-lumen"><ChartIcon size={20} /></span>
          <span className="flex-1"><span className="block font-semibold">Accuracy jaanch (eval)</span><span className="block text-[.8125rem] text-muted">232 vaakya, live chalaiye</span></span>
          <ChevronRight size={18} className="text-muted" />
        </a>
      </nav>

      <section>
        <p className="eyebrow mb-2">Engine</p>
        <div className="space-y-2 rounded-[1rem] border-2 border-[var(--dark-10)] p-4 text-[.9375rem]">
          <label className="flex items-center justify-between gap-3">Mic
            <select className="rounded-[.6rem] border-2 border-lumen-dark bg-white px-2 py-1.5 text-[.875rem]" value={s.sttEngine} onChange={(e) => api.actions.updateSettings({ sttEngine: e.target.value as "webspeech" | "sarvam" })}>
              <option value="webspeech">Browser (free)</option>
              <option value="sarvam" disabled={c?.stt.sarvam !== "ready"}>Sarvam{c?.stt.sarvam !== "ready" ? " (key nahi)" : ""}</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-3">Awaaz
            <select className="rounded-[.6rem] border-2 border-lumen-dark bg-white px-2 py-1.5 text-[.875rem]" value={s.ttsEngine === "sarvam" && c?.tts.sarvam === "ready" ? "sarvam" : "device"} onChange={(e) => api.actions.updateSettings({ ttsEngine: e.target.value as "device" | "sarvam", ttsExplicit: true })}>
              <option value="device">Phone ki awaaz (free)</option>
              <option value="sarvam" disabled={c?.tts.sarvam !== "ready"}>Sarvam Indian voice{c?.tts.sarvam !== "ready" ? " (key nahi)" : ""}</option>
            </select>
          </label>
          <EngineStatus />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2">
        {confirmReset ? (
          <button className="btn btn--sm !bg-[var(--error-bg)] !text-pulse" onClick={() => { void api.actions.resetDemo(); setConfirmReset(false); ui.setTab("bolo"); }}>Haan, reset</button>
        ) : (
          <button className="btn btn--sm btn--ghost" onClick={() => setConfirmReset(true)}><ResetIcon size={16} /> Demo reset</button>
        )}
        <button className="btn btn--sm btn--ghost" onClick={async () => {
          const j = await api.actions.exportJSON();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([j], { type: "application/json" }));
          a.download = `gallavani-khata-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
        }}><DownloadIcon size={16} /> Backup</button>
      </section>
      <p className="text-center text-[.75rem] text-muted">Saara khata isi phone mein (IndexedDB). Internet ke bina bhi chalta hai.</p>
    </div>
  );
}

function Link({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
      <span className="grid size-10 place-items-center rounded-full bg-lumen">{icon}</span>
      <span className="flex-1"><span className="block font-semibold">{label}</span><span className="block text-[.8125rem] text-muted">{hint}</span></span>
      <ChevronRight size={18} className="text-muted" />
    </button>
  );
}

function EngineStatus() {
  const { api } = useApp();
  const c = api.config;
  const [voice, setVoice] = useState("device");
  useEffect(() => {
    const update = () => setVoice(ttsVoiceLabel().slice(0, 24));
    update();
    if (typeof speechSynthesis !== "undefined") {
      speechSynthesis.addEventListener("voiceschanged", update);
      return () => speechSynthesis.removeEventListener("voiceschanged", update);
    }
  }, []);
  const row = (k: string, v: string, ok: boolean) => (
    <div className="flex justify-between gap-2"><span className="text-muted">{k}</span><span className={ok ? "text-[var(--success-fg)]" : "text-muted"}>{v}</span></div>
  );
  const sarvamMic = api.settings.sttEngine === "sarvam" && c?.stt.sarvam === "ready";
  return (
    <div className="mono mt-2 space-y-1 border-t border-[var(--dark-10)] pt-2 !text-[.75rem]">
      {row("STT", api.mic === "unsupported" && !sarvamMic ? "browser unsupported" : sarvamMic ? `Sarvam ${c?.stt.model ?? "saaras:v4"}` : `Browser ${api.settings.lang}`, api.mic !== "unsupported" || sarvamMic)}
      {row("Parser", "rules · on-device", true)}
      {row("AI assist", c ? (c.assist.status === "ready" ? `${c.assist.provider} ready` : "key not set") : "…", c?.assist.status === "ready")}
      {row("TTS", api.settings.ttsEngine === "sarvam" && c?.tts.sarvam === "ready" ? `Sarvam ${c.tts.model ?? "bulbul"}` : voice, true)}
      {row("Data", "on this device", true)}
    </div>
  );
}

// ── items ──────────────────────────────────────────────────────────────────────
const UNITS: Array<{ v: Unit; t: string }> = [{ v: "kg", t: "kg" }, { v: "L", t: "litre" }, { v: "pack", t: "packet" }, { v: "pc", t: "piece" }, { v: "dozen", t: "dozen" }];
const unitShort = (u: Unit) => (u === "pack" ? "pkt" : u === "dozen" ? "dz" : u);

function ItemsScreen() {
  const { api } = useApp();
  const phone = usePhone();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<CatalogItem | "new" | null>(null);
  const list = api.catalog
    .filter((c) => !q.trim() || `${c.name} ${c.nameHi} ${c.aliases.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 pt-3">
        <button onClick={() => phone.setSub(null)} className="grid size-10 place-items-center rounded-full bg-panel" aria-label="Wapas"><ChevronLeft size={20} /></button>
        <span className="text-[.9375rem] text-muted">Aur</span>
      </div>
      <ScreenTitle eyebrow={`${api.catalog.length} items · सामान`} title={<>Saamaan <em>&amp; daam</em></>}
        right={<button className="btn btn--sm btn--primary" onClick={() => setEdit("new")}><PlusIcon size={16} /> Naya</button>} />
      <div className="px-4">
        <p className="text-[.8125rem] leading-snug text-muted">Bill ka har daam yahin se aata hai. AI kabhi daam nahi banata.</p>
        <label className="relative mt-3 block">
          <span className="sr-only">Saamaan dhoondhein</span>
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"><SearchIcon size={18} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="atta, tel, Maggi…" className={`${field} pl-10`} />
        </label>
        <ul className="mt-2 divide-y divide-[var(--dark-10)]">
          {list.map((it) => (
            <li key={it.id}>
              <button className="flex w-full items-center justify-between gap-3 py-3 text-left" onClick={() => setEdit(it)}>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{it.name}{it.learned && <span className="ml-1.5 rounded-full bg-dawn px-1.5 py-0.5 text-[.6875rem] font-medium">naya</span>}</span>
                  <span className="block text-[.875rem] text-muted">{it.nameHi}</span>
                </span>
                <span className="shrink-0 text-right"><span className="money text-[1.0625rem]">{formatRupees(it.pricePaise)}</span><span className="text-[.8125rem] text-muted"> / {unitShort(it.unit)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ItemSheet item={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function ItemSheet({ item, onClose }: { item: CatalogItem | "new" | null; onClose: () => void }) {
  const { api } = useApp();
  const isNew = item === "new";
  const cur = item && item !== "new" ? item : null;
  const [name, setName] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [unit, setUnit] = useState<Unit>("kg");
  const [price, setPrice] = useState("");
  useEffect(() => {
    setName(cur?.name ?? "");
    setNameHi(cur?.nameHi ?? "");
    setUnit(cur?.unit ?? "kg");
    setPrice(cur ? String(cur.pricePaise / 100) : "");
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps

  const paise = Math.round(Number(price) * 100);
  const valid = name.trim() && Number.isFinite(paise) && paise > 0;
  const save = async () => {
    if (!valid) return;
    const n = name.trim();
    const next: CatalogItem = cur
      ? { ...cur, pricePaise: paise, nameHi: nameHi.trim() || cur.nameHi }
      : {
          id: `item_${n.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24)}_${Date.now().toString(36)}`,
          name: n, nameHi: nameHi.trim() || n, speak: n.toLowerCase(),
          aliases: [...new Set([n.toLowerCase(), ...n.toLowerCase().split(/\s+/).filter((w) => w.length > 3), nameHi.trim()].filter(Boolean))],
          unit, pricePaise: paise, maxQtyMilli: unit === "kg" || unit === "L" ? 50_000 : 100_000, learned: true,
        };
    await api.actions.saveItem(next);
    onClose();
  };
  return (
    <Sheet open={item !== null} onClose={onClose} title={isNew ? <>Naya <em>saamaan</em></> : <>{cur?.name} <em>ka daam</em></>} label="Saamaan">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {isNew && (
          <>
            <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">Naam (jaise bolte hain)</span><input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="jaise Parle-G biscuit" required /></label>
            <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">Hindi naam (optional)</span><input className={field} value={nameHi} onChange={(e) => setNameHi(e.target.value)} placeholder="पारले-जी" /></label>
            <div><span className="mb-1 block text-[.875rem] font-semibold">Kis hisaab se bikta hai</span>
              <div className="flex flex-wrap gap-2">{UNITS.map((u) => <button type="button" key={u.v} onClick={() => setUnit(u.v)} aria-pressed={unit === u.v} className={`rounded-full border-2 px-3 py-1.5 text-[.875rem] font-semibold ${unit === u.v ? "border-vast bg-vast text-lumen" : "border-lumen-dark bg-white"}`}>{u.t}</button>)}</div>
            </div>
          </>
        )}
        <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">Daam ₹ / {unitShort(cur?.unit ?? unit)}</span>
          <input className={`${field} money text-[1.5rem]`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))} placeholder="0" required />
        </label>
        <button className="btn btn--primary w-full" disabled={!valid}>Save</button>
      </form>
    </Sheet>
  );
}

// ── about ──────────────────────────────────────────────────────────────────────
function AboutScreen() {
  const { api, ui } = useApp();
  const phone = usePhone();
  return (
    <div className="pb-8">
      <div className="flex items-center gap-2 px-3 pt-3">
        <button onClick={() => phone.setSub(null)} className="grid size-10 place-items-center rounded-full bg-panel" aria-label="Wapas"><ChevronLeft size={20} /></button>
        <span className="text-[.9375rem] text-muted">Aur</span>
      </div>
      <div className="space-y-4 px-5 pt-3">
        <h2 className="font-serif text-[2.25rem] leading-[0.95] tracking-[-0.03em]">Bolke likho. <em>Khata pakka.</em></h2>
        <p className="text-[1.0625rem] leading-snug">GallaVani kirana counter ka voice khata hai. Haath mein aata ho aur chaar grahak khade hon, tab bhi ek saans mein bill boliye.</p>
        <ol className="space-y-3">
          {[
            ["Boliye", "Hindi ya Hinglish mein poora bill, ek baar mein."],
            ["Sudhaariye", "“nahi, do litre” bolte hi galti theek ho jaati hai."],
            ["Jawab dijiye", "Sirf shaky hissa poochha jaata hai: “Gali do wale ya paanch wale?”"],
            ["Pakka", "Main padh ke sunaati hoon. “Haan” bola, entry save, WhatsApp parchi taiyaar."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mono grid size-8 shrink-0 place-items-center rounded-full bg-vast !text-[.875rem] text-lumen">{i + 1}</span>
              <span><b>{t}.</b> <span className="text-muted">{d}</span></span>
            </li>
          ))}
        </ol>
        <ul className="space-y-1.5 rounded-[1rem] bg-panel p-4 text-[.9375rem]">
          <li>✓ Internet aur API key ke bina chalta hai</li>
          <li>✓ Daam sirf aapki list se, AI kabhi nahi banata</li>
          <li>✓ Koi entry delete nahi hoti, sirf ulti entry</li>
          <li>✓ Chupke mode: baaki zor se nahi bola jaata</li>
          <li>✓ Data aapke phone mein hi</li>
        </ul>
        <button className="btn btn--primary w-full" onClick={() => { ui.setTab("bolo"); void api.actions.runTour(); }}><PlayIcon size={16} /> 45-second tour dekhiye</button>
        <button className="btn btn--ghost w-full" onClick={phone.showWelcome}>Shuruaat wala parichay</button>
        <p className="text-center text-[.8125rem] text-muted">Scaler × Wispr Flow “India Runs on Voice” 2026 · Track 04 · Team Chanakya</p>
      </div>
    </div>
  );
}
