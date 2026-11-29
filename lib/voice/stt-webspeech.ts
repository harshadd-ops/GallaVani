/**
 * Tier-0 speech-to-text: the browser Web Speech API (Chrome/Edge; free, zero-key).
 * One recognition per turn, N-best ×3 alternatives, interim text shown faint (Wispr: clean result at the pause).
 */

export interface Alt {
  transcript: string;
  confidence: number;
}

export interface SttHandlers {
  onInterim?: (text: string) => void;
  onFinal: (alts: Alt[]) => void;
  onError?: (code: string) => void;
  onEnd?: () => void;
  onLevel?: (speaking: boolean) => void;
}

type SR = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
};

function ctor(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function webSpeechSupported(): boolean {
  return ctor() !== null;
}

export class WebSpeechSTT {
  private rec: SR | null = null;
  private gotFinal = false;
  active = false;

  start(lang: string, h: SttHandlers) {
    const C = ctor();
    if (!C) {
      h.onError?.("unsupported");
      return;
    }
    this.stop();
    const rec = new C();
    rec.lang = lang;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    this.gotFinal = false;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const alts: Alt[] = [];
          for (let k = 0; k < r.length; k++) alts.push({ transcript: r[k].transcript, confidence: r[k].confidence });
          this.gotFinal = true;
          h.onFinal(alts);
        } else interim += r[0].transcript;
      }
      if (interim) h.onInterim?.(interim);
    };
    rec.onspeechstart = () => h.onLevel?.(true);
    rec.onspeechend = () => h.onLevel?.(false);
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      h.onError?.(e.error);
    };
    rec.onend = () => {
      this.active = false;
      this.rec = null;
      h.onEnd?.();
    };
    try {
      rec.start();
      this.rec = rec;
      this.active = true;
    } catch {
      h.onError?.("start-failed");
    }
  }

  stop() {
    if (this.rec) {
      try {
        this.rec.stop();
      } catch {
        /* already stopped */
      }
    }
  }

  abort() {
    if (this.rec) {
      try {
        this.rec.abort();
      } catch {
        /* ignore */
      }
      this.rec = null;
      this.active = false;
    }
  }
}
