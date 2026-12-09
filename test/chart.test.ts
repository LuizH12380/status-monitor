import { describe, expect, it } from "vitest";
import { buildLatencyChart, niceMax } from "../site/chart.js";

const point = (i: number, p50: number | null, p95: number | null) => ({
  t: new Date(Date.UTC(2026, 11, 2, i * 6)).toISOString(),
  p50,
  p95,
  n: p50 === null ? 0 : 10,
});

const SIZE = { width: 300, height: 100, pad: { top: 10, right: 10, bottom: 10, left: 40 } };

describe("niceMax", () => {
  it.each([
    [0, 100],
    [87, 100],
    [100, 100],
    [101, 200],
    [340, 500],
    [1200, 2000],
    [6000, 10000],
  ])("%d → %d", (value, expected) => expect(niceMax(value)).toBe(expected));
});

describe("buildLatencyChart", () => {
  it("escala x pelos índices e y de 0 até o teto arredondado do p95", () => {
    const chart = buildLatencyChart([point(0, 100, 200), point(1, 150, 400), point(2, 50, 300)], SIZE);
    expect(chart.empty).toBe(false);
    expect(chart.yMax).toBe(500);
    // x: 40 → 290 (largura útil 250); y: 90 (0 ms) → 10 (500 ms)
    expect(chart.p95).toBe("M40 58L165 26L290 42");
    expect(chart.p50).toBe("M40 74L165 66L290 82");
    expect(chart.ticks).toEqual([
      { y: 90, label: "0" },
      { y: 50, label: "250 ms" },
      { y: 10, label: "500 ms" },
    ]);
  });

  it("interrompe a linha em janelas sem dado (não liga pontos distantes)", () => {
    const chart = buildLatencyChart([point(0, 100, 100), point(1, null, null), point(2, 100, 100), point(3, 100, 100)], SIZE);
    expect(chart.p50.match(/M/g)).toHaveLength(2);
    expect(chart.p50.startsWith("M40 ")).toBe(true);
  });

  it("devolve um ponto por janela com dado, com texto para o <title>", () => {
    const chart = buildLatencyChart([point(0, 100, 200), point(1, null, null)], SIZE);
    expect(chart.points).toHaveLength(1);
    expect(chart.points[0]).toMatchObject({ x: 40, label: expect.stringContaining("p50 100 ms · p95 200 ms · 10 amostras") });
  });

  it("série vazia ou sem dado vira gráfico vazio", () => {
    expect(buildLatencyChart([], SIZE)).toMatchObject({ empty: true, p50: "", p95: "", points: [] });
    expect(buildLatencyChart([point(0, null, null)], SIZE).empty).toBe(true);
  });
});
