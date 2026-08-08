import { APP_NAVIGATION } from "@/config/navigation";

interface SidebarProps {
  assistantName: string;
}

export function Sidebar({ assistantName }: SidebarProps) {
  return (
    <aside className="border-b border-zinc-200 bg-white lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex h-full flex-col gap-5 px-4 py-4 lg:fixed lg:w-64 lg:px-5 lg:py-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            QCM Digital
          </p>
          <p className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            AV da QCM
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {assistantName} como centro da operação
          </p>
        </div>

        <nav aria-label="Navegação principal" className="flex-1">
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-5 lg:grid-cols-1">
            {APP_NAVIGATION.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="block rounded-md px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <form action="/logout" method="post" className="hidden lg:block">
          <button
            type="submit"
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
          >
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
