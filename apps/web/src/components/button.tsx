import { cn } from "cn";
import Link from "next/link";
import type { ComponentProps } from "react";

const look = {
  primary: "bg-ink text-white hover:text-tape active:text-tape",
  outline: "border-ink hover:bg-soft active:bg-soft",
  quiet: "underline decoration-1 underline-offset-4 hover:bg-soft active:bg-soft",
} as const;

// The transparent border is what high contrast modes draw as the edge of a button.
const base =
  "inline-flex min-h-12 items-center justify-center rounded-control border-2 border-transparent px-5 text-center font-semibold leading-tight transition-colors duration-120 disabled:opacity-60";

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
