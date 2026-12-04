/**
 * Roda uma rodada de checagens: lê config/targets.json, faz GET em cada alvo,
 * atualiza data/history.json (com retenção) e gera data/summary.json.
 * Alvo fora do ar NÃO é erro do processo; só config inválida ou I/O quebrado é.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { checkTarget } from "../core/check.ts";
import { parseConfig } from "../core/config.ts";
import { appendAndPrune, parseHistory, serializeHistory } from "../core/history.ts";
import { buildSummary } from "../core/metrics.ts";

const root = process.cwd();
const paths = {
  config: resolve(root, process.env.STATUS_CONFIG ?? "config/targets.json"),
  history: resolve(root, process.env.STATUS_HISTORY ?? "data/history.json"),
  summary: resolve(root, process.env.STATUS_SUMMARY ?? "data/summary.json"),
};

async function readOptional(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw err;
  }
}

async function main(): Promise<void> {
  const config = parseConfig(JSON.parse(await readFile(paths.config, "utf8")));
  const history = parseHistory(await readOptional(paths.history));

  const results = await Promise.all(
    config.targets.map((target) =>
      checkTarget(target, { fetch, timeoutMs: config.settings.timeoutMs, clock: () => performance.timeOrigin + performance.now() }),
    ),
  );

  const now = Date.now();
  const updated = appendAndPrune(history, results, {
    now,
    retentionDays: config.settings.retentionDays,
    targetIds: config.targets.map((t) => t.id),
  });
  const summary = buildSummary(config, updated, now);

  await mkdir(dirname(paths.history), { recursive: true });
  await writeFile(paths.history, serializeHistory(updated));
  await mkdir(dirname(paths.summary), { recursive: true });
  await writeFile(paths.summary, JSON.stringify(summary, null, 2) + "\n");

  for (const r of results) {
    const status = r.ok ? "OK  " : "FAIL";
    console.log(`${status} ${r.target.padEnd(20)} ${String(r.status ?? "-").padStart(3)} ${String(r.latencyMs).padStart(6)} ms ${r.error ?? ""}`);
  }
  console.log(`histórico: ${updated.checks.length} checagens (retenção ${config.settings.retentionDays} d)`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  process.exitCode = 1;
});
