import type { CheckResult, Config, History, Incident, LatencyPoint, Status, Summary, TargetSummary } from "./types.ts";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const RECENT_LIMIT = 48;
const SERIES_BUCKET_MS = 6 * HOUR_MS;
const SERIES_BUCKETS = 28; // 7 dias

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

/** Percentil pelo método nearest-rank: o valor na posição ceil(p·n) da amostra ordenada; null se vazia. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil(p * sorted.length)));
  return sorted[rank - 1] ?? null;
}

/** Percentil p da latência das checagens bem-sucedidas em (now - windowMs, now]. */
export function latencyPercentile(checks: readonly CheckResult[], now: number, windowMs: number, p: number): number | null {
  return percentile(
    inWindow(checks, now, windowMs).filter((c) => c.ok).map((c) => c.latencyMs),
    p,
  );
}

/** p50/p95 dos sucessos em 28 janelas de 6 h que terminam em now (da mais antiga para a mais recente). */
export function latencySeries(checks: readonly CheckResult[], now: number): LatencyPoint[] {
  return Array.from({ length: SERIES_BUCKETS }, (_, i) => {
    const end = now - (SERIES_BUCKETS - 1 - i) * SERIES_BUCKET_MS;
    const latencies = inWindow(checks, end, SERIES_BUCKET_MS)
      .filter((c) => c.ok)
      .map((c) => c.latencyMs);
    return {
      t: new Date(end - SERIES_BUCKET_MS).toISOString(),
      p50: percentile(latencies, 0.5),
      p95: percentile(latencies, 0.95),
      n: latencies.length,
    };
  });
}

/**
 * Incidente = sequência de >= minFailures falhas consecutivas. Com histerese, só termina após
 * minSuccesses sucessos consecutivos; falhas no meio da recuperação continuam o mesmo incidente.
 * resolvedAt é o primeiro sucesso da sequência que encerrou. Retorna do mais recente para o mais antigo.
 */
export function detectIncidents(checks: readonly CheckResult[], minFailures: number, minSuccesses = 1): Incident[] {
  const sorted = [...checks].sort(byTime);
  const incidents: Incident[] = [];
  let run: CheckResult[] = [];
  let open: Incident | null = null;
  let recovery: CheckResult[] = [];

  for (const c of sorted) {
    if (!c.ok) {
      recovery = [];
      if (open) {
        open.failures += 1;
        open.lastFailure = c.t;
        open.lastError = c.error ?? null;
        continue;
      }
      run.push(c);
      const first = run[0];
      if (first && run.length >= minFailures) {
        open = {
          start: first.t,
          lastFailure: c.t,
          resolvedAt: null,
          failures: run.length,
          ongoing: true,
          lastError: c.error ?? null,
          recoveryChecks: 0,
        };
        run = [];
      }
      continue;
    }
    run = [];
    if (!open) continue;
    recovery.push(c);
    const firstOk = recovery[0];
    if (firstOk && recovery.length >= minSuccesses) {
      incidents.push({ ...open, resolvedAt: firstOk.t, ongoing: false, recoveryChecks: recovery.length });
      open = null;
      recovery = [];
    }
  }
  if (open) incidents.push({ ...open, recoveryChecks: recovery.length });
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
      latencyP50_24hMs: latencyPercentile(checks, now, DAY_MS, 0.5),
      latencyP95_24hMs: latencyPercentile(checks, now, DAY_MS, 0.95),
      checks24h: inWindow(checks, now, DAY_MS).length,
      incidents: detectIncidents(checks, settings.incidentMinFailures, settings.incidentMinSuccesses),
      recent: checks.slice(-RECENT_LIMIT).map((c) => c.ok),
      latencySeries: latencySeries(checks, now),
    };
  });
  return { generatedAt: new Date(now).toISOString(), settings, targets };
}

function withoutTarget(c: CheckResult): Omit<CheckResult, "target"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { target, ...rest } = c;
  return rest;
}
