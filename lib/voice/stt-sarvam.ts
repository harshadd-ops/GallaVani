/**
 * Tier-1 speech-to-text: record one turn with MediaRecorder (works in every modern browser, incl. Firefox/Safari)
 * and send it to /api/stt (Sarvam). Auto-stops after ~1.2 s of silence following speech.
 */

export class RecorderSTT {
  private rec: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private raf = 0;
  active = false;

  async start(lang: string, onText: (t: string) => void, onError: (e: string) => void, onLevel?: (speaking: boolean) => void, onEnd?: () => void) {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      onError("not-allowed");
      onEnd?.();
      return;
    }
    const chunks: Blob[] = [];
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    this.rec.onstop = async () => {
      this.cleanup();
      const blob = new Blob(chunks, { type: this.rec?.mimeType || "audio/webm" });
      try {
        const res = await fetch(`/api/stt?lang=${encodeURIComponent(lang)}`, { method: "POST", body: blob });
        const j = await res.json();
        if (res.ok && j.transcript) onText(j.transcript);
        else onError(j.status === "not set" ? "key-not-set" : "stt-failed");
      } catch {
        onError("stt-failed");
      }
      onEnd?.();
    };
    this.rec.start();
    this.active = true;

    // silence detection
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    const an = this.ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    let spoke = false;
    let quietSince = performance.now();
    const started = performance.now();
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += (v - 128) * (v - 128);
      const rms = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (rms > 9) {
        if (!spoke) onLevel?.(true);
        spoke = true;
        quietSince = now;
      }
      if ((spoke && now - quietSince > 1200) || now - started > 15000 || (!spoke && now - started > 7000)) {
        onLevel?.(false);
        this.stop();
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rec && this.rec.state !== "inactive") this.rec.stop();
    this.active = false;
  }

  private cleanup() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => undefined);
    this.stream = null;
    this.ctx = null;
  }
}
