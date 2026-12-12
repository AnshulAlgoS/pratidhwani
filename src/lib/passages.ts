/**
 * Graded reading passages, ASER-style: word -> sentence -> story.
 *
 * Gnani's speech platform covers these language codes (checked against the
 * official gnani-vachana client): hi-IN, en-IN, ta-IN, te-IN, kn-IN, ml-IN,
 * mr-IN, bn-IN, gu-IN, pa-IN. We ship hand-written passages for the languages
 * we have actually tested; every other language is generated on demand and is
 * labelled as such in the UI.
 *
 * NOTE: these passages are drafts written for the hackathon. A native-speaking
 * teacher should review them before classroom use.
 */

export type Level = "word" | "sentence" | "story";
export const LEVELS: Level[] = ["word", "sentence", "story"];

export interface Language {
  code: string; // BCP-47, as Gnani expects it
  label: string; // English name
  native: string; // name in its own script
}

export const LANGUAGES: Language[] = [
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "en-IN", label: "English", native: "English" },
];

export const PASSAGES: Record<string, Record<Level, string>> = {
  "hi-IN": {
    word: "घर आम नल कमल पानी",
    sentence: "राधा रोज स्कूल जाती है।",
    story:
      "एक गाँव में एक छोटी चिड़िया रहती थी। वह रोज सुबह दाना चुगने जाती थी। एक दिन उसे नदी के पास मीठे आम मिले। उसने अपने दोस्तों को भी बुला लिया।",
  },
  "ta-IN": {
    word: "அம்மா வீடு மரம் பூனை தண்ணீர்",
    sentence: "நான் தினமும் பள்ளிக்குச் செல்கிறேன்.",
    story:
      "ஒரு கிராமத்தில் ஒரு சிறிய பறவை வாழ்ந்தது. அது தினமும் காலையில் உணவு தேடிச் சென்றது. ஒரு நாள் ஆற்றின் அருகே இனிய மாம்பழங்களைக் கண்டது. அது தன் நண்பர்களையும் அழைத்தது.",
  },
  "bn-IN": {
    word: "মা বাড়ি আম নদী জল",
    sentence: "আমি রোজ স্কুলে যাই।",
    story:
      "এক গ্রামে একটি ছোট পাখি থাকত। সে রোজ সকালে খাবার খুঁজতে যেত। একদিন নদীর ধারে সে মিষ্টি আম পেল। সে তার বন্ধুদেরও ডেকে আনল।",
  },
  "en-IN": {
    word: "cat sun book tree water",
    sentence: "I go to school every day.",
    story:
      "A small bird lived in a village. Every morning she went to look for food. One day she found sweet mangoes near the river. She called her friends to share them.",
  },
};

export function getPassage(lang: string, level: Level): string | null {
  return PASSAGES[lang]?.[level] ?? null;
}

export function languageOf(code: string): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

/**
 * A child's level is the highest passage they have passed, as in ASER: a child
 * who can read the story can read the easier levels too. "beginner" means no
 * passage has been passed yet.
 */
export function levelFromPasses(passed: Partial<Record<Level, boolean>>): "beginner" | Level {
  let reached: "beginner" | Level = "beginner";
  for (const level of LEVELS) if (passed[level]) reached = level;
  return reached;
}

/** The next passage a child should attempt. */
export function nextLevel(current: "beginner" | Level): Level {
  if (current === "beginner") return "word";
  if (current === "word") return "sentence";
  return "story";
}
