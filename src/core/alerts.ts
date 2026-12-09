/**
 * Alertas via issues do GitHub: decide (função pura) e aplica (via IssueTracker injetado)
 * a abertura/fechamento de uma issue por alvo em incidente.
 */
import type { Summary, TargetSummary } from "./types.ts";

export const INCIDENT_LABEL = "incident";

export interface OpenIssue {
  number: number;
  title: string;
  body: string | null;
}

/** Porta para o sistema de issues; implementada pelo cliente REST do GitHub e por dublês nos testes. */
export interface IssueTracker {
  listOpen(label: string): Promise<OpenIssue[]>;
  ensureLabel(label: string): Promise<void>;
  create(input: { title: string; body: string; labels: string[] }): Promise<number>;
  comment(number: number, body: string): Promise<void>;
  close(number: number): Promise<void>;
}

export type IssueAction =
  | { kind: "open"; target: string; title: string; body: string }
  | { kind: "close"; target: string; issue: number; comment: string };

export interface PlanOptions {
  /** URL da página de status, citada no corpo da issue. */
  pageUrl?: string;
}

const MARKER_RE = /<!-- status-monitor:target=([a-z0-9][a-z0-9-]*) -->/;

export const markerFor = (targetId: string) => `<!-- status-monitor:target=${targetId} -->`;

export function targetOfIssue(issue: OpenIssue): string | null {
  return issue.body?.match(MARKER_RE)?.[1] ?? null;
}

function fmtDuration(fromIso: string, toIso: string): string {
  const min = Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60_000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

function openBody(t: TargetSummary, opts: PlanOptions): string {
  const incident = t.incidents[0];
  const lines = [
    `O monitor detectou que **${t.name}** (${t.url}) está fora do ar.`,
    "",
    `- Início: ${incident?.start ?? "—"}`,
    `- Falhas consecutivas: ${incident?.failures ?? "—"}`,
    `- Último erro: ${incident?.lastError ?? "—"}`,
  ];
  if (opts.pageUrl) lines.push(`- Página de status: ${opts.pageUrl}`);
  lines.push("", "Esta issue será comentada e fechada automaticamente quando o alvo voltar.", "", markerFor(t.id));
  return lines.join("\n");
}

function closeComment(t: TargetSummary, minSuccesses: number): string {
  const incident = t.incidents[0];
  if (incident && !incident.ongoing && incident.resolvedAt) {
    const lines = [
      `Resolvido: **${t.name}** voltou a responder em ${incident.resolvedAt}.`,
      "",
      `- Duração: ${fmtDuration(incident.start, incident.resolvedAt)}`,
      `- ${incident.failures} falhas (último erro: ${incident.lastError ?? "—"})`,
    ];
    if (minSuccesses > 1) lines.push(`- Fechado após ${minSuccesses} checagens bem-sucedidas seguidas (histerese)`);
    return lines.join("\n");
  }
  return `Resolvido: **${t.name}** voltou a responder em ${t.lastCheck?.t ?? "—"}.`;
}

/** Compara o resumo atual com as issues abertas e decide o que abrir/fechar. Função pura. */
export function planIncidentIssues(summary: Summary, openIssues: readonly OpenIssue[], opts: PlanOptions = {}): IssueAction[] {
  const byTarget = new Map<string, number[]>();
  for (const issue of [...openIssues].sort((a, b) => a.number - b.number)) {
    const id = targetOfIssue(issue);
    if (id) byTarget.set(id, [...(byTarget.get(id) ?? []), issue.number]);
  }

  // summary.json anterior à v0.3.0 não tem incidentMinSuccesses: equivale a 1.
  const minSuccesses = summary.settings.incidentMinSuccesses ?? 1;
  const actions: IssueAction[] = [];
  for (const t of summary.targets) {
    const existing = byTarget.get(t.id) ?? [];
    const ongoing = t.incidents[0]?.ongoing === true;
    if (existing.length === 0 && ongoing) {
      actions.push({ kind: "open", target: t.id, title: `[incident] ${t.name} fora do ar`, body: openBody(t, opts) });
    } else if (existing.length > 0 && !ongoing && (t.status === "up" || t.status === "degraded")) {
      // Com histerese, o alvo pode estar "up" com o incidente ainda em andamento (em recuperação).
      const comment = closeComment(t, minSuccesses);
      for (const issue of existing) actions.push({ kind: "close", target: t.id, issue, comment });
    }
  }
  return actions;
}

export interface SyncOptions extends PlanOptions {
  /** Só lê as issues e devolve o plano, sem escrever nada. */
  dryRun?: boolean;
}

/** Lê as issues abertas, calcula o plano e o aplica no tracker. Devolve o plano. */
export async function syncIncidentIssues(summary: Summary, tracker: IssueTracker, opts: SyncOptions = {}): Promise<IssueAction[]> {
  const plan = planIncidentIssues(summary, await tracker.listOpen(INCIDENT_LABEL), opts);
  if (opts.dryRun) return plan;
  if (plan.some((a) => a.kind === "open")) await tracker.ensureLabel(INCIDENT_LABEL);
  for (const action of plan) {
    if (action.kind === "open") {
      await tracker.create({ title: action.title, body: action.body, labels: [INCIDENT_LABEL] });
    } else {
      await tracker.comment(action.issue, action.comment);
      await tracker.close(action.issue);
    }
  }
  return plan;
}
