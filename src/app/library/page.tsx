import { Hero } from "@/components/Hero";
import { LibraryBrowser } from "@/components/LibraryBrowser";
import { allChapters } from "@/lib/library";

export const metadata = { title: "Study library · Pratidhwani" };

export default function LibraryPage() {
  return (
    <>
      <Hero
        title="Study the syllabus, out loud."
        sub="Pick a board, class and chapter. The child reads each passage aloud, hears it back, and asks for a simple explanation or a quick quiz."
      />
      <div className="mx-auto max-w-5xl px-4 py-8">
        <LibraryBrowser chapters={allChapters()} />
      </div>
    </>
  );
}
