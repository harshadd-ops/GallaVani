"use client";

import { useEffect, useRef, useState } from "react";
import { useApp, type Tab } from "./context";
import { Avatar, PhoneCtx, Sheet, field, rs, usePhone } from "./ui";
import { BoloScreen } from "./BoloScreen";
import { KhataScreen } from "./KhataScreen";
import { AajScreen } from "./AajScreen";
import { AurScreen } from "./AurScreen";
import { GallaVaniMark } from "@/components/ui/GallaVaniLogo";
import { Waveform } from "@/components/ui/Waveform";
import { burstTracker, QUIET_MS } from "@/lib/voice/burst";
import { balanceOf, isReversed, type LedgerEvent } from "@/lib/ledger/ledger";
import { downloadTextFile, localDateStamp, receiptText, waLink } from "@/lib/ledger/receipt";
import { BookIcon, CheckIcon, ClockIcon, CounterIcon, DownloadIcon, EyeIcon, EyeOffIcon, KeyboardIcon, MenuIcon, MicIcon, PlayIcon, SendIcon, StopIcon, WhatsAppIcon, XIcon } from "./icons";

const TABS: Array<{ id: Tab; label: string; hi: string; icon: (p: { size?: number }) => React.ReactNode }> = [
  { id: "bolo", label: "Bolo", hi: "बोलो", icon: CounterIcon },
  { id: "khata", label: "Khata", hi: "खाता", icon: BookIcon },
  { id: "aaj", label: "Aaj", hi: "आज", icon: ClockIcon },
  { id: "aur", label: "Aur", hi: "और", icon: MenuIcon },
];

/** The shopkeeper's phone app. Every control below is wired to the real engine, ledger and voice stack. */
export function PhoneApp() {
  const { api, ui } = useApp();
  const [receipt, setReceipt] = useState<LedgerEvent | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [sub, setSub] = useState<"items" | "about" | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // first-run welcome on real phones (desktop has the landing page beside the phone)
  useEffect(() => {
    try {
      if (!localStorage.getItem("gv.welcomed") && matchMedia("(max-width: 1023px)").matches) setWelcome(true);
    } catch { /* ignore */ }
  }, []);
  const closeWelcome = () => {
    setWelcome(false);
    try { localStorage.setItem("gv.welcomed", "1"); } catch { /* ignore */ }
  };

  // receipt sheet closes itself if its entry was reversed or erased
  useEffect(() => {
    if (receipt && (!api.events.some((e) => e.id === receipt.id) || isReversed(api.events, receipt.id))) setReceipt(null);
  }, [api.events, receipt]);

  // any conversation activity pulls the phone to the Bolo tab
  const mode = api.machine.mode;
  useEffect(() => {
    if (mode !== "IDLE" && mode !== "COMMITTED") ui.setTab("bolo");
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [ui.tab, customerId, sub]);
  // a new bill, or a just-saved one, always starts at the top of the screen
  const draftId = api.machine.draft?.id ?? null;
  const savedId = api.lastSaved?.id ?? null;
  useEffect(() => { scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); }, [draftId, savedId]);

  // desktop keys: hold Space to talk, Esc cancels, Ctrl+Z asks to undo the last entry
  const sheetOpen = profileOpen || !!receipt || welcome;
  useEffect(() => {
    let spaceDown = false;
    const editable = (el: Element | null) => !!el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") document.documentElement.dataset.input = "keyboard";
      if (sheetOpen) {
        if (e.key === "Escape") {
          setProfileOpen(false);
          setReceipt(null);
          if (welcome) closeWelcome();
        }
        return;
      }
      if (e.code === "Space" && !editable(document.activeElement) && !(document.activeElement instanceof HTMLButtonElement) && !e.repeat) {
        e.preventDefault();
        spaceDown = true;
        ui.setTab("bolo");
        api.actions.startListening();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !editable(document.activeElement)) {
        e.preventDefault();
        ui.setTab("bolo");
        void api.actions.dispatch({ type: "UNDO_REQUEST", source: "typed" }, "typed");
      }
      if (e.key === "Escape" && api.machine.draft) void api.actions.dispatch({ type: "TAP_CANCEL" });
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && spaceDown) { spaceDown = false; api.actions.stopListening(); }
    };
    const ptr = () => (document.documentElement.dataset.input = "pointer");
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerdown", ptr, true);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerdown", ptr, true);
    };
  }, [api.actions, api.machine.draft, sheetOpen, ui, welcome]);

  const phoneUi = {
    openReceipt: setReceipt,
    openCustomer: (id: string | null) => { setCustomerId(id); if (id) ui.setTab("khata"); },
    openProfile: () => setProfileOpen(true),
    customerId,
    sub,
    setSub,
    showWelcome: () => setWelcome(true),
  };

  return (
    <PhoneCtx.Provider value={phoneUi}>
      <div className="relative flex h-full flex-col overflow-clip bg-lumen text-vast" data-phone>
        <TopBar />
        <div ref={scroller} className={`phone-scroll relative flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] ${ui.tab === "bolo" ? "" : "pb-16"}`}>
          {!api.ready ? <div className="m-4 h-48 animate-pulse rounded-[1.5rem] bg-panel" /> :
            ui.tab === "bolo" ? <BoloScreen /> :
            ui.tab === "khata" ? <KhataScreen /> :
            ui.tab === "aaj" ? <AajScreen /> : <AurScreen />}
        </div>
        {ui.tab === "bolo" ? <Dock /> : <MiniMic />}
        <BottomNav />
        <Toast />
        <ReceiptSheet ev={receipt} onClose={() => setReceipt(null)} />
        <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
        <WelcomeSheet open={welcome} onClose={closeWelcome} />
      </div>
    </PhoneCtx.Provider>
  );
}

function TopBar() {
  const { api } = useApp();
  const phone = usePhone();
  const s = api.settings;
  const owner = s.owner;
  const initials = (owner.ownerName || owner.shopName || "GV").trim().split(/\s+/).filter(Boolean).map((w) => [...w][0] ?? "").slice(0, 2).join("").toUpperCase() || "GV";
  const status = api.mic === "listening" ? "Sun rahi hoon" : api.speaking ? "Bol rahi hai" : api.touring ? "Tour chal raha hai" : "Taiyaar";
  return (
    <header className="flex items-center gap-2.5 px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-2 lg:pt-8">
      <button onClick={phone.openProfile} aria-label={`Profile: ${owner.ownerName}, ${owner.shopName}`} title={`${owner.ownerName} · ${owner.shopName}`}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-vast font-serif text-[.9375rem] text-lumen">
        {initials}
      </button>
      <div className="min-w-0 flex-1">
        <div className="truncate font-serif text-[1.25rem] leading-none tracking-[-0.03em]">
          Galla<em>Vani</em> <span className="font-sans text-[.75rem] tracking-normal text-muted">· {owner.shopName}</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[.75rem] text-muted" aria-live="polite">
          <span className={`size-2 rounded-full ${api.mic === "listening" ? "animate-pulse bg-flare" : api.speaking ? "bg-fathom" : "bg-[var(--success-fg)]"}`} />
          {status} · offline-ready
        </div>
      </div>
      <button role="switch" aria-checked={s.privacy} onClick={() => api.actions.updateSettings({ privacy: !s.privacy })}
        className={`flex shrink-0 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[.8125rem] font-semibold ${s.privacy ? "border-fathom bg-fathom text-lumen" : "border-lumen-dark"}`}
        title="Chupke mode: baaki zor se nahi bola jaata">
        {s.privacy ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />} Chupke
      </button>
    </header>
  );
}

function Dock() {
  const { api } = useApp();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const burst = useRef(burstTracker());
  const quiet = useRef<number | null>(null);
  const listening = api.mic === "listening";
  const confirming = api.machine.mode === "CONFIRMING";

  useEffect(() => () => { if (quiet.current) window.clearTimeout(quiet.current); }, []);
  useEffect(() => { if (typing) input.current?.focus(); }, [typing]);

  const submit = (source: "typed" | "dictation") => {
    const t = (input.current?.value ?? text).trim();
    if (!t) return;
    setText("");
    burst.current.reset();
    if (quiet.current) window.clearTimeout(quiet.current);
    void api.actions.submitText(t, source);
  };
  const onInput = (v: string) => {
    setText(v);
    // OS dictation (Wispr Flow, Gboard voice) arrives as fast bursts: auto-send after a short quiet gap
    const isBurst = burst.current.onInput(v.length, performance.now());
    if (quiet.current) window.clearTimeout(quiet.current);
    if (isBurst) quiet.current = window.setTimeout(() => submit("dictation"), QUIET_MS);
  };
  const placeholder =
    confirming ? "“haan” / “nahi” / “ek Maggi aur jodo”" :
    api.machine.mode === "ASK_PRICE" ? "Daam, jaise “pachpan rupaye”" :
    api.machine.mode === "DISAMBIGUATING" || api.machine.mode === "KEYPAD" ? "Jawab likhiye…" :
    "Bill likhiye ya dictate kijiye…";

  return (
    <div className="border-t border-[var(--dark-10)] bg-lumen px-4 pt-2 pb-2">
      <div className="mono mb-1 h-4 truncate text-center !text-[.75rem] text-muted" aria-live="polite">
        {listening ? (api.interim ? `… ${api.interim}` : "Boliye, main sun rahi hoon…") : api.speaking ? "GallaVani bol rahi hai…" : confirming ? "“haan” boliye ya ✓ dabaiye" : "Mic dabaiye aur bill boliye"}
      </div>
      {confirming && (
        <div className="mb-2 grid grid-cols-[1fr_1.4fr] gap-2">
          <button className="btn !py-3.5 btn--ghost bg-white" onClick={() => api.actions.dispatch({ type: "TAP_CANCEL" })}><XIcon size={18} /> Nahi</button>
          <button className="btn !py-3.5 btn--glow" onClick={() => api.actions.dispatch({ type: "TAP_CONFIRM" })}><CheckIcon size={18} strokeWidth={3} /> Haan, save</button>
        </div>
      )}
      {typing ? (
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); submit("typed"); }}>
          <button type="button" onClick={() => setTyping(false)} className="grid size-12 shrink-0 place-items-center rounded-full bg-panel" aria-label="Likhna band"><XIcon size={18} /></button>
          <textarea ref={input} rows={1} value={text} placeholder={placeholder} aria-label="Bill likhiye"
            onChange={(e) => onInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit("typed"); } }}
            className="max-h-28 min-h-12 flex-1 resize-none rounded-[1.25rem] border-2 border-lumen-dark bg-white px-4 py-3 text-[1rem] leading-snug outline-none focus:border-vast" />
          <button className="grid size-12 shrink-0 place-items-center rounded-full bg-vast text-lumen disabled:opacity-40" disabled={!text.trim()} aria-label="Bhejo"><SendIcon size={18} /></button>
        </form>
      ) : (
        <div className="flex items-center justify-between">
          <button onClick={() => setTyping(true)} className="flex w-[5.5rem] flex-col items-center gap-0.5 text-[.75rem] font-semibold text-muted" aria-label="Likhke ya dictate karke bhejiye">
            <span className="grid size-12 place-items-center rounded-full bg-panel text-vast"><KeyboardIcon size={20} /></span>Likho
          </button>
          <button onClick={api.actions.toggleMic} aria-pressed={listening}
            aria-label={listening ? "Sunna band karein" : "Bolna shuru karein"}
            className={`grid size-[4.75rem] place-items-center rounded-full border-4 border-lumen shadow-[0_0_0_2px_var(--vast)] transition-colors ${listening ? "breathe bg-glow text-vast" : api.speaking ? "bg-fathom text-lumen" : "bg-vast text-lumen"}`}>
            {listening || api.speaking ? <Waveform live height={26} barWidth={3.5} gap={3} /> : <MicIcon size={32} />}
          </button>
          <button onClick={() => void api.actions.runTour()} className="flex w-[5.5rem] flex-col items-center gap-0.5 text-[.75rem] font-semibold text-muted" aria-label={api.touring ? "Tour rokein" : "Bina mic ke 45-second tour"}>
            <span className={`grid size-12 place-items-center rounded-full ${api.touring ? "bg-flare text-vast" : "bg-panel text-vast"}`}>{api.touring ? <StopIcon size={18} /> : <PlayIcon size={18} />}</span>{api.touring ? "Roko" : "Tour"}
          </button>
        </div>
      )}
    </div>
  );
}

function MiniMic() {
  const { api, ui } = useApp();
  return (
    <button onClick={() => { ui.setTab("bolo"); api.actions.startListening(); }} aria-label="Bolo: bill boliye"
      className="absolute right-4 bottom-[5.25rem] z-20 grid size-14 place-items-center rounded-full border-4 border-lumen bg-vast text-lumen shadow-[0_0_0_2px_var(--vast),var(--shadow-soft)]">
      <MicIcon size={24} />
    </button>
  );
}

function BottomNav() {
  const { ui } = useApp();
  const phone = usePhone();
  return (
    <nav aria-label="App" className="grid grid-cols-4 border-t border-[var(--dark-10)] bg-lumen px-2 pt-1.5 pb-[max(.5rem,env(safe-area-inset-bottom))]">
      {TABS.map((t) => {
        const active = ui.tab === t.id;
        return (
          <button key={t.id} aria-current={active ? "page" : undefined}
            onClick={() => { ui.setTab(t.id); if (t.id === "khata") phone.openCustomer(null); if (t.id === "aur") phone.setSub(null); }}
            className={`flex flex-col items-center gap-0.5 rounded-[1rem] py-1.5 text-[.75rem] font-semibold ${active ? "text-vast" : "text-[var(--dark-50)]"}`}>
            <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? "bg-dawn" : ""}`}>{t.icon({ size: 22 })}</span>
            <span>{t.label} <span className="font-normal">· {t.hi}</span></span>
          </button>
        );
      })}
    </nav>
  );
}

/** Undo / save feedback while the shopkeeper is on another tab. */
function Toast() {
  const { api, ui } = useApp();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!api.beat.id || ui.tab === "bolo") return;
    setShown(api.beat.id);
    const t = window.setTimeout(() => setShown(null), 3500);
    return () => window.clearTimeout(t);
  }, [api.beat.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (shown === null || shown !== api.beat.id || !api.beat.chips.length) return null;
  return (
    <div role="status" className="rise absolute inset-x-4 top-16 z-30 rounded-[1rem] bg-vast px-4 py-3 text-[.9375rem] font-medium text-lumen shadow-[var(--shadow-soft)]">
      {api.beat.chips.map((c) => `${c.icon} ${c.text}`).join(" · ")}
    </div>
  );
}

function ReceiptSheet({ ev, onClose }: { ev: LedgerEvent | null; onClose: () => void }) {
  const { api } = useApp();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    setSaved(false);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
  }, [ev?.id]);

  useEffect(() => () => {
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
  }, []);

  const c = ev ? api.customers.find((x) => x.id === ev.customerId) : undefined;
  const text = ev ? receiptText(ev, c, c ? balanceOf(api.events, c.id) : 0, api.settings.owner) : "";
  const blocked = !!c && !c.waOptIn;
  const downloadReceipt = () => {
    if (!ev) return;
    const slug = (c?.name ?? "nagad").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bill";
    const day = localDateStamp(ev.createdAt);
    const shortId = ev.id.slice(-4).replace(/[^a-z0-9]/gi, "");
    downloadTextFile(`parchi-${slug}-${day}${shortId ? `-${shortId}` : ""}.txt`, text);
    setSaved(true);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => setSaved(false), 2000);
  };
  const copyReceipt = () => {
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Sheet open={!!ev} onClose={onClose} title={<>{c ? c.name.split(" ")[0] : "Nagad"} <em>ki parchi</em></>} label="Parchi">
      <pre className="max-h-[16rem] overflow-auto rounded-[1rem] border-2 border-lumen-dark bg-white p-4 font-sans text-[.875rem] leading-relaxed whitespace-pre-wrap">{text}</pre>
      {blocked && (
        <div className="mt-3 rounded-[1rem] bg-[var(--warning-bg)] px-4 py-3 text-[.875rem] text-[var(--warning-fg)]">
          Is grahak ne WhatsApp ki anumati nahi di hai.
          <button className="btn btn--xs mt-2" onClick={() => c && void api.actions.toggleWa(c)}>Grahak ne haan bola: anumati chalu karein</button>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a className={`btn btn--glow !px-3 ${blocked ? "pointer-events-none opacity-50" : ""}`} aria-disabled={blocked} tabIndex={blocked ? -1 : undefined} href={blocked ? undefined : waLink(c?.phone, text)} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> WhatsApp</a>
        <button className="btn btn--ghost !px-3" onClick={downloadReceipt}><DownloadIcon size={16} /> {saved ? "Saved ✓" : "Download"}</button>
      </div>
      <button className="btn btn--sm btn--ghost mt-2 w-full" onClick={copyReceipt}>{copied ? "Copied ✓" : "Text copy karein"}</button>
      <p className="mt-2 text-[.75rem] text-muted" aria-live="polite">
        {saved ? "Parchi download ho gayi. " : copied ? "Parchi copy ho gayi. " : ""}
        Free wa.me link se jaata hai: koi per-message charge nahi. {ev && c && <>Abhi baaki: <span className="money">{rs(balanceOf(api.events, c.id))}</span></>}
      </p>
    </Sheet>
  );
}

function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useApp();
  const o = api.settings.owner;
  const [shopName, setShopName] = useState(o.shopName);
  const [ownerName, setOwnerName] = useState(o.ownerName);
  const [phone, setPhone] = useState(o.phone);
  const [address, setAddress] = useState(o.address);
  const [upiId, setUpiId] = useState(o.upiId ?? "");

  useEffect(() => {
    if (open) {
      setShopName(o.shopName);
      setOwnerName(o.ownerName);
      setPhone(o.phone);
      setAddress(o.address);
      setUpiId(o.upiId ?? "");
    }
  }, [open, o]);

  const valid = shopName.trim().length > 0 && ownerName.trim().length > 0;
  const save = () => {
    if (!valid) return;
    api.actions.updateSettings({
      owner: {
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        upiId: upiId.trim(),
      },
    });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={<>Dukaan <em>profile</em></>} label="Dukaan aur maalik profile">
      <div className="mb-2.5 flex items-center gap-3 rounded-[1rem] bg-panel px-3 py-2.5">
        <Avatar name={ownerName || shopName || "GV"} tone="dark" />
        <div className="min-w-0">
          <p className="truncate font-semibold leading-tight">{shopName || "Dukaan ka naam"}</p>
          <p className="truncate text-[.8125rem] text-muted">{ownerName || "Maalik ka naam"}{address ? ` · ${address}` : ""}</p>
        </div>
      </div>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label className="block"><span className="mb-0.5 block text-[.8125rem] font-semibold">Dukaan ka naam</span><input className={`${field} !py-2`} value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="jaise Sharma Kirana Store" required /></label>
        <label className="block"><span className="mb-0.5 block text-[.8125rem] font-semibold">Maalik ka naam</span><input className={`${field} !py-2`} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="jaise Rajesh Sharma" required /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="mb-0.5 block text-[.8125rem] font-semibold">Mobile</span><input className={`${field} !py-2 !text-[.9375rem]`} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.slice(0, 18))} placeholder="+91 98201..." /></label>
          <label className="block"><span className="mb-0.5 block text-[.8125rem] font-semibold">UPI ID</span><input className={`${field} !py-2 !text-[.9375rem]`} value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="shop@upi" /></label>
        </div>
        <label className="block"><span className="mb-0.5 block text-[.8125rem] font-semibold">Bazaar / pata</span><input className={`${field} !py-2`} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="jaise Main Bazaar, Gali 2" /></label>
        <button className="btn btn--primary mt-1 w-full" disabled={!valid}>Profile save karein</button>
      </form>
      <p className="mt-2 text-[.75rem] text-muted">Dukaan ka naam har WhatsApp parchi aur aaj ke hisaab mein dikhta hai.</p>
    </Sheet>
  );
}

function WelcomeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useApp();
  return (
    <Sheet open={open} onClose={onClose} title={<span className="inline-flex items-center gap-2.5"><GallaVaniMark size={30} /><span>Namaste! Main <em>GallaVani</em></span></span>} label="Parichay">
      <p className="text-[1.0625rem] leading-snug">Aapke counter ka <b>voice khata</b>. Bill boliye, main likh dungi.</p>
      <ol className="mt-3 space-y-2 text-[1rem]">
        <li className="flex gap-2.5"><span className="mono grid size-7 shrink-0 place-items-center rounded-full bg-vast text-lumen">1</span>Mic dabaiye, poora bill ek baar mein boliye</li>
        <li className="flex gap-2.5"><span className="mono grid size-7 shrink-0 place-items-center rounded-full bg-vast text-lumen">2</span>Main padh ke sunaungi, “haan” boliye</li>
        <li className="flex gap-2.5"><span className="mono grid size-7 shrink-0 place-items-center rounded-full bg-vast text-lumen">3</span>Khata update, WhatsApp parchi taiyaar</li>
      </ol>
      <div className="mt-4 grid gap-2">
        <button className="btn btn--primary" onClick={() => { onClose(); void api.actions.runTour(); }}><PlayIcon size={16} /> 45-second tour (mic nahi chahiye)</button>
        <button className="btn btn--glow" onClick={() => { onClose(); api.actions.startListening(); }}><MicIcon size={18} /> Khud boliye</button>
      </div>
    </Sheet>
  );
}
