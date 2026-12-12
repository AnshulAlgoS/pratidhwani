"use client";

import { useEffect, useMemo, useState } from "react";
import { GROUP_LABEL, summarize, topWords, type Group } from "@/lib/cockpit";
import { languageOf } from "@/lib/passages";
import { clearSessions, demoSessions, loadSessions, type Session } from "@/lib/store";

const GROUP_ORDER: Group[] = ["needs-words", "ready-sentence", "ready-story", "fluent"];

const GROUP_PLAN: Record<Group, string> = {
  "needs-words": "Small group, 10 minutes: drill the words below with the 🔊 buttons. Start here, they need you first.",
  "ready-sentence": "Give them the sentence passage on the tablet while you teach the other class.",
  "ready-story": "Give them the story passage. Listen to the next read together at the end of the day.",
  fluent: "Peer reading: let them read a story aloud to the “needs word practice” group.",
};

const GROUP_COLOR: Record<Group, string> = {
  "needs-words": "border-rose-300 bg-rose-50",
  "ready-sentence": "border-amber-300 bg-amber-50",
  "ready-story": "border-sky-300 bg-sky-50",
  fluent: "border-emerald-300 bg-emerald-50",
};

export default function TeacherPage() {
  const [live, setLive] = useState<Session[]>([]);
  const [showDemo, setShowDemo] = useState(true);
  const [ready, setReady] = useState(false);
  const [practice, setPractice] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const sessions = loadSessions();
    setLive(sessions);
    setShowDemo(sessions.length === 0);
    setReady(true);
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
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <h1 className="text-2xl font-bold">Today&apos;s plan for your class</h1>
        <p className="mt-1 text-stone-600">
          Built from what each child read aloud. Start with the red group, they need you first.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Students" value={String(rows.length)} />
          <Stat label="Need word practice" value={String(needHelp)} />
          <Stat label="Average accuracy" value={`${avg}%`} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} />
            Show sample class (demo data)
          </label>
          {live.length > 0 && (
            <button
              onClick={() => {
                clearSessions();
                setLive([]);
              }}
              className="rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-100"
            >
              Delete all results from this device
            </button>
          )}
          <span className="text-stone-500">{live.length} real reads saved on this device only</span>
        </div>
      </section>

      {rows.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-stone-600 ring-1 ring-stone-200">
          No reads yet. Let a child read on the Student page, or switch on the sample class above.
        </p>
      )}

      {GROUP_ORDER.map((g) => {
        const members = rows.filter((r) => r.group === g);
        if (members.length === 0) return null;
        return (
          <section key={g} className={`rounded-2xl border p-5 ${GROUP_COLOR[g]}`}>
            <h2 className="text-lg font-bold">
              {GROUP_LABEL[g]} <span className="font-normal text-stone-600">({members.length})</span>
            </h2>
            <p className="mt-1 text-sm text-stone-700">{GROUP_PLAN[g]}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {members.map((m) => (
                <li key={m.key} className="rounded-lg bg-white/80 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{m.name}</span>
                    <span className="text-stone-500">{languageOf(m.language)?.label}</span>
                  </div>
                  <div className="text-stone-600">
                    Level: {m.level} · {Math.round(m.latestAccuracy * 100)}%{m.wpm ? ` · ${m.wpm} wpm` : ""} · next: {m.next}
                  </div>
                  {m.practiceWords.length > 0 && <div className="mt-1 text-base">{m.practiceWords.join("  ·  ")}</div>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {Object.keys(words).length > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
          <h2 className="text-lg font-bold">Words the class stumbled on</h2>
          <div className="mt-3 space-y-4">
            {Object.entries(words).map(([language, list]) => (
              <div key={language}>
                <div className="flex items-center gap-3">
                  <h3 className="font-semibold">{languageOf(language)?.label ?? language}</h3>
                  <button onClick={() => generate(language)} className="rounded-full border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100">
                    Write practice sentences
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xl">
                  {list.map((w) => (
                    <span key={w.word} className="rounded-full bg-stone-100 px-3 py-1">
                      {w.word} <span className="text-sm text-stone-500">×{w.count}</span>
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
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-stone-600">{label}</div>
    </div>
  );
}
