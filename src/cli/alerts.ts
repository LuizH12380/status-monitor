/**
 * Sincroniza issues de incidente com data/summary.json.
 * Uso: npm run alerts [-- --dry-run]
 * Env: GITHUB_TOKEN, GITHUB_REPOSITORY (owner/name), STATUS_SUMMARY, STATUS_PAGE_URL.
 * Em --dry-run sem token, considera que não há issues abertas e não chama a API.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { syncIncidentIssues, type IssueTracker } from "../core/alerts.ts";
import { createGitHubIssueTracker } from "../core/github-issues.ts";
import type { Summary } from "../core/types.ts";

const dryRun = process.argv.includes("--dry-run");
const summaryPath = resolve(process.cwd(), process.env.STATUS_SUMMARY ?? "data/summary.json");
const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY;
const pageUrl = process.env.STATUS_PAGE_URL || undefined;

/** Tracker sem efeitos, usado só em dry-run local sem credenciais. */
const offlineTracker: IssueTracker = {
  listOpen: async () => [],
  ensureLabel: async () => undefined,
  create: async () => 0,
  comment: async () => undefined,
  close: async () => undefined,
};

async function main(): Promise<void> {
  const summary = JSON.parse(await readFile(summaryPath, "utf8")) as Summary;

  let tracker = offlineTracker;
  if (token && repo) {
    tracker = createGitHubIssueTracker({ fetch, token, repo });
  } else if (!dryRun) {
    throw new Error("GITHUB_TOKEN e GITHUB_REPOSITORY são obrigatórios (ou use --dry-run)");
  } else {
    console.log("dry-run sem GITHUB_TOKEN/GITHUB_REPOSITORY: assumindo nenhuma issue aberta");
  }

  const plan = await syncIncidentIssues(summary, tracker, { dryRun, ...(pageUrl ? { pageUrl } : {}) });
  const prefix = dryRun ? "[dry-run] " : "";
  if (plan.length === 0) console.log(`${prefix}nenhuma ação: ${summary.targets.length} alvos sem mudança de incidente`);
  for (const a of plan) {
    console.log(a.kind === "open" ? `${prefix}ABRIR   ${a.target.padEnd(20)} ${a.title}` : `${prefix}FECHAR  ${a.target.padEnd(20)} #${a.issue}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exitCode = 1;
});
