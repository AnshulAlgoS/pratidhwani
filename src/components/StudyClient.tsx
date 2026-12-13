"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ConceptMap } from "./ConceptMap";
import { ReceiptBadge } from "./ReceiptBadge";
import type { PruneReceipt } from "@/lib/prune";
import { startRecording, type Recorder } from "@/lib/audio";
import { isGnaniLang, isTtsLang } from "@/lib/gnani-langs";
import type { Chapter } from "@/lib/library";
import { scoreReading, tokenize, type ReadingScore, type WordStatus } from "@/lib/scoring";
import { saveSession } from "@/lib/store";
import { Hero } from "@/components/Hero";

type Phase = "idle" | "recording" | "scoring";
type Lang = "en" | "hi" | "or";
const LANG_LABEL: Record<Lang, string> = { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" };
const TTS_FOR: Partial<Record<Lang, string>> = { en: "en-IN", hi: "hi-IN", or: "or-IN" };
const STATUS_LABEL: Record<WordStatus, string> = { correct: "read correctly", close: "almost", wrong: "different word", missed: "skipped" };

export function StudyClient({ chapter }: { chapter: Chapter }) {
  const speakable = isGnaniLang(chapter.language);
  const [i, setI] = useState(0);
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState<ReadingScore | null>(null);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<{ mode: "explain" | "quiz"; text: string; receipt: PruneReceipt | null } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [lang, setLang] = useState<Lang>(chapter.language === "or-IN" ? "or" : "en");
  const [gnani, setGnani] = useState(false);
  const recorder = useRef<Recorder | null>(null);

  const text = chapter.chunks[i];
  const total = chapter.chunks.length;
  const doneCount = Object.values(done).filter(Boolean).length;

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s) => setGnani(Boolean(s.gnani)))
      .catch(() => setGnani(false));
  }, []);

  function go(n: number) {
    setI(Math.max(0, Math.min(total - 1, n)));
    setScore(null);
    setAi(null);
    setError(null);
    setPhase("idle");
  }

  async function speak(t: string, code: string) {
    if (gnani && isTtsLang(code)) {
      try {
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t.slice(0, 300), language: code }) });
        if (res.ok) {
          const url = URL.createObjectURL(await res.blob());
          const a = new Audio(url);
          a.onended = () => URL.revokeObjectURL(url);
          await a.play();
          return;
        }
      } catch {
        /* browser voice below */
      }
    }
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(t);
      u.lang = code;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }
  }

  function finish(transcript: string, seconds: number, source: "live" | "demo") {
    const r = scoreReading(text, transcript, seconds);
    setScore(r);
    setPhase("idle");
    if (r.passed) setDone((d) => ({ ...d, [i]: true }));
    saveSession({ studentName: name.trim() || "Student", language: chapter.language, level: "story", passed: r.passed, accuracy: r.accuracy, wpm: r.wpm, practiceWords: r.practiceWords, source });
  }

  async function stopAndScore() {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    setPhase("scoring");
    try {
      const { wav, seconds } = await rec.stop();
      const form = new FormData();
      form.append("audio", wav, "clip.wav");
      form.append("language", chapter.language);
      const res = await fetch("/api/stt", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not understand the recording");
      finish(data.transcript ?? "", seconds, "live");
    } catch (e) {
      setPhase("idle");
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  async function toggleRecord() {
    setError(null);
    if (phase === "recording") return stopAndScore();
    setScore(null);
    try {
      recorder.current = await startRecording(() => void stopAndScore());
      setPhase("recording");
    } catch {
      setError("Microphone is not available. Allow microphone access, or try the demo read.");
    }
  }

  function demoRead() {
    setScore(null);
    const t = tokenize(text);
    const heard = t.flatMap((w, k) => (k === 2 && t.length > 4 ? [] : k === 5 && w.length > 3 ? [Array.from(w).slice(0, -1).join("")] : [w]));
    finish(heard.join(" "), Math.max(4, t.length * 0.5), "demo");
  }

  async function ask(mode: "explain" | "quiz") {
    setAiBusy(true);
    setAi(null);
    setError(null);
    try {
      const res = await fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chapterId: chapter.id, index: i, mode, lang }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI helper unavailable");
      setAi({ mode, text: data.text, receipt: data.receipt ?? null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI helper unavailable");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <>
      <Hero title={chapter.title} sub={`${chapter.board === "CBSE" ? "CBSE · NCERT" : "Odisha Board"} · Class ${chapter.class} ${chapter.subject} · Chapter ${chapter.no}`} />
      <div className="mx-auto max-w-5xl space-y-7 px-4 py-8">
        <section className="card3d grid gap-4 p-5 sm:grid-cols-[1fr_2fr] sm:items-end">
          <label className="text-sm font-bold">
            Student name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="First name only" className="field mt-1" />
          </label>
          <div>
            <div className="mb-1 flex justify-between text-sm font-bold">
              <span>
                Passage {i + 1} of {total}
              </span>
              <span>{doneCount} read well</span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-[#ebe7fb]" role="progressbar" aria-label="Passages read in this chapter" aria-valuemin={0} aria-valuenow={doneCount} aria-valuemax={total}>
              <div className="h-full rounded-full bg-gradient-to-r from-[var(--mint)] to-[var(--yellow)] transition-all" style={{ width: `${(doneCount / total) * 100}%` }} />
            </div>
          </div>
        </section>

        <ConceptMap chapterId={chapter.id} onJump={(c) => { setI(c); setScore(null); setPhase("idle"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />

        <section className="card3d tilt p-6">
          {score ? (
            <p className="passage tiles flex flex-wrap gap-x-2 gap-y-2 text-2xl sm:text-3xl" aria-label="Scored reading">
              {score.words.map((w, k) => (
                <span key={k} className={`tile ${w.status}`} style={{ ["--i" as string]: k }} title={STATUS_LABEL[w.status]}>
                  {w.expected}
                </span>
              ))}
            </p>
          ) : (
            <p className="passage text-2xl sm:text-3xl">{text}</p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={() => speak(text, chapter.language)} className="key3d yellow px-4 py-2" style={{ ["--depth" as string]: "5px" }}>
              🔊 Hear it
            </button>
            {speakable ? (
              <>
                <button onClick={toggleRecord} disabled={phase === "scoring"} className={`key3d px-6 py-3 text-lg ${phase === "recording" ? "rec live" : "orange"}`}>
                  {phase === "recording" ? "■ Stop" : phase === "scoring" ? "Listening…" : "🎤 Read aloud"}
                </button>
                <button onClick={demoRead} disabled={phase !== "idle"} className="key3d px-4 py-3 text-sm" style={{ ["--depth" as string]: "5px" }}>
                  Demo read
                </button>
              </>
            ) : (
              <button onClick={() => setDone((d) => ({ ...d, [i]: true }))} className="key3d orange px-5 py-3" style={{ ["--depth" as string]: "5px" }}>
                ✓ I read this
              </button>
            )}
          </div>
          {!speakable && (
            <p className="mt-4 rounded-2xl bg-[#fff0c7] p-3 text-sm font-semibold">
              Odia: reading is not scored yet, because Gnani&apos;s speech models do not cover Odia (they cover 10 other Indian languages). Read along, then use
              Explain or Quiz, which do work in Odia.
            </p>
          )}
          {phase === "recording" && <p className="mt-4 text-sm font-bold text-[var(--rose)]">Recording… read the passage, then press Stop.</p>}
          {score && (
            <p className="mt-4 flex flex-wrap items-center gap-2 text-sm font-bold">
              <span className={`chip ${score.passed ? "ok" : ""}`}>{score.passed ? "Well read! ✅" : "Try once more"}</span>
              <span className="chip">Accuracy {Math.round(score.accuracy * 100)}%</span>
              {score.practiceWords.length > 0 && (
                <span className="flex flex-wrap gap-2">
                  {[...new Set(score.practiceWords)].map((w) => (
                    <button key={w} onClick={() => speak(w, chapter.language)} className="key3d yellow px-3 py-1 text-base" style={{ ["--depth" as string]: "4px" }}>
                      🔊 {w}
                    </button>
                  ))}
                </span>
              )}
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-2xl bg-[#ffd0cc] p-3 text-sm font-semibold" role="alert">
              {error}
            </p>
          )}
        </section>

        <section className="card3d p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="serif text-2xl">Need help with this passage?</h2>
            <div className="ml-auto flex items-center gap-2 text-sm font-bold">
              Answer in
              {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={`chip ${lang === l ? "ok" : ""}`}>
                  {LANG_LABEL[l]}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => ask("explain")} disabled={aiBusy} className="key3d navy px-5 py-2" style={{ ["--depth" as string]: "5px" }}>
              💡 Explain simply
            </button>
            <button onClick={() => ask("quiz")} disabled={aiBusy} className="key3d navy px-5 py-2" style={{ ["--depth" as string]: "5px" }}>
              ❓ Quiz me
            </button>
            {aiBusy && <span className="self-center text-sm font-bold">Thinking…</span>}
          </div>
          {ai && (
            <div className="soft mt-4 whitespace-pre-line p-4 text-lg leading-relaxed">
              <span className="chip mb-2">{ai.mode === "explain" ? "Explanation" : "Quiz"} · written through Prune</span>
              <div className="passage">{ai.text}</div>
              <p className="mt-2 text-sm"><ReceiptBadge receipt={ai.receipt} label="answered through Prune" /></p>
              {TTS_FOR[lang] && (
                <button onClick={() => speak(ai.text, TTS_FOR[lang]!)} className="key3d yellow mt-3 px-4 py-1.5 text-sm" style={{ ["--depth" as string]: "4px" }}>
                  🔊 Read it to me
                </button>
              )}
            </div>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/library" className="key3d px-4 py-2 text-sm" style={{ ["--depth" as string]: "4px" }}>
            ← Library
          </Link>
          <div className="flex gap-3">
            <button onClick={() => go(i - 1)} disabled={i === 0} className="key3d px-5 py-2" style={{ ["--depth" as string]: "5px" }}>
              ← Previous
            </button>
            <button onClick={() => go(i + 1)} disabled={i === total - 1} className="key3d navy px-5 py-2" style={{ ["--depth" as string]: "5px" }}>
              Next passage →
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
