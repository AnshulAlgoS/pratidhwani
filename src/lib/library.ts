import ncert from "@/content/library.json";
import odisha from "@/content/library-odia.json";

/**
 * Study library: textbook chapters cut into short reading chunks.
 * NCERT chapters come from ncert.nic.in (free for educational use); Odisha board chapters are OCR'd to Unicode
 * Odia from the official sme.odisha.gov.in PDFs (see scripts/). ICSE books are publisher-copyrighted and are not
 * included. Chapter text only ever leaves the server through /api/explain, looked up by id (never sent by clients).
 */
export interface Chapter {
  id: string;
  board: "CBSE" | "Odisha";
  source: string;
  class: number;
  subject: string;
  no: number;
  title: string;
  language: string;
  chunks: string[];
}

const ALL = [...(ncert as Chapter[]), ...(odisha as Chapter[])];

export type ChapterMeta = Omit<Chapter, "chunks"> & { chunkCount: number };

export function allChapters(): ChapterMeta[] {
  return ALL.map(({ chunks, ...rest }) => ({ ...rest, chunkCount: chunks.length })).sort(
    (a, b) => a.board.localeCompare(b.board) || a.class - b.class || a.subject.localeCompare(b.subject) || a.no - b.no,
  );
}

export function getChapter(id: string): Chapter | undefined {
  return ALL.find((c) => c.id === id);
}
