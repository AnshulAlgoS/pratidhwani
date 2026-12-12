import { describe, expect, it } from "vitest";
import { normalize, scoreReading, similarity, tokenize } from "./scoring";
import { levelFromPasses, nextLevel } from "./passages";

describe("normalize", () => {
  it("strips danda and punctuation", () => {
    expect(normalize("राधा रोज स्कूल जाती है।")).toBe("राधा रोज स्कूल जाती है");
    expect(normalize("Hello, World!")).toBe("hello world");
  });
  it("removes zero-width characters that break equality", () => {
    expect(normalize("क‍ष")).toBe(normalize("कष"));
  });
  it("tokenizes empty input to nothing", () => {
    expect(tokenize("  ।। ")).toEqual([]);
  });
});

describe("similarity", () => {
  it("is 1 for equal and lower for different", () => {
    expect(similarity("आम", "आम")).toBe(1);
    expect(similarity("कमल", "कमर")).toBeCloseTo(2 / 3, 5);
    expect(similarity("abc", "xyz")).toBe(0);
  });
});

describe("scoreReading", () => {
  const expected = "राधा रोज स्कूल जाती है।";

  it("scores a perfect read as 100% and passed", () => {
    const s = scoreReading(expected, "राधा रोज स्कूल जाती है");
    expect(s.accuracy).toBe(1);
    expect(s.passed).toBe(true);
    expect(s.practiceWords).toEqual([]);
  });

  it("marks a skipped word as missed and asks to practise it", () => {
    const s = scoreReading(expected, "राधा रोज जाती है");
    expect(s.missed).toBe(1);
    expect(s.practiceWords).toEqual(["स्कूल"]);
    expect(s.accuracy).toBeCloseTo(4 / 5, 5);
  });

  it("gives half credit to a near-miss instead of a hard miss", () => {
    const s = scoreReading("कमल पानी", "कमर पानी");
    expect(s.close).toBe(1);
    expect(s.correct).toBe(1);
    expect(s.accuracy).toBeCloseTo(0.75, 5);
  });

  it("counts an unrelated word as wrong", () => {
    const s = scoreReading("घर आम नल", "घर पतंग नल");
    expect(s.wrong).toBe(1);
    expect(s.words[1]).toMatchObject({ expected: "आम", status: "wrong" });
  });

  it("counts extra words without hurting expected-word accuracy", () => {
    const s = scoreReading("घर आम", "घर यह आम");
    expect(s.extraWords).toBe(1);
    expect(s.accuracy).toBe(1);
  });

  it("scores silence as zero and everything missed", () => {
    const s = scoreReading("घर आम नल", "");
    expect(s.accuracy).toBe(0);
    expect(s.missed).toBe(3);
    expect(s.passed).toBe(false);
  });

  it("computes words per minute only when duration is known", () => {
    expect(scoreReading("a b c d", "a b c d").wpm).toBeNull();
    expect(scoreReading("a b c d", "a b c d", 4).wpm).toBe(60);
  });

  it("works on Tamil and Bengali, not just Hindi", () => {
    expect(scoreReading("அம்மா வீடு மரம்", "அம்மா வீடு மரம்").accuracy).toBe(1);
    expect(scoreReading("মা বাড়ি আম", "মা আম").missed).toBe(1);
  });
});

describe("levels", () => {
  it("reports the highest level passed, as ASER does", () => {
    expect(levelFromPasses({})).toBe("beginner");
    expect(levelFromPasses({ word: true })).toBe("word");
    expect(levelFromPasses({ word: true, sentence: true })).toBe("sentence");
    // reading the story implies the easier levels, even if they were never tested
    expect(levelFromPasses({ story: true })).toBe("story");
  });
  it("suggests the next level", () => {
    expect(nextLevel("beginner")).toBe("word");
    expect(nextLevel("word")).toBe("sentence");
    expect(nextLevel("story")).toBe("story");
  });
});
