import type { MetadataRoute } from "next";
import { allChapters } from "@/lib/library";

const BASE = "https://pratidhwani-ivory.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/library", "/teacher"].map((p) => ({ url: `${BASE}${p}` }));
  const chapters = allChapters().map((c) => ({ url: `${BASE}/study/${c.id}` }));
  return [...pages, ...chapters];
}
