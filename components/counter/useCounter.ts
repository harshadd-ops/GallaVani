"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CatalogItem, Customer, ParseContext, ParseResult } from "@/lib/types";
import { initialState, reduce, type Chip, type Ctx, type Effect, type MachineEvent, type MachineState } from "@/lib/machine/counter";
import { buildReversal, dayStats, type InputSource, type LedgerEvent } from "@/lib/ledger/ledger";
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
  stt: { sarvam: "ready" | "not set" };
  tts: { sarvam: "ready" | "not set" };
}

export interface Settings {
  privacy: boolean;
  lang: "hi-IN" | "en-IN";
  sttEngine: "webspeech" | "sarvam";
  ttsEngine: "device" | "sarvam";
  muted: boolean;
  handsFree: boolean;
}

const DEFAULT_SETTINGS: Settings = { privacy: false, lang: "hi-IN", sttEngine: "webspeech", ttsEngine: "device", muted: false, handsFree: true };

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
  const [lastSaved, setLastSaved] = useState<LedgerEvent | null>(null);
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
  const handleTranscriptRef = useRef<(alts: Alt[], source: InputSource, stt: "webspeech" | "sarvam" | "none") => Promise<void>>(async () => undefined);

  machineRef.current = machine;
  dataRef.current = { events, customers, catalog };
  settingsRef.current = settings;
  configRef.current = config;

  // ── boot ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    try {
      const saved = localStorage.getItem("gv.settings");
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
    } catch {
      /* ignore */
    }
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
      .then((c: Config) => alive && setConfig(c))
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
    try {
      localStorage.setItem("gv.settings", JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);

  // ── listening ───────────────────────────────────────────────────────────────
  const stopListening = useCallback(() => {
    sttRef.current?.stop();
    recRef.current?.stop();
  }, []);

  const startListening = useCallback(() => {
    if (speakingRef.current) return;
    const s = settingsRef.current;
    const useSarvam = (s.sttEngine === "sarvam" || !webSpeechSupported()) && configRef.current?.stt.sarvam === "ready";
    setInterim("");
    if (useSarvam) {
      if (!recRef.current) recRef.current = new RecorderSTT();
      if (recRef.current.active) return;
      setMic("listening");
      setMachine((m) => reduce(m, { type: "LISTEN_START" }, ctxNow()).state);
      recRef.current.start(
        s.lang,
        (t) => void handleTranscriptRef.current([{ transcript: t, confidence: 0.9 }], "voice", "sarvam"),
        (e) => setMic(e === "not-allowed" ? "denied" : "error"),
        undefined,
        () => setMic((m) => (m === "listening" ? "idle" : m)),
      );
      return;
    }
    if (!webSpeechSupported()) {
      setMic("unsupported");
      return;
    }
    if (!sttRef.current) sttRef.current = new WebSpeechSTT();
    if (sttRef.current.active) return;
    setMic("listening");
    setMachine((m) => reduce(m, { type: "LISTEN_START" }, ctxNow()).state);
    let finalGot = false;
    sttRef.current.start(s.lang, {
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
        await speak(text, { engine: s.ttsEngine === "sarvam" && configRef.current?.tts.sarvam === "ready" ? "sarvam" : "device", muted: s.muted });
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

  const tourAbortActive = () => false;

  async function doCommit(e: Extract<Effect, { type: "commit" }>) {
    let event = e.event;
    if (event.kind === "REVERSAL" && event.reversesId) {
      try {
        event = buildReversal(dataRef.current.events, event.reversesId, event.source);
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
    const saved = await store.appendEvent(event);
    const evs = [...dataRef.current.events, saved];
    dataRef.current = { ...dataRef.current, events: evs };
    setEvents(evs);
    if (saved.kind !== "REVERSAL") setLastSaved(saved);
  }

  const dispatchRaw = useCallback(
    (ev: MachineEvent, source: InputSource = "tap") => {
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
      lastSourceRef.current = source;
      const d = dataRef.current;
      const m = machineRef.current;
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
          if (res.ok && j.clean) {
            const p2 = parse(j.clean, opts);
            if (p2.intent !== "UNKNOWN" && (p.intent === "UNKNOWN" || p2.confidence > p.confidence)) {
              p = { ...p2, latencyMs: p.latencyMs };
              parser = "rules+ai";
            }
          }
        } catch {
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
      return;
    }
    tourAbort.current = false;
    setTouring(true);
    const steps = [
      "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama",
      "Gali do wale",
      "Haan, bhej do",
      "Sunita Devi ne sau rupaye diye",
      "haan",
      "Ramesh gali paanch ka baaki kitna hai",
      "Arif ko ek packet Haldiram bhujia",
      "pachpan rupaye packet",
      "theek hai save karo",
      "aaj ka hisaab batao",
    ];
    for (const s of steps) {
      if (tourAbort.current) break;
      await new Promise((r) => setTimeout(r, 900));
      await submitText(s, "tour");
    }
    setTouring(false);
  }, [touring, submitText]);

  // ── derived ─────────────────────────────────────────────────────────────────
  const stats = useMemo(() => dayStats(events), [events]);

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
      stopSpeaking();
      const s = await store.resetDemo();
      setEvents(s.events);
      setCustomers(s.customers);
      setCatalog(s.catalog);
      setMachine(initialState);
      machineRef.current = initialState;
      setLastSaved(null);
      setBeat({ id: ++beatSeq.current, chips: [{ icon: "↺", text: "Demo shop reset" }] });
    },
    async eraseCustomer(id: string) {
      await store.eraseCustomer(id);
      const s = await store.loadOrSeed();
      setEvents(s.events);
      setCustomers(s.customers);
    },
    async toggleWa(c: Customer) {
      const next = { ...c, waOptIn: !c.waOptIn };
      await store.updateCustomer(next);
      setCustomers((cs) => cs.map((x) => (x.id === c.id ? next : x)));
    },
    async reverse(id: string) {
      try {
        const ev = buildReversal(dataRef.current.events, id, "tap");
        const saved = await store.appendEvent(ev);
        const evs = [...dataRef.current.events, saved];
        dataRef.current = { ...dataRef.current, events: evs };
        setEvents(evs);
        setBeat({ id: ++beatSeq.current, chips: [{ icon: "↶", text: "Entry wapas", tone: "warn" }] });
      } catch {
        /* already reversed */
      }
    },
    exportJSON: store.exportJSON,
  };

  return { ready, events, customers, catalog, machine, settings, config, mic, interim, speaking, beat, noise, lastTurn, lastSaved, stats, touring, actions };
}

export type CounterApi = ReturnType<typeof useCounter>;
