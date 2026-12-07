import type { CheckResult, Target } from "./types.ts";

/** Subconjunto de `fetch` de que precisamos; facilita dublês nos testes. */
export type FetchLike = (
  url: string,
  init: { method: "GET"; redirect: "follow"; signal: AbortSignal; headers: Record<string, string> },
) => Promise<{ status: number; body: { cancel(): Promise<void> } | null }>;

export interface CheckDeps {
  fetch: FetchLike;
  timeoutMs: number;
  /** Relógio em ms (epoch). Chamado no início e no fim da requisição. */
  clock: () => number;
  userAgent?: string;
}

const DEFAULT_USER_AGENT = "status-monitor/0.2 (+https://github.com/LuizH12380/status-monitor)";

/** Faz um GET no alvo com timeout explícito. Nunca lança: falhas viram CheckResult com ok=false. */
export async function checkTarget(target: Target, deps: CheckDeps): Promise<CheckResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, deps.timeoutMs);

  const start = deps.clock();
  const base = { target: target.id, t: new Date(start).toISOString() };
  try {
    const res = await deps.fetch(target.url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": deps.userAgent ?? DEFAULT_USER_AGENT },
    });
    const latencyMs = Math.round(deps.clock() - start);
    await res.body?.cancel().catch(() => undefined);
    const ok = res.status >= 200 && res.status <= 399;
    return ok
      ? { ...base, ok, status: res.status, latencyMs }
      : { ...base, ok, status: res.status, latencyMs, error: `HTTP ${res.status}` };
  } catch (err) {
    const latencyMs = Math.round(deps.clock() - start);
    return { ...base, ok: false, status: null, latencyMs, error: timedOut ? "timeout" : describeError(err) };
  } finally {
    clearTimeout(timer);
  }
}

function describeError(err: unknown): string {
  if (err instanceof Error) {
    const cause = err.cause as { code?: unknown } | undefined;
    if (cause && typeof cause.code === "string") return cause.code;
    return err.message || err.name;
  }
  return String(err);
}
