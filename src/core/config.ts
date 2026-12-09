import type { Config, Settings, Target } from "./types.ts";

export class ConfigError extends Error {
  override name = "ConfigError";
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  timeoutMs: 10_000,
  retentionDays: 7,
  incidentMinFailures: 2,
  incidentMinSuccesses: 1,
  degradedLatencyMs: 2_000,
});

const LIMITS: Record<keyof Settings, [min: number, max: number]> = {
  timeoutMs: [1_000, 30_000],
  retentionDays: [1, 30],
  incidentMinFailures: [1, 100],
  incidentMinSuccesses: [1, 100],
  degradedLatencyMs: [1, 60_000],
};

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function parseSettings(raw: unknown): Settings {
  if (raw === undefined) return { ...DEFAULT_SETTINGS };
  if (!isObject(raw)) throw new ConfigError("settings deve ser um objeto");
  const settings = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(LIMITS) as Array<keyof Settings>) {
    const value = raw[key];
    if (value === undefined) continue;
    const [min, max] = LIMITS[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      throw new ConfigError(`settings.${key} deve ser inteiro entre ${min} e ${max} (recebido: ${JSON.stringify(value)})`);
    }
    settings[key] = value;
  }
  return settings;
}

function parseTarget(raw: unknown, index: number): Target {
  if (!isObject(raw)) throw new ConfigError(`targets[${index}] deve ser um objeto`);
  const { id, name, url } = raw;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new ConfigError(`targets[${index}].id deve ser kebab-case minúsculo (recebido: ${JSON.stringify(id)})`);
  }
  if (typeof url !== "string" || !isHttpUrl(url)) {
    throw new ConfigError(`targets[${index}] (${id}): url deve ser http:// ou https:// (recebido: ${JSON.stringify(url)})`);
  }
  return { id, name: typeof name === "string" && name.trim() ? name.trim() : id, url };
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** Valida a config bruta (já parseada de JSON) e aplica os limites padrão. */
export function parseConfig(raw: unknown): Config {
  if (!isObject(raw)) throw new ConfigError("config deve ser um objeto");
  if (!Array.isArray(raw.targets) || raw.targets.length === 0) {
    throw new ConfigError("config.targets deve ser uma lista não vazia");
  }
  const settings = parseSettings(raw.settings);
  const targets = raw.targets.map(parseTarget);
  const seen = new Set<string>();
  for (const { id } of targets) {
    if (seen.has(id)) throw new ConfigError(`id duplicado em targets: "${id}"`);
    seen.add(id);
  }
  return { settings, targets };
}
