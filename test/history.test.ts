import { describe, expect, it } from "vitest";
import { appendAndPrune, parseHistory, serializeHistory } from "../src/core/history.ts";
import type { CheckResult } from "../src/core/types.ts";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-04T12:00:00.000Z");
const at = (ms: number) => new Date(ms).toISOString();
const check = (target: string, t: number, ok = true): CheckResult => ({ target, t: at(t), ok, status: ok ? 200 : 500, latencyMs: 100 });

describe("appendAndPrune", () => {
  it("descarta checagens mais antigas que a retenção", () => {
    const old = check("a", NOW - 8 * DAY);
    const recent = check("a", NOW - 6 * DAY);
    const fresh = check("a", NOW);
    const h = appendAndPrune({ version: 1, checks: [old, recent] }, [fresh], { now: NOW, retentionDays: 7, targetIds: ["a"] });
    expect(h.checks).toEqual([recent, fresh]);
  });

  it("remove checagens de alvos que saíram da config", () => {
    const h = appendAndPrune({ version: 1, checks: [check("gone", NOW - 1000)] }, [check("a", NOW)], {
      now: NOW,
      retentionDays: 7,
      targetIds: ["a"],
    });
    expect(h.checks.map((c) => c.target)).toEqual(["a"]);
  });

  it("ordena por horário", () => {
    const h = appendAndPrune({ version: 1, checks: [check("a", NOW)] }, [check("a", NOW - 1000)], {
      now: NOW,
      retentionDays: 7,
      targetIds: ["a"],
    });
    expect(h.checks.map((c) => c.t)).toEqual([at(NOW - 1000), at(NOW)]);
  });
});

describe("serialização", () => {
  it("grava uma checagem por linha e relê o mesmo conteúdo", () => {
    const h = { version: 1 as const, checks: [check("a", NOW - 1000), check("b", NOW, false)] };
    const text = serializeHistory(h);
    const lines = text.trim().split("\n");
    expect(lines).toHaveLength(7);
    expect(lines.filter((l) => l.includes("\"target\""))).toHaveLength(2);
    expect(parseHistory(text)).toEqual(h);
  });

  it("aceita arquivo vazio ou ausente como histórico vazio", () => {
    expect(parseHistory("")).toEqual({ version: 1, checks: [] });
  });

  it("rejeita histórico de versão desconhecida", () => {
    expect(() => parseHistory('{"version":2,"checks":[]}')).toThrow(/version/);
  });
});
