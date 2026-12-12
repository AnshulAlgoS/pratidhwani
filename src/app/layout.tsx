import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pratidhwani: the second teacher",
  description:
    "A voice-first second teacher for single-teacher and multigrade classrooms. Children read aloud, the app listens, scores and teaches the next step; the teacher gets a daily plan.",
  metadataBase: new URL("https://pratidhwani-ivory.vercel.app"),
  alternates: { canonical: "/" },
  openGraph: {
    title: "Pratidhwani: the second teacher",
    description: "Children read aloud, the app listens, scores word by word and teaches the next step.",
    url: "/",
    siteName: "Pratidhwani",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="topbar sticky top-0 z-20">
          <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--yellow)] text-sm font-extrabold shadow-[0_3px_0_#c98a00]">
                प्र
              </span>
              <span className="serif hidden text-2xl sm:inline">प्रतिध्वनि</span>
            </Link>
            <div className="flex gap-2 text-xs sm:gap-3 sm:text-sm">
              <Link href="/" className="key3d !px-3 !py-1.5 sm:!px-4" style={{ ["--depth" as string]: "4px" }}>
                Student reads
              </Link>
              <Link href="/library" className="key3d yellow !px-3 !py-1.5 sm:!px-4" style={{ ["--depth" as string]: "4px" }}>
                Library
              </Link>
              <Link href="/teacher" className="key3d orange !px-3 !py-1.5 sm:!px-4" style={{ ["--depth" as string]: "4px" }}>
                Teacher cockpit
              </Link>
            </div>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="foot">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 pb-6 pt-10 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--yellow)] text-sm font-extrabold text-[var(--ink)] shadow-[0_3px_0_#c98a00]">
                  प्र
                </span>
                <span className="serif text-2xl text-white">प्रतिध्वनि</span>
              </div>
              <p className="mt-3 max-w-xs text-sm leading-relaxed">
                A second teacher in every classroom: every child gets someone to listen, and the teacher knows who to
                sit with first.
              </p>
            </div>
            <div className="text-sm">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--yellow)]">Explore</h2>
              <ul className="space-y-2">
                <li>
                  <Link href="/">Student reads</Link>
                </li>
                <li>
                  <Link href="/library">Study library</Link>
                </li>
                <li>
                  <Link href="/teacher">Teacher cockpit</Link>
                </li>
              </ul>
            </div>
            <div className="text-sm">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--yellow)]">Powered by</h2>
              <ul className="space-y-2">
                <li>🎙️ Voice by Gnani</li>
                <li>✨ LLM calls through Prune</li>
              </ul>
            </div>
          </div>
          <div className="mx-auto max-w-5xl px-5" aria-hidden="true">
            <div className="rippleline">
              {Array.from({ length: 48 }, (_, k) => (
                <i key={k} style={{ ["--k" as string]: k }} />
              ))}
            </div>
          </div>
          <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-[#a9a5d6]">
            Built for HackOdisha 6.0 · प्रतिध्वनि means echo
          </div>
        </footer>
      </body>
    </html>
  );
}
