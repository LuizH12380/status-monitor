export interface Target {
  id: string;
  name: string;
  url: string;
}

export interface Settings {
  /** Timeout por requisição, em ms (1000–30000). */
  timeoutMs: number;
  /** Quantos dias de checagens manter em data/history.json. */
  retentionDays: number;
  /** Falhas consecutivas necessárias para abrir um incidente. */
  incidentMinFailures: number;
  /** Sucessos consecutivos necessários para encerrar um incidente (histerese). */
  incidentMinSuccesses: number;
  /** Latência acima da qual um sucesso conta como "degraded", em ms. */
  degradedLatencyMs: number;
}

export interface Config {
  settings: Settings;
  targets: Target[];
}

export interface CheckResult {
  target: string;
  /** Horário de início da checagem (ISO 8601, UTC). */
  t: string;
  ok: boolean;
  /** Status HTTP final; null quando não houve resposta. */
  status: number | null;
  latencyMs: number;
  error?: string;
}

export interface History {
  version: 1;
  checks: CheckResult[];
}

export type Status = "up" | "degraded" | "down" | "unknown";

export interface Incident {
  start: string;
  lastFailure: string;
  resolvedAt: string | null;
  failures: number;
  ongoing: boolean;
  lastError: string | null;
  /** Sucessos consecutivos desde a última falha (0 enquanto falha; = incidentMinSuccesses ao encerrar). */
  recoveryChecks: number;
}

/** Ponto da série de latência: janela de 6 h que começa em t. p50/p95 nulos sem sucessos (n = 0). */
export interface LatencyPoint {
  t: string;
  p50: number | null;
  p95: number | null;
  n: number;
}

export interface TargetSummary {
  id: string;
  name: string;
  url: string;
  status: Status;
  lastCheck: Omit<CheckResult, "target"> | null;
  uptime24h: number | null;
  uptime7d: number | null;
  avgLatency24hMs: number | null;
  /** Percentis (nearest-rank) da latência dos sucessos nas últimas 24 h. */
  latencyP50_24hMs: number | null;
  latencyP95_24hMs: number | null;
  checks24h: number;
  incidents: Incident[];
  /** Resultado (ok/falha) das últimas checagens, da mais antiga para a mais recente. */
  recent: boolean[];
  /** p50/p95 dos últimos 7 dias em janelas de 6 h, da mais antiga para a mais recente. */
  latencySeries: LatencyPoint[];
}

export interface Summary {
  generatedAt: string;
  settings: Settings;
  targets: TargetSummary[];
}
