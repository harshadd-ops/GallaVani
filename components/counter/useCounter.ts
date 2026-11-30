"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CatalogItem, Customer, ParseContext, ParseResult } from "@/lib/types";
import { initialState, reduce, type Chip, type Ctx, type Effect, type MachineEvent, type MachineState } from "@/lib/machine/counter";
import { buildReversal, dayStats, lastReversible, type InputSource, type LedgerEvent } from "@/lib/ledger/ledger";
import * as store from "@/lib/ledger/db";
import { parse } from "@/lib/nlu/parse";
import { parseNBest } from "@/lib/nlu/consensus";
import { WebSpeechSTT, webSpeechSupported, type Alt } from "@/lib/voice/stt-webspeech";
import { RecorderSTT } from "@/lib/voice/stt-sarvam";
import { speak, speechText, stopSpeaking } from "@/lib/voice/tts";
import { BazaarNoise, type NoiseLevel } from "@/lib/voice/noise";

export type MicState = "idle" | "listening" | "denied" | "unsupported" | "error";

export interface Config {
  assist: { status: "ready" | "not set"; provider: string | null; model: string | null };
  stt: { sarvam: "ready" | "not set"; model?: string | null };
  tts: { sarvam: "ready" | "not set"; model?: string | null; speaker?: string | null; lang?: string | null };
}

export interface OwnerProfile {
  shopName: string;
  ownerName: string;
  phone: string;
  address: string;
  upiId?: string;
}

export const DEFAULT_OWNER: OwnerProfile = {
  shopName: "GallaVani Kirana",
  ownerName: "Rajesh Sharma",
  phone: "+91 98201 44120",
  address: "Main Bazaar, Gali 2",
  upiId: "",
};

export interface Settings {
  privacy: boolean;
  lang: "hi-IN" | "en-IN";
  sttEngine: "webspeech" | "sarvam";
  ttsEngine: "device" | "sarvam";
  ttsExplicit?: boolean;
  muted: boolean;
  handsFree: boolean;
  owner: OwnerProfile;
}

const DEFAULT_SETTINGS: Settings = {
  privacy: false,
  lang: "hi-IN",
  sttEngine: "webspeech",
  ttsEngine: "sarvam",
  muted: false,
  handsFree: true,
  owner: DEFAULT_OWNER,
};

export interface Beat {
  id: number;
  chips: Chip[];
  parser?: string;
  latencyMs?: number;
}

export interface TurnLog {
  transcript: string;
  source: InputSource;
  intent: string;
  latencyMs: number;
  parser: string;
  at: number;
}

const toParseContext = (s: MachineState): ParseContext =>
  s.mode === "CONFIRMING" ? "CONFIRMING" : s.mode === "ASK_PRICE" ? "ASK_PRICE" : s.mode === "DISAMBIGUATING" || s.mode === "KEYPAD" ? "DISAMBIGUATING" : "IDLE";

export function useCounter() {
  const [ready, setReady] = useState(false);
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [machine, setMachine] = useState<MachineState>(initialState);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [config, setConfig] = useState<Config | null>(null);
  const [mic, setMic] = useState<MicState>("idle");
  const [interim, setInterim] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [beat, setBeat] = useState<Beat>({ id: 0, chips: [] });
  const [noise, setNoiseState] = useState<NoiseLevel>(0);
  const [lastTurn, setLastTurn] = useState<TurnLog | null>(null);
  const [touring, setTouring] = useState(false);

  const machineRef = useRef(machine);
  const dataRef = useRef({ events, customers, catalog });
  const settingsRef = useRef(settings);
  const configRef = useRef(config);
  const sttRef = useRef<WebSpeechSTT | null>(null);
  const recRef = useRef<RecorderSTT | null>(null);
  const noiseRef = useRef<BazaarNoise | null>(null);
  const lastSourceRef = useRef<InputSource>("typed");
  const beatSeq = useRef(0);
  const tourAbort = useRef(false);
  const settingsHydrated = useRef(false);
  const reversingIds = useRef(new Set<string>());
  const committedDrafts = useRef(new Set<string>());
  const transcriptSeq = useRef(0);
  const handleTranscriptRef = useRef<(alts: Alt[], source: InputSource, stt: "webspeech" | "sarvam" | "none") => Promise<void>>(async () => undefined);

  machineRef.current = machine;
  dataRef.current = { events, customers, catalog };
  settingsRef.current = settings;
  configRef.current = config;

  // ── boot ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    let savedTtsExplicit = false;
    try {
      const saved = localStorage.getItem("gv.settings");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Settings>;
        savedTtsExplicit = Boolean(parsed.ttsExplicit);
        const rawOwner: Partial<OwnerProfile> = parsed.owner && typeof parsed.owner === "object" ? parsed.owner : {};
        const cleanStr = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
        setSettings({
          ...DEFAULT_SETTINGS,
          ...parsed,
          owner: {
            shopName: cleanStr(rawOwner.shopName, DEFAULT_OWNER.shopName),
            ownerName: cleanStr(rawOwner.ownerName, DEFAULT_OWNER.ownerName),
            phone: cleanStr(rawOwner.phone, DEFAULT_OWNER.phone),
            address: cleanStr(rawOwner.address, DEFAULT_OWNER.address),
            upiId: cleanStr(rawOwner.upiId, DEFAULT_OWNER.upiId ?? ""),
          },
        });
      }
    } catch {
      /* ignore */
    }
    settingsHydrated.current = true;
    store
      .loadOrSeed()
      .then((s) => {
        if (!alive) return;
        setEvents(s.events);
        setCustomers(s.customers);
        setCatalog(s.catalog);
        setReady(true);
      })
      .catch(() => setReady(true));
    fetch("/api/config")
      .then((r) => r.json())
      .then((c: Config) => {
        if (!alive) return;
        setConfig(c);
        // Auto-select Sarvam Indian-accent TTS when SARVAM_API_KEY is configured and user hasn't forced device voice
        if (c.tts.sarvam === "ready" && !savedTtsExplicit) {
          setSettings((prev) => ({ ...prev, ttsEngine: "sarvam" }));
        }
      })
      .catch(() => undefined);
    if (!webSpeechSupported()) setMic("unsupported");
    return () => {
      alive = false;
      noiseRef.current?.stop();
      sttRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!settingsHydrated.current) return;
    try {
      localStorage.setItem("gv.settings", JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);

  const updateSettings = useCallback(
    (patch: Partial<Omit<Settings, "owner">> & { owner?: Partial<OwnerProfile> }) =>
      setSettings((s) => ({
        ...s,
        ...patch,
        owner: patch.owner ? { ...s.owner, ...patch.owner } : s.owner,
      })),
    [],
  );

  // ── listening ───────────────────────────────────────────────────────────────
  const stopListening = useCallback(() => {
    sttRef.current?.stop();
    recRef.current?.stop();
  }, []);

  const startListening = useCallback(() => {
    if (speakingRef.current) return;
    const s = settingsRef.current;

    const startWebSpeech = (lang: "hi-IN" | "en-IN") => {
      if (!webSpeechSupported()) {
        setMic("unsupported");
        return;
      }
      if (!sttRef.current) sttRef.current = new WebSpeechSTT();
      if (sttRef.current.active) return;
      setMic("listening");
      setMachine((m) => reduce(m, { type: "LISTEN_START" }, ctxNow()).state);
      let finalGot = false;
      sttRef.current.start(lang, {
        onInterim: (t) => setInterim(t),
        onFinal: (alts) => {
          finalGot = true;
          setInterim("");
          void handleTranscriptRef.current(alts, "voice", "webspeech");
        },
        onError: (code) => setMic(code === "not-allowed" || code === "service-not-allowed" ? "denied" : code === "unsupported" ? "unsupported" : "error"),
        onEnd: () => {
          setMic((m) => (m === "listening" ? "idle" : m));
          if (!finalGot) setMachine((m) => reduce(m, { type: "LISTEN_END" }, ctxNow()).state);
        },
      });
    };

    const useSarvam = (s.sttEngine === "sarvam" || !webSpeechSupported()) && configRef.current?.stt.sarvam === "ready";
    setInterim("");
    if (useSarvam) {
      if (!recRef.current) recRef.current = new RecorderSTT();
      if (recRef.current.active) return;
      setMic("listening");
      setMachine((m) => reduce(m, { type: "LISTEN_START" }, ctxNow()).state);
      let gotText = false;
      let fellBack = false;
      recRef.current.start(
        s.lang,
        (t) => {
          gotText = true;
          void handleTranscriptRef.current([{ transcript: t, confidence: 0.9 }], "voice", "sarvam");
        },
        (e) => {
          if (e === "not-allowed") {
            setMic("denied");
            setMachine((m) => reduce(m, { type: "LISTEN_END" }, ctxNow()).state);
            return;
          }
          if (webSpeechSupported()) {
            fellBack = true;
            setBeat({ id: ++beatSeq.current, chips: [{ icon: "🎙", text: "Sarvam mic nahi chala — Browser mic chalu", tone: "warn" }] });
            startWebSpeech(s.lang);
            return;
          }
          setMic("error");
          setMachine((m) => reduce(m, { type: "LISTEN_END" }, ctxNow()).state);
        },
        undefined,
        () => {
          if (!fellBack) {
            setMic((m) => (m === "listening" ? "idle" : m));
            if (!gotText) setMachine((m) => reduce(m, { type: "LISTEN_END" }, ctxNow()).state);
          }
        },
      );
      return;
    }
    startWebSpeech(s.lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speakingRef = useRef(false);

  // ── effects runner ──────────────────────────────────────────────────────────
  const ctxNow = (): Ctx => ({ ...dataRef.current, now: Date.now() });

  const runEffects = useCallback(
    async (effects: Effect[], source: InputSource) => {
      let wantListen = false;
      for (const e of effects) {
        if (e.type === "beat") {
          beatSeq.current += 1;
          setBeat({ id: beatSeq.current, chips: e.chips });
        } else if (e.type === "privacy") {
          setSettings((s) => ({ ...s, privacy: e.on }));
          settingsRef.current = { ...settingsRef.current, privacy: e.on };
        } else if (e.type === "commit") {
          await doCommit(e);
        } else if (e.type === "listen") {
          wantListen = true;
        }
      }
      const sayParts = effects.filter((e) => e.type === "say").flatMap((e) => (e.type === "say" ? e.parts : []));
      if (sayParts.length) {
        const s = settingsRef.current;
        const text = speechText(sayParts, s.privacy);
        stopListening();
        speakingRef.current = true;
        setSpeaking(true);
        noiseRef.current?.duck(true);
        await speak(text, {
          engine: s.ttsEngine === "sarvam" && configRef.current?.tts.sarvam === "ready" ? "sarvam" : "device",
          lang: "hi-IN",
          muted: s.muted,
        });
        noiseRef.current?.duck(false);
        speakingRef.current = false;
        setSpeaking(false);
      }
      if (wantListen && source === "voice" && settingsRef.current.handsFree && !tourAbortActive()) {
        // hands-free: mic re-arms for the answer / "haan"
        setTimeout(() => startListening(), 150);
      }
      if (machineRef.current.mode === "COMMITTED" || machineRef.current.mode === "ERROR") {
        setTimeout(() => dispatchRaw({ type: "ACK" }), 400);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [startListening, stopListening],
  );

  const tourAbortActive = () => tourAbort.current;

  async function doCommit(e: Extract<Effect, { type: "commit" }>) {
    if (e.draftId && committedDrafts.current.has(e.draftId)) return;
    let event = e.event;
    const revTargetId = event.kind === "REVERSAL" ? event.reversesId : undefined;
    if (revTargetId) {
      if (reversingIds.current.has(revTargetId)) return;
      reversingIds.current.add(revTargetId);
    }
    if (e.draftId) committedDrafts.current.add(e.draftId);
    try {
      if (revTargetId) {
        try {
          event = buildReversal(dataRef.current.events, revTargetId, event.source);
        } catch {
          return;
        }
      }
      if (e.newItems.length) {
        await store.addCatalogItems(e.newItems);
        const cat = [...dataRef.current.catalog, ...e.newItems.filter((n) => !dataRef.current.catalog.some((c) => c.id === n.id))];
        dataRef.current = { ...dataRef.current, catalog: cat };
        setCatalog(cat);
      }
      if (e.newCustomer && !event.customerId) {
        const c = await store.addCustomer(e.newCustomer.name, e.newCustomer.localityNo);
        const cs = [...dataRef.current.customers, c];
        dataRef.current = { ...dataRef.current, customers: cs };
        setCustomers(cs);
        event = { ...event, customerId: c.id };
      }
      const eventId = e.draftId ? `ev_${e.draftId}` : undefined;
      const saved = await store.appendEvent(event, Date.now(), eventId);
      if (!dataRef.current.events.some((x) => x.id === saved.id)) {
        const evs = [...dataRef.current.events, saved];
        dataRef.current = { ...dataRef.current, events: evs };
        setEvents(evs);
      }
    } finally {
      if (revTargetId) reversingIds.current.delete(revTargetId);
    }
  }

  const dispatchRaw = useCallback(
    (ev: MachineEvent, source: InputSource = "tap") => {
      if (ev.type !== "ACK" && ev.type !== "LISTEN_START" && ev.type !== "LISTEN_END" && ev.type !== "UTTERANCE") {
        transcriptSeq.current += 1;
      }
      const { state, effects } = reduce(machineRef.current, ev, ctxNow());
      machineRef.current = state;
      setMachine(state);
      return runEffects(effects, source);
    },
    [runEffects],
  );

  // ── transcripts → parse (rules, N-best, optional AI assist) → machine ───────
  const handleTranscript = useCallback(
    async (alts: Alt[], source: InputSource, stt: "webspeech" | "sarvam" | "none") => {
      const clean = alts.filter((a) => a.transcript.trim());
      if (!clean.length) return;
      const seq = ++transcriptSeq.current;
      lastSourceRef.current = source;
      const d = dataRef.current;
      const m = machineRef.current;
      const startDraftId = m.draft?.id ?? null;
      const opts = { catalog: d.catalog, customers: d.customers, state: toParseContext(m), draftItemIds: m.draft?.lines.map((l) => l.itemId!).filter(Boolean) };
      let p: ParseResult = parseNBest(clean, opts);
      let parser: "rules" | "rules+ai" = "rules";
      const weak = p.intent === "UNKNOWN" || (p.lines.some((l) => !l.itemId) && toParseContext(m) === "IDLE");
      if (weak && configRef.current?.assist.status === "ready" && toParseContext(m) === "IDLE") {
        try {
          const res = await fetch("/api/assist", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ text: clean[0].transcript, catalogHint: d.catalog.map((c) => c.name), customerHint: d.customers.map((c) => c.name) }),
          });
          const j = await res.json();
          // Ignore stale async assist response if counter state or utterance changed while waiting
          if (transcriptSeq.current !== seq || toParseContext(machineRef.current) !== "IDLE" || (machineRef.current.draft?.id ?? null) !== startDraftId) {
            return;
          }
          if (res.ok && j.clean) {
            const p2 = parse(j.clean, opts);
            if (p2.intent !== "UNKNOWN" && (p.intent === "UNKNOWN" || p2.confidence > p.confidence)) {
              p = { ...p2, latencyMs: p.latencyMs };
              parser = "rules+ai";
            }
          }
        } catch {
          if (transcriptSeq.current !== seq || toParseContext(machineRef.current) !== "IDLE" || (machineRef.current.draft?.id ?? null) !== startDraftId) {
            return;
          }
          /* assist is optional */
        }
      }
      setLastTurn({ transcript: clean[0].transcript, source, intent: p.intent, latencyMs: p.latencyMs, parser, at: Date.now() });
      await dispatchRaw({ type: "UTTERANCE", parse: p, transcript: clean[0].transcript, source, stt, parser }, source);
    },
    [dispatchRaw],
  );
  handleTranscriptRef.current = handleTranscript;

  const submitText = useCallback((text: string, source: InputSource) => handleTranscript([{ transcript: text, confidence: 1 }], source, "none"), [handleTranscript]);

  const toggleMic = useCallback(() => {
    if (mic === "listening") stopListening();
    else {
      stopSpeaking();
      startListening();
    }
  }, [mic, startListening, stopListening]);

  // ── noise ───────────────────────────────────────────────────────────────────
  const setNoise = useCallback((lvl: NoiseLevel) => {
    if (!noiseRef.current) noiseRef.current = new BazaarNoise();
    if (lvl === 0) noiseRef.current.stop();
    else noiseRef.current.start(lvl);
    setNoiseState(lvl);
  }, []);

  // ── guided tour (zero-mic judge path) ───────────────────────────────────────
  const runTour = useCallback(async () => {
    if (touring) {
      tourAbort.current = true;
      stopListening();
      stopSpeaking();
      setTouring(false);
      return;
    }
    tourAbort.current = false;
    setTouring(true);
    stopListening();
    stopSpeaking();
    await dispatchRaw({ type: "RESET" }, "tour");
    const steps: Array<{ text: string; onlyIfMode?: MachineState["mode"] }> = [
      { text: "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama" },
      { text: "Gali do wale" },
      { text: "Haan, bhej do" },
      { text: "Sunita Devi ne sau rupaye diye" },
      { text: "haan" },
      { text: "Ramesh gali paanch ka baaki kitna hai" },
      { text: "Arif ko ek packet Haldiram bhujia" },
      { text: "pachpan rupaye packet", onlyIfMode: "ASK_PRICE" },
      { text: "theek hai save karo" },
      { text: "aaj ka hisaab batao" },
    ];
    try {
      for (const step of steps) {
        if (tourAbort.current) break;
        if (step.onlyIfMode && machineRef.current.mode !== step.onlyIfMode) continue;
        await new Promise((r) => setTimeout(r, 900));
        if (tourAbort.current) break;
        if (step.onlyIfMode && machineRef.current.mode !== step.onlyIfMode) continue;
        await submitText(step.text, "tour");
      }
    } finally {
      setTouring(false);
    }
  }, [touring, dispatchRaw, stopListening, submitText]);

  // ── derived ─────────────────────────────────────────────────────────────────
  const stats = useMemo(() => dayStats(events), [events]);
  const lastSaved = useMemo(() => lastReversible(events), [events]);

  const actions = {
    dispatch: dispatchRaw,
    submitText,
    toggleMic,
    startListening,
    stopListening,
    setNoise,
    runTour,
    updateSettings,
    async resetDemo() {
      tourAbort.current = true;
      setTouring(false);
      stopListening();
      stopSpeaking();
      committedDrafts.current.clear();
      reversingIds.current.clear();
      transcriptSeq.current += 1;
      const s = await store.resetDemo();
      dataRef.current = { events: s.events, customers: s.customers, catalog: s.catalog };
      setEvents(s.events);
      setCustomers(s.customers);
      setCatalog(s.catalog);
      setMachine(initialState);
      machineRef.current = initialState;
      setBeat({ id: ++beatSeq.current, chips: [{ icon: "↺", text: "Demo shop reset" }] });
    },
    async eraseCustomer(id: string) {
      await store.eraseCustomer(id);
      const s = await store.loadOrSeed();
      dataRef.current = { ...dataRef.current, events: s.events, customers: s.customers };
      setEvents(s.events);
      setCustomers(s.customers);
      const cur = machineRef.current;
      const refsCustomer =
        cur.draft?.customerId === id ||
        cur.draft?.candidates.includes(id) ||
        (cur.answer?.kind === "balance" && cur.answer.customerId === id);
      if (refsCustomer) {
        transcriptSeq.current += 1;
        setMachine(initialState);
        machineRef.current = initialState;
      }
    },
    async addCustomer(name: string, localityNo?: number, phone?: string) {
      const clean = name.trim().replace(/\s+/g, " ");
      if (!clean) return null;
      let c = await store.addCustomer(clean, localityNo);
      if (phone?.trim()) {
        c = { ...c, phone: phone.replace(/\D/g, ""), waOptIn: true };
        await store.updateCustomer(c);
      }
      const cs = [...dataRef.current.customers, c];
      dataRef.current = { ...dataRef.current, customers: cs };
      setCustomers(cs);
      return c;
    },
    async updateCustomer(c: Customer) {
      await store.updateCustomer(c);
      const cs = dataRef.current.customers.map((x) => (x.id === c.id ? c : x));
      dataRef.current = { ...dataRef.current, customers: cs };
      setCustomers(cs);
    },
    /** Add a new catalog item or change an existing item's price (prices only ever come from here). */
    async saveItem(item: CatalogItem) {
      await store.addCatalogItems([item]);
      const exists = dataRef.current.catalog.some((c) => c.id === item.id);
      const cat = exists ? dataRef.current.catalog.map((c) => (c.id === item.id ? item : c)) : [...dataRef.current.catalog, item];
      dataRef.current = { ...dataRef.current, catalog: cat };
      setCatalog(cat);
    },
    async toggleWa(c: Customer) {
      const next = { ...c, waOptIn: !c.waOptIn };
      await store.updateCustomer(next);
      const cs = dataRef.current.customers.map((x) => (x.id === c.id ? next : x));
      dataRef.current = { ...dataRef.current, customers: cs };
      setCustomers(cs);
    },
    async reverse(id: string) {
      if (reversingIds.current.has(id)) return;
      reversingIds.current.add(id);
      try {
        const ev = buildReversal(dataRef.current.events, id, "tap");
        const saved = await store.appendEvent(ev);
        const evs = [...dataRef.current.events, saved];
        dataRef.current = { ...dataRef.current, events: evs };
        setEvents(evs);
        setBeat({ id: ++beatSeq.current, chips: [{ icon: "↶", text: "Entry wapas", tone: "warn" }] });
      } catch {
        /* already reversed */
      } finally {
        reversingIds.current.delete(id);
      }
    },
    exportJSON: store.exportJSON,
  };

  return { ready, events, customers, catalog, machine, settings, config, mic, interim, speaking, beat, noise, lastTurn, lastSaved, stats, touring, actions };
}

export type CounterApi = ReturnType<typeof useCounter>;
