import { describe, expect, it } from "vitest";
import { summarize, topWords } from "./cockpit";
import { demoSessions, type Session } from "./store";

const base: Omit<Session, "id" | "ts" | "studentName"> = {
  language: "hi-IN",
  level: "word",
  passed: true,
  accuracy: 0.9,
  wpm: 30,
  practiceWords: [],
  source: "live",
};

describe("summarize", () => {
  it("derives the level from passes and orders weakest readers first", () => {
    const rows = summarize(demoSessions(1_000_000));
    expect(rows[0].name).toBe("Imran"); // lowest accuracy
    const asha = rows.find((r) => r.name === "Asha");
    expect(asha?.level).toBe("story");
    expect(asha?.group).toBe("fluent");
  });

  it("does not treat a later fail as un-passing an earlier pass", () => {
    const rows = summarize([
      { ...base, id: "1", ts: 1, studentName: "Ravi", level: "word", passed: true },
      { ...base, id: "2", ts: 2, studentName: "Ravi", level: "sentence", passed: false, accuracy: 0.5, practiceWords: ["स्कूल"] },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].level).toBe("word");
    expect(rows[0].next).toBe("sentence");
    expect(rows[0].practiceWords).toEqual(["स्कूल"]);
  });

  it("keeps the same name in two languages as two rows", () => {
    const rows = summarize([
      { ...base, id: "1", ts: 1, studentName: "Asha", language: "hi-IN" },
      { ...base, id: "2", ts: 2, studentName: "asha ", language: "ta-IN" },
    ]);
    expect(rows).toHaveLength(2);
  });
});

describe("topWords", () => {
  it("counts a word once per student and sorts by frequency", () => {
    const rows = summarize(demoSessions(1_000_000));
    const top = topWords(rows);
    expect(top["hi-IN"][0]).toEqual({ word: "कमल", count: 2 });
  });
});
