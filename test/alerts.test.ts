import { describe, expect, it } from "vitest";
import {
  INCIDENT_LABEL,
  markerFor,
  planIncidentIssues,
  syncIncidentIssues,
  targetOfIssue,
  type IssueTracker,
  type OpenIssue,
} from "../src/core/alerts.ts";
import type { Incident, Status, Summary, TargetSummary } from "../src/core/types.ts";

const settings = { timeoutMs: 10_000, retentionDays: 7, incidentMinFailures: 2, incidentMinSuccesses: 1, degradedLatencyMs: 2_000 };

const ongoing: Incident = {
  start: "2026-12-07T10:00:00.000Z",
  lastFailure: "2026-12-07T10:30:00.000Z",
  resolvedAt: null,
  failures: 2,
  ongoing: true,
  lastError: "HTTP 503",
  recoveryChecks: 0,
};

const resolved: Incident = {
  start: "2026-12-07T10:00:00.000Z",
  lastFailure: "2026-12-07T11:00:00.000Z",
  resolvedAt: "2026-12-07T11:30:00.000Z",
  failures: 3,
  ongoing: false,
  lastError: "timeout",
  recoveryChecks: 2,
};

/** Alvo respondeu de novo, mas ainda não completou incidentMinSuccesses sucessos seguidos. */
const recovering: Incident = { ...ongoing, recoveryChecks: 1 };

function target(id: string, status: Status, incidents: Incident[] = []): TargetSummary {
  const ok = status === "up" || status === "degraded";
  return {
    id,
    name: `Alvo ${id}`,
    url: `https://${id}.example.com`,
    status,
    lastCheck:
      status === "unknown"
        ? null
        : { t: "2026-12-07T11:30:00.000Z", ok, status: ok ? 200 : 503, latencyMs: 100, ...(ok ? {} : { error: "HTTP 503" }) },
    uptime24h: null,
    uptime7d: null,
    avgLatency24hMs: null,
    latencyP50_24hMs: null,
    latencyP95_24hMs: null,
    checks24h: 0,
    incidents,
    recent: [],
    latencySeries: [],
  };
}

const summary = (...targets: TargetSummary[]): Summary => ({ generatedAt: "2026-12-07T11:30:05.000Z", settings, targets });
const issue = (number: number, id: string, title = `[incident] Alvo ${id} fora do ar`): OpenIssue => ({
  number,
  title,
  body: `texto qualquer\n${markerFor(id)}\n`,
});

describe("marcador da issue", () => {
  it("é um comentário HTML com o id do alvo", () => {
    expect(markerFor("example")).toBe("<!-- status-monitor:target=example -->");
  });

  it("extrai o alvo do corpo e ignora issues sem marcador", () => {
    expect(targetOfIssue(issue(1, "example"))).toBe("example");
    expect(targetOfIssue({ number: 2, title: "outra coisa", body: null })).toBeNull();
    expect(targetOfIssue({ number: 3, title: "outra coisa", body: "sem marcador" })).toBeNull();
  });
});

describe("planIncidentIssues", () => {
  it("abre issue quando o alvo tem incidente em andamento e não há issue aberta", () => {
    const actions = planIncidentIssues(summary(target("example", "down", [ongoing])), []);
    expect(actions).toHaveLength(1);
    const [action] = actions;
    expect(action).toMatchObject({ kind: "open", target: "example" });
    if (action?.kind !== "open") throw new Error("esperava open");
    expect(action.title).toBe("[incident] Alvo example fora do ar");
    expect(action.body).toContain(markerFor("example"));
    expect(action.body).toContain("https://example.example.com");
    expect(action.body).toContain("HTTP 503");
    expect(action.body).toContain("2026-12-07T10:00:00.000Z");
  });

  it("inclui o link da página de status quando informado", () => {
    const [action] = planIncidentIssues(summary(target("example", "down", [ongoing])), [], {
      pageUrl: "https://status.example.com/",
    });
    expect(action?.kind === "open" && action.body).toContain("https://status.example.com/");
  });

  it("não abre issue para falha isolada abaixo do limiar (sem incidente em andamento)", () => {
    expect(planIncidentIssues(summary(target("example", "down", [])), [])).toEqual([]);
    expect(planIncidentIssues(summary(target("example", "down", [resolved])), [])).toEqual([]);
  });

  it("não duplica: alvo ainda fora com issue aberta não gera ação", () => {
    expect(planIncidentIssues(summary(target("example", "down", [ongoing])), [issue(7, "example")])).toEqual([]);
  });

  it("reconhece a issue pelo marcador mesmo com título editado", () => {
    const edited = issue(7, "example", "Investigando lentidão (editado)");
    expect(planIncidentIssues(summary(target("example", "down", [ongoing])), [edited])).toEqual([]);
  });

  it("issue de outro alvo não impede a abertura", () => {
    const actions = planIncidentIssues(summary(target("example", "down", [ongoing])), [issue(7, "other")]);
    expect(actions.map((a) => a.kind)).toEqual(["open"]);
  });

  it.each<Status>(["up", "degraded"])("fecha com comentário quando o alvo volta (%s)", (status) => {
    const actions = planIncidentIssues(summary(target("example", status, [resolved])), [issue(7, "example")]);
    expect(actions).toHaveLength(1);
    const [action] = actions;
    expect(action).toMatchObject({ kind: "close", target: "example", issue: 7 });
    if (action?.kind !== "close") throw new Error("esperava close");
    expect(action.comment).toContain("2026-12-07T11:30:00.000Z");
    expect(action.comment).toContain("1 h 30 min");
    expect(action.comment).toContain("3 falhas");
  });

  it("não fecha enquanto o incidente está em recuperação (histerese)", () => {
    expect(planIncidentIssues(summary(target("example", "up", [recovering])), [issue(7, "example")])).toEqual([]);
  });

  it("abre issue se não houver uma, mesmo com o alvo em recuperação (incidente segue em andamento)", () => {
    const actions = planIncidentIssues(summary(target("example", "up", [recovering])), []);
    expect(actions.map((a) => a.kind)).toEqual(["open"]);
  });

  it("cita os sucessos seguidos exigidos no comentário de fechamento", () => {
    const s = { ...summary(target("example", "up", [resolved])), settings: { ...settings, incidentMinSuccesses: 2 } };
    const [action] = planIncidentIssues(s, [issue(7, "example")]);
    expect(action?.kind === "close" && action.comment).toContain("2 checagens bem-sucedidas seguidas");
  });

  it("fecha mesmo sem incidente no histórico (ex.: já saiu da retenção)", () => {
    const [action] = planIncidentIssues(summary(target("example", "up", [])), [issue(7, "example")]);
    expect(action).toMatchObject({ kind: "close", issue: 7 });
    expect(action?.kind === "close" && action.comment).toContain("2026-12-07T11:30:00.000Z");
  });

  it("fecha todas as duplicatas pré-existentes quando o alvo volta", () => {
    const actions = planIncidentIssues(summary(target("example", "up", [resolved])), [issue(7, "example"), issue(9, "example")]);
    expect(actions.map((a) => a.kind === "close" && a.issue)).toEqual([7, 9]);
  });

  it("não mexe na issue quando o status é unknown", () => {
    expect(planIncidentIssues(summary(target("example", "unknown")), [issue(7, "example")])).toEqual([]);
  });

  it("ignora issues de alvos que não estão mais na config", () => {
    expect(planIncidentIssues(summary(target("example", "up")), [issue(7, "removed")])).toEqual([]);
  });

  it("segue a ordem dos alvos da config", () => {
    const actions = planIncidentIssues(
      summary(target("b", "down", [ongoing]), target("a", "up", [resolved]), target("c", "down", [ongoing])),
      [issue(1, "a")],
    );
    expect(actions.map((a) => `${a.kind}:${a.target}`)).toEqual(["open:b", "close:a", "open:c"]);
  });
});

/** Dublê em memória que registra cada chamada. */
function memoryTracker(initial: OpenIssue[] = []) {
  const calls: string[] = [];
  const open = [...initial];
  let next = 100;
  const tracker: IssueTracker = {
    async listOpen(label) {
      calls.push(`list:${label}`);
      return [...open];
    },
    async ensureLabel(label) {
      calls.push(`label:${label}`);
    },
    async create({ title, body, labels }) {
      const number = next++;
      calls.push(`create:${number}:${labels.join(",")}`);
      open.push({ number, title, body });
      return number;
    },
    async comment(number) {
      calls.push(`comment:${number}`);
    },
    async close(number) {
      calls.push(`close:${number}`);
      open.splice(
        open.findIndex((i) => i.number === number),
        1,
      );
    },
  };
  return { tracker, calls, open };
}

describe("syncIncidentIssues", () => {
  it("garante a label, abre a issue e é idempotente na execução seguinte", async () => {
    const { tracker, calls } = memoryTracker();
    const s = summary(target("example", "down", [ongoing]));

    await syncIncidentIssues(s, tracker);
    expect(calls).toEqual([`list:${INCIDENT_LABEL}`, `label:${INCIDENT_LABEL}`, `create:100:${INCIDENT_LABEL}`]);

    calls.length = 0;
    const second = await syncIncidentIssues(s, tracker);
    expect(second).toEqual([]);
    expect(calls).toEqual([`list:${INCIDENT_LABEL}`]);
  });

  it("comenta antes de fechar quando o alvo volta", async () => {
    const { tracker, calls, open } = memoryTracker([issue(7, "example")]);
    await syncIncidentIssues(summary(target("example", "up", [resolved])), tracker);
    expect(calls).toEqual([`list:${INCIDENT_LABEL}`, "comment:7", "close:7"]);
    expect(open).toEqual([]);
  });

  it("em dry-run só lê e devolve o plano", async () => {
    const { tracker, calls } = memoryTracker([issue(7, "a")]);
    const plan = await syncIncidentIssues(summary(target("a", "up", [resolved]), target("b", "down", [ongoing])), tracker, {
      dryRun: true,
    });
    expect(plan.map((a) => `${a.kind}:${a.target}`)).toEqual(["close:a", "open:b"]);
    expect(calls).toEqual([`list:${INCIDENT_LABEL}`]);
  });

  it("não cria a label quando não há nada a abrir", async () => {
    const { tracker, calls } = memoryTracker();
    await syncIncidentIssues(summary(target("example", "up")), tracker);
    expect(calls).toEqual([`list:${INCIDENT_LABEL}`]);
  });
});
