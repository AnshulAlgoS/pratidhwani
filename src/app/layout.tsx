import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pratidhwani: the second teacher",
  description:
    "A voice-first second teacher for single-teacher and multigrade classrooms. Children read aloud, the app listens, scores and teaches the next step; the teacher gets a daily plan.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-bold tracking-tight">
              प्रतिध्वनि <span className="text-sm font-medium text-stone-500">· Pratidhwani · the second teacher</span>
            </Link>
            <div className="flex gap-4 text-sm font-medium">
              <Link href="/" className="hover:underline">
                Student reads
              </Link>
              <Link href="/teacher" className="hover:underline">
                Teacher cockpit
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-8 text-xs text-stone-500">
          Voice by Gnani · LLM calls through Prune · Recordings are never stored; results stay on this device.
        </footer>
      </body>
    </html>
  );
}
