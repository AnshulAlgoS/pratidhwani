"use client";

import { useState } from "react";
import graphs from "@/content/concept-graphs.json";

interface GNode { id: string; label: string; chunk: number; group: number }
interface GLink { source: string; target: string; relation: string; confidence: "EXTRACTED" | "INFERRED" }
interface Graph { nodes: GNode[]; links: GLink[] }

const COLORS = ["#6d4aff", "#ffb703", "#12b886", "#ff6b6b"];
const W = 640;
const H = 420;

export function hasConceptMap(chapterId: string) {
  return Boolean((graphs as Record<string, Graph>)[chapterId]);
}

/** Interactive concept map for a chapter (Graphify graph.json shape). Click a concept to jump to the passage that explains it. */
export function ConceptMap({ chapterId, onJump }: { chapterId: string; onJump: (chunk: number) => void }) {
  const g = (graphs as Record<string, Graph>)[chapterId];
  const [sel, setSel] = useState<string | null>(null);
  if (!g) return null;

  const cx = W / 2;
  const cy = H / 2;
  const pos = new Map(
    g.nodes.map((n, k) => {
      const a = (k / g.nodes.length) * Math.PI * 2 - Math.PI / 2;
      return [n.id, { x: cx + Math.cos(a) * 250, y: cy + Math.sin(a) * 160 }] as const;
    }),
  );
  const active = sel ? new Set([sel, ...g.links.filter((l) => l.source === sel || l.target === sel).flatMap((l) => [l.source, l.target])]) : null;
  const picked = g.nodes.find((n) => n.id === sel);

  return (
    <section className="card3d p-5" aria-labelledby="concept-map-h">
      <h2 id="concept-map-h" className="text-xl font-extrabold">Chapter concept map</h2>
      <p className="mt-1 text-sm text-[#3d3a5c]">Pick a concept to see how it connects. Solid lines are stated in the text, dashed lines are inferred.</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="group" aria-label="Concept map of this chapter">
        {g.links.map((l, k) => {
          const a = pos.get(l.source)!;
          const b = pos.get(l.target)!;
          const on = !active || (active.has(l.source) && active.has(l.target) && (l.source === sel || l.target === sel));
          return (
            <g key={k} opacity={on ? 1 : 0.12}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#6d4aff" strokeWidth={1.6} strokeDasharray={l.confidence === "INFERRED" ? "5 4" : undefined} />
              {sel && on && (
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} fontSize={11} textAnchor="middle" fill="#1d1a3a" stroke="#fff" strokeWidth={3} paintOrder="stroke">
                  {l.relation}
                </text>
              )}
            </g>
          );
        })}
        {g.nodes.map((n) => {
          const p = pos.get(n.id)!;
          const on = !active || active.has(n.id);
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={on ? 1 : 0.25} tabIndex={0} role="button" aria-label={`Concept ${n.label}`} aria-pressed={sel === n.id} className="cursor-pointer outline-none focus-visible:[&>circle]:stroke-black" onClick={() => setSel(sel === n.id ? null : n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(sel === n.id ? null : n.id))}>
              <circle r={sel === n.id ? 15 : 11} fill={COLORS[n.group % 4]} stroke="#1d1a3a" strokeWidth={2} />
              <text y={-18} fontSize={12} fontWeight={700} textAnchor="middle" fill="#1d1a3a" stroke="#fff" strokeWidth={3} paintOrder="stroke">
                {n.label}
              </text>
            </g>
          );
        })}
      </svg>
      {picked && (
        <button onClick={() => onJump(picked.chunk)} className="key3d yellow mt-2 px-4 py-2" style={{ ["--depth" as string]: "5px" }}>
          Read where “{picked.label}” is explained (passage {picked.chunk + 1})
        </button>
      )}
    </section>
  );
}
