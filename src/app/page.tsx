"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { startRecording, type Recorder } from "@/lib/audio";
import { LANGUAGES, LEVELS, getPassage, languageOf, nextLevel, levelFromPasses, type Level } from "@/lib/passages";
import { scoreReading, tokenize, type ReadingScore, type WordStatus } from "@/lib/scoring";
import { loadSessions, saveSession } from "@/lib/store";
import { Hero } from "@/components/Hero";

type Phase = "idle" | "recording" | "scoring" | "done";
interface Practice {
  sentences: string[];
  source: string;
  receipt: { routed_model?: string; tokens_saved?: number; cache_hit?: boolean } | null;
}

const STATUS_STYLE: Record<WordStatus, string> = {
  correct: "correct",
  close: "close",
  wrong: "wrong",
  missed: "missed",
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
    // Suggesting a level from this device's saved history is a sync from an external store (localStorage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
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
    <>
      <Hero
        title="Read aloud. Get instant help."
        sub="The child reads, the app listens, marks every word and teaches the next step, so the teacher can keep teaching the other class."
      />
      <div className="mx-auto max-w-5xl space-y-7 px-4 py-8">
      <section className="card3d p-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <Chip ok={status?.gnani}>Gnani voice {status?.gnani ? "connected" : "not connected (demo read still works)"}</Chip>
          <Chip ok={status?.prune}>Prune gateway {status?.prune ? "connected" : "not connected (drill fallback)"}</Chip>
        </div>
      </section>

      <section className="card3d grid gap-5 p-5 sm:grid-cols-3">
        <label className="text-sm font-bold">
          Student name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="First name only"
            className="field mt-1"
          />
        </label>
        <label className="text-sm font-bold">
          Language
          <select
            value={language}
            disabled={phase === "recording" || phase === "scoring"}
            onChange={(e) => {
              setLanguage(e.target.value);
              reset();
            }}
            className="field mt-1"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} · {l.label}
              </option>
            ))}
          </select>
        </label>
        <div className="text-sm font-bold">
          Level
          <div className="mt-1 flex gap-2">
            {LEVELS.map((l) => (
              <button
                key={l}
                onClick={() => {
                  setLevel(l);
                  reset();
                }}
                className={`key3d flex-1 px-2 py-2 capitalize ${level === l ? "on" : ""}`}
                style={{ ["--depth" as string]: "5px" }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card3d tilt p-6">
        <div className="mb-3 flex items-center justify-between text-sm font-bold">
          <span>
            {lang?.native} · {level}
          </span>
          <button onClick={() => speak(passage)} className="key3d yellow px-3 py-1" style={{ ["--depth" as string]: "4px" }}>
            🔊 Hear it read
          </button>
        </div>

        {score ? (
          <p className="passage tiles flex flex-wrap gap-x-3 gap-y-2 text-3xl sm:text-4xl" aria-label="Scored reading">
            {score.words.map((w, i) => (
              <span key={i} className={`tile ${STATUS_STYLE[w.status]}`} style={{ ["--i" as string]: i }} title={STATUS_LABEL[w.status]}>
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
            className={`key3d px-7 py-3 text-lg ${phase === "recording" ? "rec live" : "orange"}`}
          >
            {phase === "recording" ? "■ Stop" : phase === "scoring" ? "Listening…" : "🎤 Read aloud"}
          </button>
          <button onClick={demoRead} disabled={phase === "scoring" || phase === "recording"} className="key3d px-4 py-3 text-sm" style={{ ["--depth" as string]: "5px" }}>
            Demo read (no microphone)
          </button>
          {voiceNote && <span className="text-xs font-semibold">{voiceNote}</span>}
        </div>
        {phase === "recording" && <p className="mt-4 text-sm font-bold text-[var(--rose)]">Recording… read the passage, then press Stop (max 28 seconds).</p>}
        {error && <p className="mt-4 rounded-2xl bg-[#ffd0cc] p-3 text-sm font-semibold" role="alert">{error}</p>}
      </section>

      {score && (
        <section className="card3d space-y-4 p-6">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <h2 className="serif text-3xl">{score.passed ? "Well read! ✅" : "Let's practise a little more"}</h2>
            <span className="chip">Accuracy {Math.round(score.accuracy * 100)}%</span>
            {score.wpm !== null && <span className="chip">{score.wpm} words/min</span>}
            {mode === "demo" && <span className="chip" >demo read, not a real child</span>}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(Object.keys(STATUS_STYLE) as WordStatus[]).map((s) => (
              <span key={s} className={`chip ${STATUS_STYLE[s] === "correct" ? "ok" : ""}`} style={s === "close" ? { background: "var(--yellow)" } : s === "wrong" ? { background: "#f5b5b0" } : s === "missed" ? { background: "#d8d5ca", textDecoration: "line-through" } : undefined}>
                {STATUS_LABEL[s]}
              </span>
            ))}
          </div>
          <p className="text-sm font-semibold">
            Heard: <span className="font-normal">{heard || "(nothing)"}</span>
          </p>

          {score.practiceWords.length > 0 && (
            <div>
              <h3 className="font-bold">Words to practise: tap to hear them</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {[...new Set(score.practiceWords)].map((w) => (
                  <button key={w} onClick={() => speak(w)} className="key3d yellow px-4 py-2 text-xl" style={{ ["--depth" as string]: "5px" }}>
                    🔊 {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {practice && practice.sentences.length > 0 && (
            <div>
              <h3 className="font-bold">
                Practice sentences{" "}
                <span className="chip ml-1 font-normal">
                  {practice.source === "prune" ? "written through Prune" : "word drill"}
                  {practice.receipt?.routed_model ? ` · ${practice.receipt.routed_model}` : ""}
                  {typeof practice.receipt?.tokens_saved === "number" ? ` · ${practice.receipt.tokens_saved} tokens saved` : ""}
                </span>
              </h3>
              <ul className="mt-2 space-y-2">
                {practice.sentences.map((s) => (
                  <li key={s} className="soft flex items-center justify-between gap-3 px-4 py-3 text-2xl">
                    <span className="passage">{s}</span>
                    <button onClick={() => speak(s)} className="key3d yellow shrink-0 px-3 py-1 text-sm" style={{ ["--depth" as string]: "4px" }}>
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
              className="key3d navy px-5 py-2"
            >
              {score.passed && nextSuggestion !== level ? `Next: ${nextSuggestion} →` : "Try again"}
            </button>
          </div>
        </section>
      )}
      </div>
    </>
  );
}

function Chip({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <span className={`chip ${ok ? "ok" : "off"}`}>
      {children}
    </span>
  );
}
