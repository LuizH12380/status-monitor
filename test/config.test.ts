import { describe, expect, it } from "vitest";
import { ConfigError, DEFAULT_SETTINGS, parseConfig } from "../src/core/config.ts";

const target = (id: string, url = "https://example.com") => ({ id, name: id, url });

describe("parseConfig", () => {
  it("aplica limites padrão quando settings é omitido", () => {
    const cfg = parseConfig({ targets: [target("example")] });
    expect(cfg.settings).toEqual({
      timeoutMs: 10000,
      retentionDays: 7,
      incidentMinFailures: 2,
      incidentMinSuccesses: 1,
      degradedLatencyMs: 2000,
    });
    expect(DEFAULT_SETTINGS.timeoutMs).toBe(10000);
  });

  it("mantém limites informados", () => {
    const cfg = parseConfig({
      settings: { timeoutMs: 5000, retentionDays: 3, incidentMinFailures: 1, incidentMinSuccesses: 3, degradedLatencyMs: 800 },
      targets: [target("a")],
    });
    expect(cfg.settings).toEqual({ timeoutMs: 5000, retentionDays: 3, incidentMinFailures: 1, incidentMinSuccesses: 3, degradedLatencyMs: 800 });
  });

  it("rejeita id duplicado citando o id", () => {
    expect(() => parseConfig({ targets: [target("example"), target("example")] })).toThrow(/example/);
    expect(() => parseConfig({ targets: [target("example"), target("example")] })).toThrow(ConfigError);
  });

  it.each(["ftp://example.com", "example.com", "", "javascript:alert(1)"])("rejeita URL %j", (url) => {
    expect(() => parseConfig({ targets: [target("x", url)] })).toThrow(ConfigError);
  });

  it.each([999, 30001, 0, -1, 1.5])("rejeita timeout fora da faixa: %d", (timeoutMs) => {
    expect(() => parseConfig({ settings: { timeoutMs }, targets: [target("x")] })).toThrow(/timeoutMs/);
  });

  it.each([0, 101, 1.5, "2"])("rejeita incidentMinSuccesses fora da faixa: %j", (incidentMinSuccesses) => {
    expect(() => parseConfig({ settings: { incidentMinSuccesses }, targets: [target("x")] })).toThrow(/incidentMinSuccesses/);
  });

  it("aceita os extremos da faixa de timeout", () => {
    expect(parseConfig({ settings: { timeoutMs: 1000 }, targets: [target("x")] }).settings.timeoutMs).toBe(1000);
    expect(parseConfig({ settings: { timeoutMs: 30000 }, targets: [target("x")] }).settings.timeoutMs).toBe(30000);
  });

  it("rejeita lista de alvos vazia ou ausente", () => {
    expect(() => parseConfig({ targets: [] })).toThrow(ConfigError);
    expect(() => parseConfig({})).toThrow(ConfigError);
    expect(() => parseConfig(null)).toThrow(ConfigError);
  });

  it("rejeita id fora do padrão kebab-case", () => {
    expect(() => parseConfig({ targets: [target("Com Espaço")] })).toThrow(/id/);
  });
});
