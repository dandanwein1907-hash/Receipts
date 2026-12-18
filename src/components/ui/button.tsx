import { forwardRef } from "react";
import { cn } from "@/lib/util/cn";

type Variant = "primary" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-mark text-mark-ink hover:bg-[color-mix(in_oklab,var(--mark)_88%,white)] font-semibold",
  outline: "border border-rule-strong text-paper hover:border-paper-dim hover:bg-ink-2",
  ghost: "text-paper-dim hover:text-paper hover:bg-ink-2",
  danger: "border border-heat/50 text-heat hover:bg-heat hover:text-ink-0",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2.5",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "inline-flex items-center justify-center rounded-sm whitespace-nowrap transition-[background,color,border,transform] duration-150 active:translate-y-px disabled:opacity-40 disabled:pointer-events-none",
    variants[variant],
    sizes[size],
    className,
  );

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, ...rest },
  ref,
) {
  return <button ref={ref} className={buttonClass(variant, size, className)} {...rest} />;
});
