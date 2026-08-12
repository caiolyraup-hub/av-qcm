"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

interface SubmitButtonProps {
  children: ReactNode;
  pendingLabel: string;
  className?: string;
}

/**
 * The only client-side piece a Server Action form needs for a pending
 * state and double-submit prevention (`useFormStatus` only works inside a
 * `<form>` boundary, so this has to be its own small Client Component —
 * the surrounding page stays a Server Component).
 */
export function SubmitButton({
  children,
  pendingLabel,
  className,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  const classes = [
    "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type="submit" disabled={pending} className={classes}>
      {pending ? pendingLabel : children}
    </button>
  );
}
