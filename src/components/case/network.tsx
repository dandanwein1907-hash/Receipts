"use client";
import { t } from "@/lib/i18n";
/**
 * Interactive social graph. Edges = observed reply/mention patterns only.
 * The UI says so: this is who talks to whom, not who likes whom.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { personColor, initials } from "@/lib/util/palette";
import { fmtInt } from "@/lib/util/format";
import type { Interaction } from "@/lib/types";

interface Node extends SimulationNodeDatum {
  id: string;
  name: string;
  colorIndex: number;
  messages: number;
}
interface Link extends SimulationLinkDatum<Node> {
  a: string;
  b: string;
  ab: number; // a → b replies + mentions
  ba: number;
}

export function NetworkGraph({
  people,
  interactions,
  height = 420,
}: {
  people: Array<{ id: string; name: string; colorIndex: number; messages: number }>;
  interactions: Interaction[];
  height?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes, links, maxW, maxM } = useMemo(() => {
    const ids = new Set(people.map((p) => p.id));
    const pair = new Map<string, Link>();
    for (const i of interactions) {
      if (!ids.has(i.from) || !ids.has(i.to)) continue;
      const [a, b] = i.from < i.to ? [i.from, i.to] : [i.to, i.from];
      const k = `${a}|${b}`;
      const l = pair.get(k) ?? { a, b, ab: 0, ba: 0, source: a, target: b };
      if (i.from === a) l.ab += i.replies + i.mentions;
      else l.ba += i.replies + i.mentions;
      pair.set(k, l);
    }
    const links = [...pair.values()].filter((l) => l.ab + l.ba > 0);
    return {
      nodes: people.map((p) => ({ ...p })) as Node[],
      links,
      maxW: Math.max(1, ...links.map((l) => l.ab + l.ba)),
      maxM: Math.max(1, ...people.map((p) => p.messages)),
    };
  }, [people, interactions]);

  const pos = useMemo(() => {
    const sim = forceSimulation<Node>(nodes)
      .force("charge", forceManyBody().strength(-420))
      .force(
        "link",
        forceLink<Node, Link>(links)
          .id((d) => d.id)
          .distance((l) => 150 - 70 * ((l.ab + l.ba) / maxW))
          .strength(0.6),
      )
      .force("center", forceCenter(width / 2, height / 2))
      .force("collide", forceCollide<Node>().radius((d) => 22 + 18 * Math.sqrt(d.messages / maxM)))
      .stop();
    for (let i = 0; i < 300; i++) sim.tick();
    const p: Record<string, { x: number; y: number }> = {};
    for (const n of nodes) p[n.id] = { x: Math.max(40, Math.min(width - 40, n.x ?? 0)), y: Math.max(36, Math.min(height - 36, n.y ?? 0)) };
    return p;
  }, [nodes, links, width, height, maxW, maxM]);

  const ready = Object.keys(pos).length === nodes.length;
  const focusLinks = focus ? links.filter((l) => l.a === focus || l.b === focus).sort((x, y) => y.ab + y.ba - (x.ab + x.ba)) : [];
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  return (
    <div ref={wrap} className="relative">
      <svg style={{ direction: "ltr" }} width={width} height={height} role="img" aria-label={t("Who replies to whom")} className="block">
        {ready &&
          links.map((l) => {
            const s = pos[l.a],
              t = pos[l.b];
            const w = l.ab + l.ba;
            const on = !focus || l.a === focus || l.b === focus;
            return (
              <g key={`${l.a}${l.b}`}>
                <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke={on && focus ? "var(--mark)" : "var(--paper-faint)"} strokeOpacity={on ? 0.25 + 0.7 * (w / maxW) : 0.06} strokeWidth={1 + 7 * (w / maxW)} strokeLinecap="round">
                  <title>{`${nameOf(l.a)} → ${nameOf(l.b)}: ${l.ab} · ${nameOf(l.b)} → ${nameOf(l.a)}: ${l.ba}`}</title>
                </line>
              </g>
            );
          })}
        {ready &&
          nodes.map((n) => {
            const p = pos[n.id];
            const r = 16 + 16 * Math.sqrt(n.messages / maxM);
            const dim = focus && focus !== n.id && !links.some((l) => (l.a === focus && l.b === n.id) || (l.b === focus && l.a === n.id));
            return (
              <g
                key={n.id}
                transform={`translate(${p.x},${p.y})`}
                onMouseEnter={() => setFocus(n.id)}
                onMouseLeave={() => setFocus(null)}
                onClick={() => setFocus((f) => (f === n.id ? null : n.id))}
                style={{ cursor: "pointer", opacity: dim ? 0.3 : 1, transition: "opacity .2s" }}
                tabIndex={0}
                onFocus={() => setFocus(n.id)}
                onBlur={() => setFocus(null)}
                aria-label={`${n.name}, ${n.messages} ${t("messages")}`}
              >
                <circle r={r + 2} fill="var(--ink-0)" />
                <circle r={r} fill={personColor(n.colorIndex)} />
                <text textAnchor="middle" dy="0.35em" fontSize={Math.max(10, r * 0.6)} fontFamily="var(--font-mono)" fontWeight={600} fill="#0b0b0b">
                  {initials(n.name)}
                </text>
                <text textAnchor="middle" y={r + 14} fontSize={12} fill="var(--paper)">
                  {n.name}
                </text>
              </g>
            );
          })}
      </svg>
      <div className="mt-2 min-h-12 text-[12.5px] text-paper-dim" aria-live="polite">
        {focus ? (
          <span>
            <b className="text-paper">{nameOf(focus)}</b>
            {focusLinks.length ? " talks most with " : " — no observed replies."}
            {focusLinks.slice(0, 3).map((l, i) => {
              const other = l.a === focus ? l.b : l.a;
              const out = l.a === focus ? l.ab : l.ba;
              const inn = l.a === focus ? l.ba : l.ab;
              return (
                <span key={other}>
                  {i ? ", " : ""}
                  {nameOf(other)} <span className="font-mono text-[11px] text-paper-faint">({fmtInt(out)} {t("out /")}{" "}{fmtInt(inn)} {t("in)")}</span>
                </span>
              );
            })}
          </span>
        ) : (
          t("Hover or tap a person. Line thickness = replies + mentions between two people. Observed patterns, not friendship levels.")
        )}
      </div>
    </div>
  );
}
