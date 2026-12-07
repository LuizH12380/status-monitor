/** Badge de uptime no formato "endpoint" do shields.io (https://shields.io/badges/endpoint-badge). */

export interface ShieldsEndpoint {
  schemaVersion: 1;
  label: string;
  message: string;
  color: string;
}

/** Porcentagem com até 2 casas, truncada para baixo: 99,999% nunca vira "100%". */
export function formatUptime(value: number): string {
  // +1e-9 compensa erro de ponto flutuante (0.9995 * 10000 = 9994.999...).
  const hundredths = Math.floor(value * 10_000 + 1e-9);
  return `${hundredths / 100}%`;
}

const COLORS: Array<[min: number, color: string]> = [
  [0.999, "brightgreen"],
  [0.99, "green"],
  [0.95, "yellow"],
  [0.9, "orange"],
];

export function buildUptimeBadge(uptime: number | null, label = "uptime 7d"): ShieldsEndpoint {
  if (uptime === null) return { schemaVersion: 1, label, message: "sem dados", color: "lightgrey" };
  const color = COLORS.find(([min]) => uptime >= min)?.[1] ?? "red";
  return { schemaVersion: 1, label, message: formatUptime(uptime), color };
}
