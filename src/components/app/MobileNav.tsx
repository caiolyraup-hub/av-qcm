"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NavLink } from "./NavLink";

interface MobileNavItem {
  key: string;
  href: string;
  label: string;
  visualId: string;
}

interface MobileNavGroup {
  id: string;
  label: string;
  items: MobileNavItem[];
}

interface MobileNavProps {
  groups: MobileNavGroup[];
  assistantName: string;
}

const FOCUSABLE_SELECTOR = "a[href], button:not([disabled])";

// Compact drawer navigation for small screens. Receives the already
// permission-filtered groups from Sidebar (server-side) — no permission
// logic runs here, this only renders the list and manages open/close state.
export function MobileNav({ groups, assistantName }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  const headingId = useId();

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstFocusable =
      panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="border-b border-zinc-200 bg-white px-4 py-3 lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            QCM Digital
          </p>
          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            AV da QCM · {assistantName}
          </p>
        </div>
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(true)}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
        >
          Menu
          <span className="sr-only"> de navegação</span>
        </button>
      </div>

      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={close}
            className="fixed inset-0 z-40 bg-zinc-950/50"
          />
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={headingId}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col gap-4 overflow-y-auto bg-white p-4 shadow-lg dark:bg-zinc-950"
          >
            <div className="flex items-center justify-between">
              <p
                id={headingId}
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-50"
              >
                Navegação
              </p>
              <button
                type="button"
                onClick={close}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Fechar
                <span className="sr-only"> navegação</span>
              </button>
            </div>

            <nav aria-label="Navegação principal (menu)">
              <ul className="flex flex-col gap-4">
                {groups.map((group) => (
                  <li key={group.id}>
                    <p className="px-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                      {group.label}
                    </p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {group.items.map((item) => (
                        <li key={item.href}>
                          <NavLink href={item.href} onNavigate={close}>
                            <span
                              aria-hidden="true"
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-zinc-200 text-[10px] font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400"
                            >
                              {item.visualId}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </>
      ) : null}
    </div>
  );
}
