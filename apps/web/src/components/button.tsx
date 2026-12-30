import { cn } from "cn";
import Link from "next/link";
import type { ComponentProps } from "react";

const look = {
  primary: "bg-brand text-white hover:bg-brand-strong active:bg-brand-strong",
  quiet: "text-brand hover:bg-brand-soft active:bg-brand-soft",
} as const;

// The transparent border is what high contrast modes draw as the edge of a button.
const base =
  "inline-flex min-h-12 items-center justify-center rounded-control border border-transparent px-5 text-center font-semibold leading-tight transition-colors duration-120 disabled:opacity-60";

type Look = { look?: keyof typeof look };

export function Button({
  look: name = "primary",
  className,
  ...props
}: Look & ComponentProps<"button">) {
  return <button type="button" className={cn(base, look[name], className)} {...props} />;
}

export function ButtonLink({
  look: name = "primary",
  className,
  ...props
}: Look & ComponentProps<typeof Link>) {
  return <Link className={cn(base, look[name], className)} {...props} />;
}
