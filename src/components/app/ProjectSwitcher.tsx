import { StatusBadge } from "./StatusBadge";

export interface ProjectOption {
  code: string;
  label: string;
}

interface ProjectSwitcherProps {
  projects?: ProjectOption[];
}

export function ProjectSwitcher({ projects = [] }: ProjectSwitcherProps) {
  const hasProjects = projects.length > 0;

  return (
    <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
      <label
        htmlFor="project-switcher"
        className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
      >
        Projeto em foco
      </label>
      <select
        id="project-switcher"
        disabled
        className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-700 disabled:cursor-not-allowed disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
        defaultValue=""
      >
        <option value="">
          {hasProjects
            ? "Seleção de projeto em breve"
            : "Nenhum projeto real disponível"}
        </option>
        {projects.map((project) => (
          <option key={project.code} value={project.code}>
            {project.label}
          </option>
        ))}
      </select>
      <div className="mt-3 flex flex-wrap gap-2">
        <StatusBadge status="empty" label="Sem projeto selecionado" />
        <StatusBadge status="blocked" label="Banco não conectado" />
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        A seleção será habilitada quando existirem projetos reais no banco.
      </p>
    </div>
  );
}
