"use client";

import { useEffect, useMemo, useState } from "react";
import { GROUP_LABEL, summarize, topWords, type Group } from "@/lib/cockpit";
import { languageOf } from "@/lib/passages";
import { Hero } from "@/components/Hero";
import { clearSessions, demoSessions, loadSessions, type Session } from "@/lib/store";

const GROUP_ORDER: Group[] = ["needs-words", "ready-sentence", "ready-story", "fluent"];

const GROUP_PLAN: Record<Group, string> = {
  "needs-words": "Small group, 10 minutes: drill the words below with the 🔊 buttons. Start here, they need you first.",
  "ready-sentence": "Give them the sentence passage on the tablet while you teach the other class.",
  "ready-story": "Give them the story passage. Listen to the next read together at the end of the day.",
  fluent: "Peer reading: let them read a story aloud to the “needs word practice” group.",
};

const GROUP_COLOR: Record<Group, string> = {
  "needs-words": "bg-[#ffe1de]",
  "ready-sentence": "bg-[#fff0c7]",
  "ready-story": "bg-[#e0e6ff]",
  fluent: "bg-[#d9f6ea]",
};

export default function TeacherPage() {
  const [live, setLive] = useState<Session[]>([]);
  const [showDemo, setShowDemo] = useState(true);
  const [ready, setReady] = useState(false);
  const [practice, setPractice] = useState<Record<string, string[]>>({});

  useEffect(() => {
    // Reading localStorage must wait until after mount (it does not exist on the server), so state is set here.
    const sessions = loadSessions();
    /* eslint-disable react-hooks/set-state-in-effect */
    setLive(sessions);
    setShowDemo(sessions.length === 0);
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const sessions = useMemo(() => [...live, ...(showDemo ? demoSessions() : [])], [live, showDemo]);
  const rows = useMemo(() => summarize(sessions), [sessions]);
  const words = useMemo(() => topWords(rows), [rows]);

  const needHelp = rows.filter((r) => r.group === "needs-words").length;
  const avg = rows.length ? Math.round((rows.reduce((a, r) => a + r.latestAccuracy, 0) / rows.length) * 100) : 0;

  async function generate(language: string) {
    const list = (words[language] ?? []).map((w) => w.word);
    const res = await fetch("/api/exercise", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, words: list }),
    });
    if (res.ok) {
      const data = (await res.json()) as { sentences: string[] };
      setPractice((p) => ({ ...p, [language]: data.sentences }));
    }
  }

  if (!ready) return null;

  return (
    <>
      <Hero
        title="Today's plan for your class."
        sub="Built from what each child read aloud. Start with the red group, they need you first."
      />
      <div className="mx-auto max-w-5xl space-y-7 px-4 py-8">
      <section className="card3d p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Students" value={String(rows.length)} />
          <Stat label="Need word practice" value={String(needHelp)} />
          <Stat label="Average accuracy" value={`${avg}%`} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" className="h-5 w-5 accent-[var(--ink)]" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} />
            Show sample class (demo data)
          </label>
          {live.length > 0 && (
            <button
              onClick={() => {
                clearSessions();
                setLive([]);
              }}
              className="key3d px-3 py-1" style={{ ["--depth" as string]: "4px" }}
            >
              Delete all results from this device
            </button>
          )}
          <span className="chip">{live.length} real reads saved on this device only</span>
        </div>
      </section>

      {rows.length === 0 && (
        <p className="card3d p-6 font-semibold">
          No reads yet. Let a child read on the Student page, or switch on the sample class above.
        </p>
      )}

      {GROUP_ORDER.map((g) => {
        const members = rows.filter((r) => r.group === g);
        if (members.length === 0) return null;
        return (
          <section key={g} className={`card3d p-5 ${GROUP_COLOR[g]}`}>
            <h2 className="serif text-3xl">
              {GROUP_LABEL[g]} <span className="font-sans text-lg font-bold">({members.length})</span>
            </h2>
            <p className="mt-1 text-sm font-medium">{GROUP_PLAN[g]}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {members.map((m) => (
                <li key={m.key} className="scene"><div className="soft lift rounded-2xl px-3 py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{m.name}</span>
                    <span className="chip">{languageOf(m.language)?.label}</span>
                  </div>
                  <div>
                    Level: {m.level} · {Math.round(m.latestAccuracy * 100)}%{m.wpm ? ` · ${m.wpm} wpm` : ""} · next: {m.next}
                  </div>
                  {m.practiceWords.length > 0 && <div className="mt-1 text-base">{m.practiceWords.join("  ·  ")}</div>}
                </div></li>
              ))}
            </ul>
          </section>
        );
      })}

      {Object.keys(words).length > 0 && (
        <section className="card3d p-5">
          <h2 className="serif text-3xl">Words the class stumbled on</h2>
          <div className="mt-3 space-y-4">
            {Object.entries(words).map(([language, list]) => (
              <div key={language}>
                <div className="flex items-center gap-3">
                  <h3 className="font-bold">{languageOf(language)?.label ?? language}</h3>
                  <button onClick={() => generate(language)} className="key3d orange px-3 py-1 text-sm" style={{ ["--depth" as string]: "4px" }}>
                    Write practice sentences
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xl">
                  {list.map((w) => (
                    <span key={w.word} className="soft rounded-full px-3 py-1">
                      {w.word} <span className="text-sm font-bold">×{w.count}</span>
                    </span>
                  ))}
                </div>
                {practice[language] && (
                  <ul className="mt-2 list-disc space-y-1 pl-6 text-xl">
                    {practice[language].map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="soft px-4 py-3">
      <div className="serif text-4xl">{value}</div>
      <div className="text-sm font-bold">{label}</div>
    </div>
  );
}
