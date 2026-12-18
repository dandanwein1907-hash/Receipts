import Link from "next/link";
import { buttonClass } from "./button";
import { Label } from "./primitives";

/** Empty states get jokes, not shrugs. Always offer the next action. */
export function EmptyState({
  code = "NO FILE",
  title,
  body,
  action,
}: {
  code?: string;
  title: string;
  body: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="relative mx-auto my-16 max-w-md border border-dashed border-rule-strong px-8 py-12 text-center">
      <Label className="absolute -top-2 left-1/2 -translate-x-1/2 bg-ink-0 px-2">{code}</Label>
      <h3 className="font-display text-3xl leading-tight text-balance">{title}</h3>
      <p className="mt-3 text-[15px] text-paper-dim text-pretty">{body}</p>
      {action && (
        <Link href={action.href} className={buttonClass("primary", "md", "mt-6")}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
