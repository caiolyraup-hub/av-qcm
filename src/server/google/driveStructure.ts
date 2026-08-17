/**
 * The approved AV QCM Drive folder structure (Dia 7, Sessão 2 — approved
 * by Caio before any real mutation):
 *
 * AV QCM
 * └── Clientes
 *     └── [código] — [empresa]
 *         ├── 01 — Onboarding
 *         ├── 02 — Briefing
 *         ├── 03 — Criativos
 *         ├── 04 — Campanhas
 *         ├── 05 — Reuniões
 *         ├── 06 — Relatórios
 *         └── 07 — Documentos
 *
 * Names live only here — nowhere else hardcodes a folder name, so
 * approving a future adjustment (Caio asked for a rename, a new
 * subfolder) only ever touches this one file.
 */

export const DRIVE_ROOT_FOLDER_NAME = "AV QCM";
export const DRIVE_CLIENT_COLLECTION_FOLDER_NAME = "Clientes";

export type ProjectSubfolderKind =
  | "onboarding"
  | "briefing"
  | "creatives"
  | "campaigns"
  | "meetings"
  | "reports"
  | "documents";

export const PROJECT_SUBFOLDER_KINDS: readonly ProjectSubfolderKind[] = [
  "onboarding",
  "briefing",
  "creatives",
  "campaigns",
  "meetings",
  "reports",
  "documents",
];

export const PROJECT_SUBFOLDER_NAMES: Record<ProjectSubfolderKind, string> = {
  onboarding: "01 — Onboarding",
  briefing: "02 — Briefing",
  creatives: "03 — Criativos",
  campaigns: "04 — Campanhas",
  meetings: "05 — Reuniões",
  reports: "06 — Relatórios",
  documents: "07 — Documentos",
};

export type DriveFolderKind =
  "root" | "client_collection" | "project_root" | ProjectSubfolderKind;

const MAX_SAFE_FOLDER_NAME_LENGTH = 200;
const CONTROL_CHARACTER_PATTERN = new RegExp("[\\u0000-\\u001F\\u007F]", "g");

/**
 * Safe display name for a Drive folder: collapses repeated whitespace,
 * strips control characters, never empty, bounded length, keeps
 * Portuguese accents. Never inserts an internal UUID, marker, or secret
 * into the visible name — those live only in `appProperties`.
 */
export function normalizeDriveFolderName(raw: string): string {
  const stripped = raw
    .replace(CONTROL_CHARACTER_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();

  const safe = stripped.length > 0 ? stripped : "Sem nome";
  return safe.length > MAX_SAFE_FOLDER_NAME_LENGTH
    ? safe.slice(0, MAX_SAFE_FOLDER_NAME_LENGTH).trim()
    : safe;
}

/** "00001 — Empresa Exemplo" — the project-root folder name, from the same public identifiers already shown throughout the AV. */
export function buildProjectRootFolderName(
  projectCode: string,
  companyName: string,
): string {
  return normalizeDriveFolderName(`${projectCode} — ${companyName}`);
}

export interface FolderPlanNode {
  kind: DriveFolderKind;
  name: string;
  children: FolderPlanNode[];
}

/** The full approved tree for one project, used both to render the exact preview Caio confirms and to drive provisioning in order (parent before child). */
export function buildProjectFolderPlan(
  projectCode: string,
  companyName: string,
): FolderPlanNode {
  return {
    kind: "root",
    name: DRIVE_ROOT_FOLDER_NAME,
    children: [
      {
        kind: "client_collection",
        name: DRIVE_CLIENT_COLLECTION_FOLDER_NAME,
        children: [
          {
            kind: "project_root",
            name: buildProjectRootFolderName(projectCode, companyName),
            children: PROJECT_SUBFOLDER_KINDS.map((kind) => ({
              kind,
              name: PROJECT_SUBFOLDER_NAMES[kind],
              children: [],
            })),
          },
        ],
      },
    ],
  };
}

/** Flat, parent-first order — exactly the order folders must be created in (a child is never created before its parent is verified active). */
export function flattenFolderPlan(plan: FolderPlanNode): FolderPlanNode[] {
  return [plan, ...plan.children.flatMap(flattenFolderPlan)];
}

/** Total folder count for a single project's tree — always 10 with the current approved structure (root + collection + project root + 7 subfolders). */
export function countFolderPlanNodes(plan: FolderPlanNode): number {
  return flattenFolderPlan(plan).length;
}
