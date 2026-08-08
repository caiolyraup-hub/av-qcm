import type { DemoProject } from "@/lib/demo/shell-data";
import { StatusBadge } from "./StatusBadge";

interface ProjectSwitcherProps {
  projects: DemoProject[];
}

export function ProjectSwitcher({ projects }: ProjectSwitcherProps) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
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
        <option value="">Seleção de projeto em breve</option>
        {projects.map((project) => (
          <option key={project.code} value={project.code}>
            {project.name}
          </option>
        ))}
      </select>
      <div className="mt-3 flex flex-wrap gap-2">
        {projects.slice(0, 2).map((project) => (
          <StatusBadge
            key={project.code}
            status={project.status}
            label={project.code}
          />
        ))}
      </div>
    </div>
  );
}
