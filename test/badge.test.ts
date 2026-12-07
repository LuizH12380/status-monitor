import { describe, expect, it } from "vitest";
import { buildUptimeBadge, formatUptime } from "../src/core/badge.ts";
import { overallUptime } from "../src/core/metrics.ts";
import type { CheckResult } from "../src/core/types.ts";

describe("formatUptime", () => {
  it.each([
    [1, "100%"],
    [0.99999, "99.99%"],
    [0.9995, "99.95%"],
    [0.85, "85%"],
    [0.5, "50%"],
    [0, "0%"],
  ])("%d -> %s (truncado, nunca arredonda para cima)", (value, text) => {
    expect(formatUptime(value)).toBe(text);
  });
});

describe("buildUptimeBadge", () => {
  it("gera JSON no formato endpoint do shields.io", () => {
    expect(buildUptimeBadge(0.99999)).toEqual({ schemaVersion: 1, label: "uptime 7d", message: "99.99%", color: "brightgreen" });
  });

  it.each([
    [1, "brightgreen"],
    [0.999, "brightgreen"],
    [0.995, "green"],
    [0.99, "green"],
    [0.97, "yellow"],
    [0.92, "orange"],
    [0.85, "red"],
  ])("uptime %d tem cor %s", (value, color) => {
    expect(buildUptimeBadge(value).color).toBe(color);
  });

  it("sem amostras mostra 'sem dados' em cinza", () => {
    expect(buildUptimeBadge(null)).toMatchObject({ message: "sem dados", color: "lightgrey" });
  });

  it("aceita rótulo customizado", () => {
    expect(buildUptimeBadge(1, "example-com").label).toBe("example-com");
  });
});

describe("overallUptime", () => {
  const NOW = Date.parse("2026-12-07T12:00:00.000Z");
  const DAY = 86_400_000;
  const c = (target: string, ok: boolean, ago: number): CheckResult => ({
    target,
    t: new Date(NOW - ago).toISOString(),
    ok,
    status: ok ? 200 : 500,
    latencyMs: 100,
  });

  it("soma amostras de todos os alvos (não é média de médias)", () => {
    const checks = [c("a", true, 1000), c("a", true, 2000), c("a", true, 3000), c("b", false, 1000)];
    expect(overallUptime(checks, NOW, 7 * DAY)).toBe(0.75);
  });

  it("retorna null sem amostras na janela", () => {
    expect(overallUptime([c("a", true, 8 * DAY)], NOW, 7 * DAY)).toBeNull();
  });
});
