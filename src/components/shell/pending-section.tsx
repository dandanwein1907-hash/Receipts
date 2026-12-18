import { SectionHead, Label } from "@/components/ui/primitives";

/**
 * Honest placeholder for sections whose engine hasn't shipped yet.
 * Says exactly which milestone delivers it — no fake content.
 */
export function PendingSection({
  no,
  kicker,
  title,
  aside,
  milestone,
  plan,
}: {
  no: number;
  kicker: string;
  title: React.ReactNode;
  aside: string;
  milestone: string;
  plan: string[];
}) {
  return (
    <div className="mx-auto max-w-4xl rise">
      <SectionHead no={no} kicker={kicker} title={title} aside={aside} />
      <div className="mt-10 border border-dashed border-rule-strong p-6">
        <Label className="text-heat">Under construction · {milestone}</Label>
        <ul className="mt-4 grid gap-2 text-[14px] text-paper-dim sm:grid-cols-2">
          {plan.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-2 size-1 shrink-0 bg-paper-faint" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
