"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { startRecording, type Recorder } from "@/lib/audio";
import { LANGUAGES, LEVELS, getPassage, languageOf, nextLevel, levelFromPasses, type Level } from "@/lib/passages";
import { scoreReading, tokenize, type ReadingScore, type WordStatus } from "@/lib/scoring";
import { loadSessions, saveSession } from "@/lib/store";

type Phase = "idle" | "recording" | "scoring" | "done";
interface Practice {
  sentences: string[];
  source: string;
  receipt: { routed_model?: string; tokens_saved?: number; cache_hit?: boolean } | null;
}

const STATUS_STYLE: Record<WordStatus, string> = {
  correct: "bg-emerald-100 text-emerald-900",
  close: "bg-amber-100 text-amber-900",
  wrong: "bg-rose-100 text-rose-900",
  missed: "bg-stone-200 text-stone-500 line-through",
};
const STATUS_LABEL: Record<WordStatus, string> = {
  correct: "read correctly",
  close: "almost",
  wrong: "different word",
  missed: "skipped",
};

export default function ReaderPage() {
  const [status, setStatus] = useState<{ gnani: boolean; prune: boolean } | null>(null);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("hi-IN");
  const [level, setLevel] = useState<Level>("word");
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState<ReadingScore | null>(null);
  const [heard, setHeard] = useState("");
  const [mode, setMode] = useState<"live" | "demo">("live");
  const [error, setError] = useState<string | null>(null);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recorder = useRef<Recorder | null>(null);

  const passage = getPassage(language, level) ?? "";
  const lang = languageOf(language);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ gnani: false, prune: false }));
  }, []);

  // Suggest the next passage from this student's history on this device.
  useEffect(() => {
    if (!name.trim()) return;
    const mine = loadSessions().filter(
      (s) => s.studentName.trim().toLowerCase() === name.trim().toLowerCase() && s.language === language,
    );
    if (mine.length === 0) return;
    const passed: Partial<Record<Level, boolean>> = {};
    mine.forEach((s) => s.passed && (passed[s.level] = true));
    setLevel(nextLevel(levelFromPasses(passed)));
  }, [name, language]);

  const reset = () => {
    setPhase("idle");
    setScore(null);
    setHeard("");
    setPractice(null);
    setError(null);
  };

  async function speak(text: string) {
    setVoiceNote(null);
    if (status?.gnani) {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language }),
        });
        if (res.ok) {
          const url = URL.createObjectURL(await res.blob());
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          setVoiceNote("Voice: Gnani");
          return;
        }
      } catch {
        /* fall through to the browser voice */
      }
    }
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = language;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      setVoiceNote("Voice: browser (Gnani not connected)");
    }
  }

  async function finish(transcript: string, seconds: number, source: "live" | "demo") {
    const result = scoreReading(passage, transcript, seconds);
    setHeard(transcript);
    setScore(result);
    setPhase("done");
    saveSession({
      studentName: name.trim() || "Student",
      language,
      level,
      passed: result.passed,
      accuracy: result.accuracy,
      wpm: result.wpm,
      practiceWords: result.practiceWords,
      source,
    });
    if (result.practiceWords.length > 0) {
      try {
        const res = await fetch("/api/exercise", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language, words: result.practiceWords }),
        });
        if (res.ok) setPractice(await res.json());
      } catch {
        /* practice is optional */
      }
    }
  }

  /** Stop recording, send the clip for transcription, score it. Safe to call twice (button + auto-stop). */
  async function stopAndScore() {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    setPhase("scoring");
    try {
      const { wav, seconds } = await rec.stop();
      const form = new FormData();
      form.append("audio", wav, "clip.wav");
      form.append("language", language);
      const res = await fetch("/api/stt", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not understand the recording");
      setMode("live");
      await finish(data.transcript ?? "", seconds, "live");
    } catch (e) {
      setPhase("idle");
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  async function toggleRecord() {
    setError(null);
    if (phase === "recording") {
      await stopAndScore();
      return;
    }
    reset();
    try {
      recorder.current = await startRecording(() => void stopAndScore());
      setPhase("recording");
    } catch {
      setError("Microphone is not available. Allow microphone access, or try the demo read.");
    }
  }

  /** A scripted read with one skipped and one mispronounced word, so the flow works without a mic or key. */
  async function demoRead() {
    reset();
    setMode("demo");
    setPhase("scoring");
    const t = tokenize(passage);
    const heardWords = t.flatMap((w, i) => (i === 1 && t.length > 3 ? [] : i === 3 && w.length > 2 ? [Array.from(w).slice(0, -1).join("")] : [w]));
    await finish(heardWords.join(" "), Math.max(4, t.length * 1.4), "demo");
  }

  const nextSuggestion = useMemo(() => {
    if (!score) return null;
    return score.passed ? nextLevel(level) : level;
  }, [score, level]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <h1 className="text-2xl font-bold">Read aloud, get instant help</h1>
        <p className="mt-1 text-stone-600">
          The child reads the passage. The app listens, shows which words need practice and teaches the next step, so
          the teacher can keep teaching the other class.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Chip ok={status?.gnani}>Gnani voice {status?.gnani ? "connected" : "not connected (demo read still works)"}</Chip>
          <Chip ok={status?.prune}>Prune gateway {status?.prune ? "connected" : "not connected (drill fallback)"}</Chip>
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 sm:grid-cols-3">
        <label className="text-sm font-medium">
          Student name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="First name only"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Language
          <select
            value={language}
            disabled={phase === "recording" || phase === "scoring"}
            onChange={(e) => {
              setLanguage(e.target.value);
              reset();
            }}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} · {l.label}
              </option>
            ))}
          </select>
        </label>
        <div className="text-sm font-medium">
          Level
          <div className="mt-1 flex gap-1">
            {LEVELS.map((l) => (
              <button
                key={l}
                onClick={() => {
                  setLevel(l);
                  reset();
                }}
                className={`flex-1 rounded-lg border px-2 py-2 capitalize ${
                  level === l ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
        <div className="mb-3 flex items-center justify-between text-sm text-stone-500">
          <span>
            {lang?.native} · {level}
          </span>
          <button onClick={() => speak(passage)} className="rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-100">
            🔊 Hear it read
          </button>
        </div>

        {score ? (
          <p className="passage flex flex-wrap gap-x-2 text-3xl sm:text-4xl" aria-label="Scored reading">
            {score.words.map((w, i) => (
              <span key={i} className={`rounded-md px-1.5 ${STATUS_STYLE[w.status]}`} title={STATUS_LABEL[w.status]}>
                {w.expected}
              </span>
            ))}
          </p>
        ) : (
          <p className="passage text-3xl sm:text-4xl">{passage}</p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={toggleRecord}
            disabled={phase === "scoring"}
            className={`rounded-full px-6 py-3 text-lg font-semibold text-white disabled:opacity-50 ${
              phase === "recording" ? "bg-rose-600" : "bg-emerald-700"
            }`}
          >
            {phase === "recording" ? "■ Stop" : phase === "scoring" ? "Listening…" : "🎤 Read aloud"}
          </button>
          <button onClick={demoRead} disabled={phase === "scoring" || phase === "recording"} className="rounded-full border border-stone-300 px-4 py-3 text-sm font-medium hover:bg-stone-100 disabled:opacity-50">
            Demo read (no microphone)
          </button>
          {voiceNote && <span className="text-xs text-stone-500">{voiceNote}</span>}
        </div>
        {phase === "recording" && <p className="mt-3 text-sm text-rose-700">Recording… read the passage, then press Stop (max 28 seconds).</p>}
        {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
      </section>

      {score && (
        <section className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <h2 className="text-xl font-bold">{score.passed ? "Well read! ✅" : "Let's practise a little more"}</h2>
            <span className="text-stone-600">Accuracy {Math.round(score.accuracy * 100)}%</span>
            {score.wpm !== null && <span className="text-stone-600">{score.wpm} words/min</span>}
            {mode === "demo" && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">demo read, not a real child</span>}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(Object.keys(STATUS_STYLE) as WordStatus[]).map((s) => (
              <span key={s} className={`rounded px-2 py-0.5 ${STATUS_STYLE[s]}`}>
                {STATUS_LABEL[s]}
              </span>
            ))}
          </div>
          <p className="text-sm text-stone-500">
            Heard: <span className="text-stone-700">{heard || "(nothing)"}</span>
          </p>

          {score.practiceWords.length > 0 && (
            <div>
              <h3 className="font-semibold">Words to practise: tap to hear them</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {[...new Set(score.practiceWords)].map((w) => (
                  <button key={w} onClick={() => speak(w)} className="rounded-full border border-stone-300 px-4 py-2 text-xl hover:bg-stone-100">
                    🔊 {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {practice && practice.sentences.length > 0 && (
            <div>
              <h3 className="font-semibold">
                Practice sentences{" "}
                <span className="text-xs font-normal text-stone-500">
                  {practice.source === "prune" ? "written through Prune" : "word drill"}
                  {practice.receipt?.routed_model ? ` · ${practice.receipt.routed_model}` : ""}
                  {typeof practice.receipt?.tokens_saved === "number" ? ` · ${practice.receipt.tokens_saved} tokens saved` : ""}
                </span>
              </h3>
              <ul className="mt-2 space-y-2">
                {practice.sentences.map((s) => (
                  <li key={s} className="flex items-center justify-between gap-3 rounded-lg bg-stone-50 px-4 py-3 text-2xl">
                    <span className="passage">{s}</span>
                    <button onClick={() => speak(s)} className="shrink-0 rounded-full border border-stone-300 px-3 py-1 text-sm hover:bg-white">
                      🔊
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => {
                if (nextSuggestion) setLevel(nextSuggestion);
                reset();
              }}
              className="rounded-full bg-stone-900 px-5 py-2 font-medium text-white"
            >
              {score.passed && nextSuggestion !== level ? `Next: ${nextSuggestion} →` : "Try again"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function Chip({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <span className={`rounded-full px-3 py-1 ${ok ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-700"}`}>
      {children}
    </span>
  );
}
