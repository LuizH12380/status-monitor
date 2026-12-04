import type { CheckResult, History } from "./types.ts";

const DAY_MS = 86_400_000;

export function emptyHistory(): History {
  return { version: 1, checks: [] };
}

export interface RetentionOptions {
  now: number;
  retentionDays: number;
  /** Alvos atualmente configurados; checagens de outros alvos são descartadas. */
  targetIds: readonly string[];
}

/** Acrescenta checagens novas e aplica a janela de retenção. Função pura. */
export function appendAndPrune(history: History, fresh: readonly CheckResult[], opts: RetentionOptions): History {
  const cutoff = opts.now - opts.retentionDays * DAY_MS;
  const ids = new Set(opts.targetIds);
  const checks = [...history.checks, ...fresh]
    .filter((c) => ids.has(c.target) && Date.parse(c.t) >= cutoff)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  return { version: 1, checks };
}

/** Serializa com uma checagem por linha, para que cada commit do bot gere um diff curto. */
export function serializeHistory(history: History): string {
  const lines = history.checks.map((c) => "    " + JSON.stringify(c));
  return `{\n  "version": 1,\n  "checks": [\n${lines.join(",\n")}${lines.length ? "\n" : ""}  ]\n}\n`;
}

export function parseHistory(text: string): History {
  if (!text.trim()) return emptyHistory();
  const raw = JSON.parse(text) as { version?: unknown; checks?: unknown };
  if (raw.version !== 1) throw new Error(`history.json: version não suportada (${JSON.stringify(raw.version)})`);
  if (!Array.isArray(raw.checks)) throw new Error("history.json: checks deve ser uma lista");
  return { version: 1, checks: raw.checks as CheckResult[] };
}
