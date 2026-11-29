/**
 * OS-dictation burst detector (docs/design-system.md §6.2).
 * Wispr Flow, Gboard voice typing and OS dictation inject text as rapid synthetic bursts.
 * ≥12 chars arriving within 50 ms windows ⇒ it's dictation, not typing ⇒ auto-submit after 600 ms quiet.
 */
export const BURST_CHARS = 12;
export const BURST_WINDOW_MS = 50;
export const QUIET_MS = 600;

export function burstTracker() {
  let lastLen = 0;
  let lastAt = 0;
  let run = 0;
  return {
    onInput(len: number, now: number): boolean {
      const added = len - lastLen;
      if (added > 0 && now - lastAt < BURST_WINDOW_MS) run += added;
      else run = Math.max(0, added);
      lastLen = len;
      lastAt = now;
      // a single large paste/insert also counts (dictation engines often insert whole phrases)
      return run >= BURST_CHARS || added >= BURST_CHARS;
    },
    reset() {
      lastLen = 0;
      lastAt = 0;
      run = 0;
    },
  };
}
