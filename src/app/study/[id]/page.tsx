import { notFound } from "next/navigation";
import { StudyClient } from "@/components/StudyClient";
import { getChapter } from "@/lib/library";

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chapter = getChapter(id);
  if (!chapter) notFound();
  return <StudyClient chapter={chapter} />;
}
