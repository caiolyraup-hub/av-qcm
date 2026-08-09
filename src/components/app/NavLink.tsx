"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  onNavigate?: () => void;
}

// Marks the active route with aria-current="page" so assistive tech and the
// visual style agree on "where am I" — requires the pathname, so this one
// leaf has to be a Client Component while the rest of the shell stays server.
export function NavLink({ href, children, onNavigate }: NavLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href ||
    (href !== "/app" && Boolean(pathname?.startsWith(`${href}/`)));

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
        isActive
          ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
          : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
      }`}
    >
      {children}
    </Link>
  );
}
