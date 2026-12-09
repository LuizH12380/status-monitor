// Lê data/summary.json (gerado por `npm run check`) e renderiza um cartão por alvo.
// Sem framework: DOM API + textContent (nunca innerHTML com dados).
import { renderLatencyChart } from "./chart.js";

const LABELS = { up: "Operacional", degraded: "Lento", down: "Fora do ar", unknown: "Sem dados" };
const REFRESH_MS = 5 * 60 * 1000;

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const pctFmt = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : "—");
const fmtPct = (v) => (v === null || v === undefined ? "—" : pctFmt.format(v));
const fmtMs = (v) => (v === null || v === undefined ? "—" : `${v} ms`);

function fmtDuration(fromIso, toIso) {
  const min = Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

function overallStatus(targets) {
  const statuses = targets.map((t) => t.status);
  if (statuses.length === 0 || statuses.every((s) => s === "unknown")) return "unknown";
  if (statuses.includes("down")) return "down";
  if (statuses.includes("degraded")) return "degraded";
  return "up";
}

const OVERALL_TEXT = {
  up: "Todos os sistemas operacionais",
  degraded: "Algum sistema está lento",
  down: "Há sistemas fora do ar",
  unknown: "Ainda sem dados",
};

function incidentState(incident, minSuccesses) {
  if (!incident.ongoing) return `resolvido em ${fmtDate(incident.resolvedAt)}`;
  // recoveryChecks > 0: voltou a responder, mas a histerese ainda não confirmou a recuperação.
  if (incident.recoveryChecks > 0) return `em recuperação (${incident.recoveryChecks}/${minSuccesses} sucessos)`;
  return "em andamento";
}

function renderIncident(incident, summary) {
  const li = document.createElement("li");
  const end = incident.resolvedAt ?? summary.generatedAt;
  const parts = [
    `${fmtDate(incident.start)}`,
    incidentState(incident, summary.settings.incidentMinSuccesses ?? 1),
    `duração ≥ ${fmtDuration(incident.start, end)}`,
    `${incident.failures} falhas`,
  ];
  if (incident.lastError) parts.push(incident.lastError);
  li.textContent = parts.join(" · ");
  if (incident.ongoing) li.className = "ongoing";
  return li;
}

function renderTarget(target, summary, tpl) {
  const node = tpl.content.cloneNode(true);
  const badge = node.querySelector(".badge");
  badge.textContent = LABELS[target.status] ?? target.status;
  badge.classList.add(`badge--${target.status}`);
  node.querySelector(".card__name").textContent = target.name;
  const link = node.querySelector(".card__url");
  link.textContent = target.url;
  link.href = target.url;

  const set = (field, text) => (node.querySelector(`[data-field="${field}"]`).textContent = text);
  set("uptime24h", `${fmtPct(target.uptime24h)} (${target.checks24h} checagens)`);
  set("uptime7d", fmtPct(target.uptime7d));
  set("latency", fmtMs(target.avgLatency24hMs));
  set("percentiles", `${fmtMs(target.latencyP50_24hMs)} / ${fmtMs(target.latencyP95_24hMs)}`);
  const last = target.lastCheck;
  set("last", last ? `${fmtDate(last.t)} · ${last.status ?? last.error} · ${fmtMs(last.latencyMs)}` : "—");

  const bars = node.querySelector(".bars");
  const fails = target.recent.filter((ok) => !ok).length;
  bars.setAttribute("aria-label", `Últimas ${target.recent.length} checagens: ${fails} falhas`);
  for (const ok of target.recent) {
    const bar = document.createElement("span");
    if (!ok) bar.className = "fail";
    bar.title = ok ? "ok" : "falha";
    bars.append(bar);
  }

  // summary.json anterior à v0.3.0 não tem a série; o gráfico só aparece quando ela existe.
  const figure = node.querySelector(".latency");
  if (Array.isArray(target.latencySeries)) {
    const text = `Latência dos últimos 7 dias em janelas de 6 h. 24 h: p50 ${fmtMs(target.latencyP50_24hMs)}, p95 ${fmtMs(target.latencyP95_24hMs)}.`;
    figure.prepend(renderLatencyChart(target.latencySeries, text));
  } else {
    figure.remove();
  }

  const details = node.querySelector(".incidents");
  const n = target.incidents.length;
  details.querySelector("summary").textContent =
    n === 0 ? "Nenhum incidente na janela de retenção" : `${n} incidente(s) nos últimos ${summary.settings.retentionDays} dias`;
  if (target.incidents.some((i) => i.ongoing)) details.open = true;
  const list = details.querySelector("ul");
  for (const incident of target.incidents) list.append(renderIncident(incident, summary));
  return node;
}

async function load() {
  const overall = document.getElementById("overall");
  try {
    const res = await fetch("data/summary.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const summary = await res.json();

    const status = overallStatus(summary.targets);
    overall.textContent = OVERALL_TEXT[status];
    overall.className = `overall overall--${status}`;
    const time = document.getElementById("generated-at");
    time.textContent = fmtDate(summary.generatedAt);
    time.dateTime = summary.generatedAt;
    const s = summary.settings;
    document.getElementById("settings").textContent =
      `timeout ${s.timeoutMs / 1000} s · incidente após ${s.incidentMinFailures} falhas seguidas` +
      ` · encerra após ${s.incidentMinSuccesses ?? 1} sucesso(s) seguido(s) · lento acima de ${s.degradedLatencyMs} ms`;

    const tpl = document.getElementById("target-card");
    const main = document.getElementById("targets");
    main.replaceChildren(...summary.targets.map((t) => renderTarget(t, summary, tpl)));
  } catch (err) {
    overall.textContent = `Não foi possível carregar os dados (${err.message})`;
    overall.className = "overall overall--unknown";
  }
}

load();
setInterval(load, REFRESH_MS);
