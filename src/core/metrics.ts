import type { CheckResult, Config, History, Incident, Status, Summary, TargetSummary } from "./types.ts";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const RECENT_LIMIT = 48;

const ts = (c: CheckResult) => Date.parse(c.t);
const byTime = (a: CheckResult, b: CheckResult) => ts(a) - ts(b);

function inWindow(checks: readonly CheckResult[], now: number, windowMs: number): CheckResult[] {
  return checks.filter((c) => ts(c) > now - windowMs && ts(c) <= now);
}

/** Fração de checagens bem-sucedidas em (now - windowMs, now]; null sem amostras. */
export function uptime(checks: readonly CheckResult[], now: number, windowMs: number): number | null {
  const sample = inWindow(checks, now, windowMs);
  if (sample.length === 0) return null;
  return sample.filter((c) => c.ok).length / sample.length;
}

/** Uptime agregado de todos os alvos: soma as amostras (não é média das médias por alvo). */
export function overallUptime(checks: readonly CheckResult[], now: number, windowMs: number): number | null {
  return uptime(checks, now, windowMs);
}

/** Latência média (ms, arredondada) das checagens bem-sucedidas na janela; null se nenhuma. */
export function averageLatency(checks: readonly CheckResult[], now: number, windowMs: number): number | null {
  const sample = inWindow(checks, now, windowMs).filter((c) => c.ok);
  if (sample.length === 0) return null;
  return Math.round(sample.reduce((sum, c) => sum + c.latencyMs, 0) / sample.length);
}

/**
 * Incidente = sequência máxima de falhas consecutivas com tamanho >= minFailures.
 * Retorna do mais recente para o mais antigo.
 */
export function detectIncidents(checks: readonly CheckResult[], minFailures: number): Incident[] {
  const sorted = [...checks].sort(byTime);
  const incidents: Incident[] = [];
  let run: CheckResult[] = [];

  const close = (resolvedBy: CheckResult | null) => {
    const first = run[0];
    const last = run[run.length - 1];
    if (first && last && run.length >= minFailures) {
      incidents.push({
        start: first.t,
        lastFailure: last.t,
        resolvedAt: resolvedBy ? resolvedBy.t : null,
        failures: run.length,
        ongoing: resolvedBy === null,
        lastError: last.error ?? null,
      });
    }
    run = [];
  };

  for (const c of sorted) {
    if (c.ok) close(c);
    else run.push(c);
  }
  if (run.length) close(null);
  return incidents.reverse();
}

export function currentStatus(checks: readonly CheckResult[], degradedLatencyMs: number): Status {
  const last = [...checks].sort(byTime).at(-1);
  if (!last) return "unknown";
  if (!last.ok) return "down";
  return last.latencyMs > degradedLatencyMs ? "degraded" : "up";
}

export function buildSummary(config: Config, history: History, now: number): Summary {
  const { settings } = config;
  const targets: TargetSummary[] = config.targets.map((target) => {
    const checks = history.checks.filter((c) => c.target === target.id).sort(byTime);
    const last = checks.at(-1);
    const lastCheck = last ? withoutTarget(last) : null;
    return {
      id: target.id,
      name: target.name,
      url: target.url,
      status: currentStatus(checks, settings.degradedLatencyMs),
      lastCheck,
      uptime24h: uptime(checks, now, DAY_MS),
      uptime7d: uptime(checks, now, 7 * DAY_MS),
      avgLatency24hMs: averageLatency(checks, now, DAY_MS),
      checks24h: inWindow(checks, now, DAY_MS).length,
      incidents: detectIncidents(checks, settings.incidentMinFailures),
      recent: checks.slice(-RECENT_LIMIT).map((c) => c.ok),
    };
  });
  return { generatedAt: new Date(now).toISOString(), settings, targets };
}

function withoutTarget(c: CheckResult): Omit<CheckResult, "target"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { target, ...rest } = c;
  return rest;
}
