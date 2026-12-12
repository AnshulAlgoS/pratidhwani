"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ChapterMeta } from "@/lib/library";

const BOARDS = [
  { id: "CBSE", label: "CBSE · NCERT" },
  { id: "Odisha", label: "Odisha Board · ଓଡ଼ିଆ" },
  { id: "ICSE", label: "ICSE" },
] as const;

export function LibraryBrowser({ chapters }: { chapters: ChapterMeta[] }) {
  const [board, setBoard] = useState<string>("CBSE");
  const [cls, setCls] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const ofBoard = useMemo(() => chapters.filter((c) => c.board === board), [chapters, board]);
  const classes = useMemo(() => [...new Set(ofBoard.map((c) => c.class))].sort((a, b) => a - b), [ofBoard]);
  const shown = ofBoard.filter((c) => cls === null || c.class === cls);

  async function copy(id: string) {
    const url = `${window.location.origin}/study/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      window.prompt("Copy this link for the student", url);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card3d flex flex-wrap gap-3 p-4">
        {BOARDS.map((b) => (
          <button
            key={b.id}
            onClick={() => {
              setBoard(b.id);
              setCls(null);
            }}
            className={`key3d px-5 py-2 ${board === b.id ? "on" : ""}`}
            style={{ ["--depth" as string]: "5px" }}
          >
            {b.label}
          </button>
        ))}
      </div>

      {board === "ICSE" ? (
        <section className="card3d p-6">
          <h2 className="serif text-2xl">ICSE books are not here, on purpose</h2>
          <p className="mt-2 max-w-prose">
            ICSE textbooks are published by private publishers and are copyrighted, so we do not copy them into the app.
            NCERT (CBSE) and the Odisha board publish their books for free educational use, so those are included.
          </p>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold">Class</span>
            <button onClick={() => setCls(null)} className={`chip ${cls === null ? "ok" : ""}`}>
              All
            </button>
            {classes.map((c) => (
              <button key={c} onClick={() => setCls(c)} className={`chip ${cls === c ? "ok" : ""}`}>
                {c}
              </button>
            ))}
          </div>

          <ul className="grid gap-5 sm:grid-cols-2">
            {shown.map((c) => (
              <li key={c.id} className="scene">
                <div className="card3d tilt flex h-full flex-col gap-3 p-5">
                  <div className="flex flex-wrap gap-2">
                    <span className="chip">Class {c.class}</span>
                    <span className="chip">{c.subject}</span>
                    <span className="chip off">{c.language === "or-IN" ? "ଓଡ଼ିଆ" : "English"}</span>
                  </div>
                  <h3 className="serif text-2xl leading-snug">
                    {c.no}. {c.title}
                  </h3>
                  <p className="text-sm">
                    {c.chunkCount} short passages · {c.source}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-3 pt-1">
                    <Link href={`/study/${c.id}`} className="key3d orange px-4 py-2 text-sm" style={{ ["--depth" as string]: "5px" }}>
                      Study this chapter →
                    </Link>
                    <button onClick={() => copy(c.id)} className="key3d px-4 py-2 text-sm" style={{ ["--depth" as string]: "5px" }}>
                      {copied === c.id ? "Link copied ✓" : "Assign: copy link"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
