"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useCounter } from "@/components/counter/useCounter";
import { AppCtx, type Tab } from "./context";
import { PhoneApp } from "./PhoneApp";
import { Landing } from "@/components/landing/Landing";

/**
 * One live engine, two presentations:
 *  - desktop (≥1024px): landing story on the left, the real phone app pinned on the right while you scroll;
 *  - phones and tablets: the app itself, full screen, nothing in the way.
 */
export default function Shell() {
  const api = useCounter();
  const [tab, setTab] = useState<Tab>("bolo");
  const frame = useRef<HTMLDivElement>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const focusPhone = useCallback(() => {
    const el = frame.current;
    if (!el) return;
    el.classList.remove("phone-ping");
    void el.offsetWidth;
    el.classList.add("phone-ping");
  }, []);

  const trySentence = useCallback(async (text: string) => {
    const a = apiRef.current;
    if (a.touring) return;
    setTab("bolo");
    focusPhone();
    if (a.machine.mode !== "IDLE" && a.machine.mode !== "COMMITTED") await a.actions.dispatch({ type: "RESET" }, "chip");
    await a.actions.submitText(text, "chip");
  }, [focusPhone]);

  const ui = useMemo(() => ({ tab, setTab, trySentence: (t: string) => void trySentence(t), focusPhone }), [tab, trySentence, focusPhone]);

  return (
    <AppCtx.Provider value={{ api, ui }}>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="max-lg:hidden">
          <Landing />
        </div>
        <aside aria-label="GallaVani phone app" className="[overflow-anchor:none] max-lg:fixed max-lg:inset-0 max-lg:z-10 max-lg:bg-panel lg:pr-[max(2rem,3vw)]">
          <div className="flex h-full items-center justify-center lg:sticky lg:top-0 lg:h-dvh">
            <div ref={frame} className="phone-frame relative h-full w-full max-w-[30rem] lg:h-[min(52rem,calc(100dvh-2.5rem))] lg:w-auto lg:max-w-none lg:aspect-[390/820] lg:rounded-[3.25rem] lg:border-[10px] lg:border-vast lg:bg-vast lg:shadow-[0_30px_60px_-20px_rgba(26,26,26,.45)]">
              <div className="h-full w-full overflow-clip max-lg:max-w-[30rem] lg:rounded-[2.5rem]">
                <PhoneApp />
              </div>
              <span aria-hidden className="pointer-events-none absolute top-2 left-1/2 hidden h-5 w-24 -translate-x-1/2 rounded-full bg-vast lg:block" />
            </div>
          </div>
        </aside>
      </div>
    </AppCtx.Provider>
  );
}
