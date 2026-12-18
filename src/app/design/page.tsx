import type { Metadata } from "next";
import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  Label,
  SectionHead,
  ExhibitTag,
  Stamp,
  BasisBadge,
  Avatar,
  PersonChip,
  Figure,
  Meter,
  Skeleton,
  MessageLine,
} from "@/components/ui/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import * as Icons from "@/components/icons";
import { PERSON_COLORS } from "@/lib/util/palette";

export const metadata: Metadata = { title: "Design system" };

const TOKENS = [
  ["ink-0", "Page"],
  ["ink-1", "Raised"],
  ["ink-2", "Panel"],
  ["ink-3", "Hover"],
  ["rule", "Hairline"],
  ["rule-strong", "Strong rule"],
  ["paper", "Text"],
  ["paper-dim", "Secondary"],
  ["paper-faint", "Tertiary"],
  ["mark", "Highlighter — evidence, primary"],
  ["heat", "Drama, savage, guilty"],
  ["cool", "Data, counted facts"],
  ["calm", "Friendly"],
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-rule py-10 md:grid-cols-[200px_1fr]">
      <Label className="text-paper-dim">{title}</Label>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function DesignPage() {
  const iconEntries = Object.entries(Icons).filter(([k]) => k.startsWith("Icon")) as Array<[string, (p: { size?: number }) => React.ReactElement]>;
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <Link href="/">
        <Logo />
      </Link>
      <SectionHead
        className="mt-10"
        kicker="Design system v1"
        title={
          <>
            The <em className="italic text-mark">house style</em>.
          </>
        }
        aside="A case file, not a dashboard. Ruled lines over boxes, one highlighter, one red pen, and type that does the heavy lifting."
      />

      <Block title="Principles">
        <ol className="grid gap-4 text-[15px] text-paper-dim sm:grid-cols-2">
          <li><b className="text-paper">Evidence first.</b> Every claim sits next to the message that proves it.</li>
          <li><b className="text-paper">Highlighter, not neon.</b> Lime marks 1–3 words or one action per view. Never a background wash.</li>
          <li><b className="text-paper">Lines, not cards.</b> Hairline rules and grids. Boxes only when content is a physical object (an exhibit, a receipt).</li>
          <li><b className="text-paper">Serif speaks, sans works, mono files.</b> Display serif for verdicts, sans for reading, mono for labels and evidence tags.</li>
          <li><b className="text-paper">Funny, then precise.</b> Microcopy jokes; numbers never do.</li>
          <li><b className="text-paper">Label honesty.</b> Counted / AI read / For fun badges on everything generated.</li>
        </ol>
      </Block>

      <Block title="Color">
        <div className="grid grid-cols-2 border-t border-l border-rule sm:grid-cols-4 lg:grid-cols-5">
          {TOKENS.map(([t, d]) => (
            <div key={t} className="border-r border-b border-rule p-3">
              <div className="h-14 border border-rule" style={{ background: `var(--${t})` }} />
              <div className="mt-2 font-mono text-[11px]">--{t}</div>
              <div className="text-[12px] text-paper-faint">{d}</div>
            </div>
          ))}
        </div>
        <Label className="mt-8 block">Person palette</Label>
        <div className="mt-3 flex flex-wrap gap-3">
          {PERSON_COLORS.map((c, i) => (
            <Avatar key={c} name={["Maya", "Theo", "Ari", "Jonah", "Sam", "Lou", "Priya", "Kai", "Zed", "Rio"][i]} colorIndex={i} size={40} />
          ))}
        </div>
      </Block>

      <Block title="Type">
        <div className="flex flex-col gap-6">
          <div>
            <Label>Display · Instrument Serif</Label>
            <p className="font-display text-[72px] leading-[0.95] tracking-[-0.025em]">
              Guilty of <em className="italic text-mark">yapping</em>.
            </p>
          </div>
          <div>
            <Label>Sans · Inter Tight</Label>
            <p className="max-w-[60ch] text-[17px] leading-relaxed text-paper-dim">
              Maya sent 1,204 messages this year, 38% of everything. Most of them after midnight. Most of them to Theo, who replied “k”.
            </p>
          </div>
          <div>
            <Label>Mono · JetBrains Mono</Label>
            <p className="font-mono text-[13px] tracking-wide">EXHIBIT 014 · 2024-03-02 02:14 · MSG #18342</p>
          </div>
          <p className="text-[22px]">
            Highlighter: she has <span className="hl">never once</span> been on time. Red pen: <span className="hl-heat">absolutely unhinged</span>.
          </p>
        </div>
      </Block>

      <Block title="Controls">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Open the case</Button>
          <Button variant="outline">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete all data</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Block>

      <Block title="Case-file marks">
        <div className="flex flex-wrap items-center gap-6">
          <ExhibitTag n={7} />
          <Stamp>Confirmed</Stamp>
          <Stamp tone="heat" rotate={6}>Guilty</Stamp>
          <Stamp tone="paper" rotate={-3}>Hung jury</Stamp>
          <BasisBadge basis="fact" />
          <BasisBadge basis="interpretation" />
          <BasisBadge basis="entertainment" />
          <span className="text-[15px]">
            Address: <span className="redact">221 Baker Street</span>
          </span>
        </div>
      </Block>

      <Block title="People & numbers">
        <div className="flex flex-wrap gap-4">
          <PersonChip name="Maya Ortiz" colorIndex={1} />
          <PersonChip name="Theo" colorIndex={2} />
          <PersonChip name="Ari K" colorIndex={3} />
        </div>
        <div className="mt-8 grid gap-8 sm:grid-cols-3">
          <Figure label="Messages" value="18,342" note="since Mar 2023" />
          <Figure label="Share of voice" value="38%" note="Maya, alone" accent />
          <Figure label="Avg reply" value="4m" note="Theo: 2h 11m" />
        </div>
        <div className="mt-8 flex max-w-md flex-col gap-3">
          <Meter value={0.38} />
          <Meter value={0.21} color="var(--cool)" />
          <Meter value={0.07} color="var(--heat)" />
        </div>
      </Block>

      <Block title="Transcript">
        <div className="max-w-md border border-rule bg-ink-1 p-4 ruled">
          <MessageLine author="Maya" colorIndex={1} time="2:14 AM">ok but hear me out</MessageLine>
          <MessageLine author="Theo" colorIndex={2} time="2:31 AM">k</MessageLine>
          <MessageLine author="Maya" colorIndex={1} time="2:31 AM" highlight>THEO I WROTE A WHOLE ESSAY</MessageLine>
        </div>
        <div className="perf-b mt-8 max-w-xs bg-paper p-5 font-mono text-[12px] text-ink-0">
          <div className="flex justify-between"><span>MSGS SENT</span><span>1,204</span></div>
          <div className="flex justify-between"><span>THOUGHTS</span><span>3</span></div>
          <div className="mt-2 border-t border-dashed border-ink-0/40 pt-2 flex justify-between font-bold"><span>EFFICIENCY</span><span>0.2%</span></div>
        </div>
      </Block>

      <Block title="Icons">
        <div className="grid grid-cols-4 border-t border-l border-rule sm:grid-cols-6 lg:grid-cols-8">
          {iconEntries.map(([name, Icon]) => (
            <div key={name} className="flex flex-col items-center gap-2 border-r border-b border-rule p-4">
              <Icon size={24} />
              <span className="font-mono text-[9.5px] text-paper-faint">{name.replace("Icon", "")}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-4">
          <LogoMark size={40} />
          <Logo />
        </div>
      </Block>

      <Block title="Loading & empty">
        <div className="flex max-w-md flex-col gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
        <EmptyState code="NO CASE OPEN" title="The evidence locker is empty." body="Upload a chat and this fills up with things your friends would rather you didn't know." />
      </Block>
    </div>
  );
}
