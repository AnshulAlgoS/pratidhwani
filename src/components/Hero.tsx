"use client";

import { useRef } from "react";

/** Night-sky hero. Rings of "echo" travel outward in 3D from a glowing orb; the whole disc leans toward the pointer. */
export function Hero({ title, sub }: { title: string; sub: string }) {
  const slab = useRef<HTMLDivElement>(null);

  function lean(e: React.PointerEvent<HTMLDivElement>) {
    const el = slab.current;
    if (!el) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${58 - y * 26}deg`);
    el.style.setProperty("--rz", `${x * 40}deg`);
  }
  function rest() {
    slab.current?.style.removeProperty("--rx");
    slab.current?.style.removeProperty("--rz");
  }

  return (
    <section className="hero" onPointerMove={lean} onPointerLeave={rest}>
      <div className="relative mx-auto grid max-w-5xl items-center gap-4 px-4 pb-14 pt-8 sm:grid-cols-[1.3fr_1fr] sm:pb-16 sm:pt-12">
        <div>
          <span className="chip glass">प्रतिध्वनि · echo reading</span>
          <h1 className="serif mt-4 text-4xl leading-[1.08] sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-prose text-base text-[#d9d6f5] sm:text-lg">{sub}</p>
          <div className="wave mt-6" aria-hidden="true">
            {Array.from({ length: 16 }, (_, k) => (
              <i key={k} style={{ ["--k" as string]: k }} />
            ))}
          </div>
        </div>
        <div className="stage mx-auto h-60 w-60 sm:h-80 sm:w-80" aria-hidden="true">
          <div ref={slab} className="slab">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} className="echo" style={{ ["--n" as string]: n, width: "100%", height: "100%" }} />
            ))}
            <div className="orb">प्र</div>
          </div>
        </div>
      </div>
    </section>
  );
}
