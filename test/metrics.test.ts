import { describe, expect, it } from "vitest";
import { averageLatency, buildSummary, currentStatus, detectIncidents, latencyPercentile, latencySeries, percentile, uptime } from "../src/core/metrics.ts";
import type { CheckResult } from "../src/core/types.ts";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = Date.parse("2026-12-04T12:00:00.000Z");
const at = (ms: number) => new Date(ms).toISOString();
const ok = (t: number, latencyMs = 100, target = "a"): CheckResult => ({ target, t: at(t), ok: true, status: 200, latencyMs });
const fail = (t: number, target = "a"): CheckResult => ({ target, t: at(t), ok: false, status: 500, latencyMs: 9000, error: "HTTP 500" });

describe("uptime", () => {
  it("3 sucessos e 1 falha em 24h dão 75%", () => {
    const checks = [ok(NOW - 3 * HOUR), fail(NOW - 2 * HOUR), ok(NOW - HOUR), ok(NOW)];
    expect(uptime(checks, NOW, DAY)).toBe(0.75);
  });

  it("ignora checagens fora da janela", () => {
    const checks = [fail(NOW - 2 * DAY), ok(NOW)];
    expect(uptime(checks, NOW, DAY)).toBe(1);
    expect(uptime(checks, NOW, 7 * DAY)).toBe(0.5);
  });

  it("retorna null sem amostras (não 100%)", () => {
    expect(uptime([], NOW, DAY)).toBeNull();
    expect(uptime([ok(NOW - 2 * DAY)], NOW, DAY)).toBeNull();
  });
});

describe("averageLatency", () => {
  it("considera apenas sucessos na janela", () => {
    const checks = [ok(NOW - 2 * DAY, 1000), ok(NOW - HOUR, 100), fail(NOW - 30 * MIN), ok(NOW, 300)];
    expect(averageLatency(checks, NOW, DAY)).toBe(200);
  });

  it("arredonda para ms inteiros", () => {
    expect(averageLatency([ok(NOW - 1, 100), ok(NOW, 101)], NOW, DAY)).toBe(101);
  });

  it("retorna null sem sucessos", () => {
    expect(averageLatency([fail(NOW)], NOW, DAY)).toBeNull();
  });
});

describe("percentile (nearest-rank)", () => {
  it("p50 e p95 de 100, 200, 300, 400 e 1000 ms", () => {
    const values = [400, 100, 1000, 300, 200];
    expect(percentile(values, 0.5)).toBe(300);
    expect(percentile(values, 0.95)).toBe(1000);
  });

  it("devolve um valor observado, sem interpolar", () => {
    expect(percentile([100, 200], 0.5)).toBe(100);
    expect(percentile([100, 200], 0.95)).toBe(200);
  });

  it("null para amostra vazia", () => expect(percentile([], 0.5)).toBeNull());
});

describe("latencyPercentile", () => {
  it("considera só sucessos dentro da janela", () => {
    const checks = [ok(NOW - 2 * DAY, 5000), ok(NOW - HOUR, 100), fail(NOW - 30 * MIN), ok(NOW, 300)];
    expect(latencyPercentile(checks, NOW, DAY, 0.95)).toBe(300);
    expect(latencyPercentile(checks, NOW, DAY, 0.5)).toBe(100);
    expect(latencyPercentile([fail(NOW)], NOW, DAY, 0.5)).toBeNull();
  });
});

describe("latencySeries", () => {
  it("gera 28 janelas de 6 h terminando em now, da mais antiga para a mais recente", () => {
    const series = latencySeries([], NOW);
    expect(series).toHaveLength(28);
    expect(series[0]?.t).toBe(at(NOW - 7 * DAY));
    expect(series[27]?.t).toBe(at(NOW - 6 * HOUR));
    expect(series.every((p) => p.p50 === null && p.p95 === null && p.n === 0)).toBe(true);
  });

  it("calcula p50/p95 por janela só com sucessos", () => {
    const checks = [ok(NOW - HOUR, 100), ok(NOW - 2 * HOUR, 300), fail(NOW - 3 * HOUR), ok(NOW, 200), ok(NOW - 7 * HOUR, 900)];
    const series = latencySeries(checks, NOW);
    expect(series[27]).toEqual({ t: at(NOW - 6 * HOUR), p50: 200, p95: 300, n: 3 });
    expect(series[26]).toEqual({ t: at(NOW - 12 * HOUR), p50: 900, p95: 900, n: 1 });
    expect(series[25]).toEqual({ t: at(NOW - 18 * HOUR), p50: null, p95: null, n: 0 });
  });
});

describe("detectIncidents", () => {
  const base = Date.parse("2026-12-04T09:30:00.000Z");
  const step = 30 * MIN;

  it("falha isolada não abre incidente com limiar 2", () => {
    const checks = [ok(base), fail(base + step), ok(base + 2 * step)];
    expect(detectIncidents(checks, 2)).toEqual([]);
  });

  it("registra incidente resolvido na primeira checagem bem-sucedida", () => {
    const checks = [ok(base), fail(base + step), fail(base + 2 * step), ok(base + 3 * step)];
    expect(detectIncidents(checks, 2)).toEqual([
      {
        start: "2026-12-04T10:00:00.000Z",
        lastFailure: "2026-12-04T10:30:00.000Z",
        resolvedAt: "2026-12-04T11:00:00.000Z",
        failures: 2,
        ongoing: false,
        lastError: "HTTP 500",
        recoveryChecks: 1,
      },
    ]);
  });

  it("marca incidente em andamento quando as últimas checagens falharam", () => {
    const checks = [ok(base), fail(base + step), fail(base + 2 * step)];
    const [incident] = detectIncidents(checks, 2);
    expect(incident).toMatchObject({ ongoing: true, resolvedAt: null, failures: 2, recoveryChecks: 0 });
  });

  describe("histerese (minSuccesses)", () => {
    it("um sucesso não encerra quando são exigidos 2", () => {
      const checks = [ok(base), fail(base + step), fail(base + 2 * step), ok(base + 3 * step)];
      const [incident] = detectIncidents(checks, 2, 2);
      expect(incident).toMatchObject({ ongoing: true, resolvedAt: null, failures: 2, recoveryChecks: 1 });
      expect(incident?.lastFailure).toBe(at(base + 2 * step));
    });

    it("encerra no primeiro sucesso da sequência de N", () => {
      const checks = [fail(base), fail(base + step), ok(base + 2 * step), ok(base + 3 * step), ok(base + 4 * step)];
      expect(detectIncidents(checks, 2, 2)).toEqual([
        {
          start: at(base),
          lastFailure: at(base + step),
          resolvedAt: at(base + 2 * step),
          failures: 2,
          ongoing: false,
          lastError: "HTTP 500",
          recoveryChecks: 2,
        },
      ]);
    });

    it("alvo oscilando vira um único incidente com todas as falhas", () => {
      // 10:00 F, 10:30 F, 11:00 OK, 11:30 F, 12:00 OK, 12:30 OK
      const t0 = Date.parse("2026-12-04T10:00:00.000Z");
      const checks = [fail(t0), fail(t0 + step), ok(t0 + 2 * step), fail(t0 + 3 * step), ok(t0 + 4 * step), ok(t0 + 5 * step)];
      const incidents = detectIncidents(checks, 2, 2);
      expect(incidents).toHaveLength(1);
      expect(incidents[0]).toMatchObject({
        start: "2026-12-04T10:00:00.000Z",
        lastFailure: "2026-12-04T11:30:00.000Z",
        resolvedAt: "2026-12-04T12:00:00.000Z",
        failures: 3,
        ongoing: false,
      });
    });

    it("sem histerese o mesmo padrão gera incidente resolvido e falha isolada ignorada", () => {
      const t0 = Date.parse("2026-12-04T10:00:00.000Z");
      const checks = [fail(t0), fail(t0 + step), ok(t0 + 2 * step), fail(t0 + 3 * step), ok(t0 + 4 * step), ok(t0 + 5 * step)];
      expect(detectIncidents(checks, 2, 1).map((i) => i.failures)).toEqual([2]);
    });

    it("histerese não afeta a abertura: falhas antes do limiar não viram incidente", () => {
      expect(detectIncidents([ok(base), fail(base + step), ok(base + 2 * step)], 2, 3)).toEqual([]);
    });
  });

  it("com limiar 1 uma falha isolada já é incidente", () => {
    expect(detectIncidents([ok(base), fail(base + step), ok(base + 2 * step)], 1)).toHaveLength(1);
  });

  it("ordena checagens antes de detectar e retorna o mais recente primeiro", () => {
    const checks = [fail(base + 5 * step), fail(base), ok(base + 2 * step), fail(base + step), fail(base + 4 * step), ok(base + 3 * step)];
    const incidents = detectIncidents(checks, 2);
    expect(incidents.map((i) => i.start)).toEqual([at(base + 4 * step), at(base)]);
  });
});

describe("currentStatus", () => {
  it("unknown sem checagens", () => expect(currentStatus([], 2000)).toBe("unknown"));
  it("down quando a última falhou", () => expect(currentStatus([ok(NOW - HOUR), fail(NOW)], 2000)).toBe("down"));
  it("degraded quando a última teve sucesso lento", () => expect(currentStatus([ok(NOW, 2500)], 2000)).toBe("degraded"));
  it("up quando a última teve sucesso dentro do limiar", () => expect(currentStatus([fail(NOW - HOUR), ok(NOW, 2000)], 2000)).toBe("up"));
});

describe("buildSummary", () => {
  it("gera um item por alvo configurado, inclusive sem dados", () => {
    const config = {
      settings: { timeoutMs: 10000, retentionDays: 7, incidentMinFailures: 2, incidentMinSuccesses: 1, degradedLatencyMs: 2000 },
      targets: [
        { id: "a", name: "Alvo A", url: "https://example.com" },
        { id: "b", name: "Alvo B", url: "https://example.org" },
      ],
    };
    const history = { version: 1 as const, checks: [ok(NOW - HOUR, 100), fail(NOW - 30 * MIN), ok(NOW, 300)] };
    const s = buildSummary(config, history, NOW);
    expect(s.generatedAt).toBe(at(NOW));
    expect(s.settings).toEqual(config.settings);
    expect(s.targets).toEqual([
      {
        id: "a",
        name: "Alvo A",
        url: "https://example.com",
        status: "up",
        lastCheck: { t: at(NOW), ok: true, status: 200, latencyMs: 300 },
        uptime24h: 2 / 3,
        uptime7d: 2 / 3,
        avgLatency24hMs: 200,
        latencyP50_24hMs: 100,
        latencyP95_24hMs: 300,
        checks24h: 3,
        incidents: [],
        recent: [true, false, true],
        latencySeries: expect.any(Array),
      },
      {
        id: "b",
        name: "Alvo B",
        url: "https://example.org",
        status: "unknown",
        lastCheck: null,
        uptime24h: null,
        uptime7d: null,
        avgLatency24hMs: null,
        latencyP50_24hMs: null,
        latencyP95_24hMs: null,
        checks24h: 0,
        incidents: [],
        recent: [],
        latencySeries: expect.any(Array),
      },
    ]);
    expect(s.targets[0]?.latencySeries.at(-1)).toEqual({ t: at(NOW - 6 * HOUR), p50: 100, p95: 300, n: 2 });
  });

  it("limita a faixa 'recent' às últimas 48 checagens", () => {
    const config = {
      settings: { timeoutMs: 10000, retentionDays: 7, incidentMinFailures: 2, incidentMinSuccesses: 1, degradedLatencyMs: 2000 },
      targets: [{ id: "a", name: "A", url: "https://example.com" }],
    };
    const checks = Array.from({ length: 60 }, (_, i) => ok(NOW - (59 - i) * MIN));
    const s = buildSummary(config, { version: 1, checks }, NOW);
    expect(s.targets[0]?.recent).toHaveLength(48);
  });
});
