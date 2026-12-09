// Gráfico de latência p50/p95 em SVG puro, sem biblioteca.
// buildLatencyChart é pura (testada no vitest); renderLatencyChart só monta o DOM.

const SVG_NS = "http://www.w3.org/2000/svg";
const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Menor valor da forma {1, 2, 5}·10^k que seja >= value (mínimo 100 ms). */
export function niceMax(value) {
  let base = 100;
  for (;;) {
    for (const m of [1, 2, 5]) if (m * base >= value) return m * base;
    base *= 10;
  }
}

const num = (v) => String(Math.round(v * 10) / 10);
const fmtMs = (v) => {
  if (v === 0) return "0";
  return v >= 1000 && v % 1000 === 0 ? `${v / 1000} s` : `${v} ms`;
};

/**
 * @param {Array<{ t: string, p50: number | null, p95: number | null, n: number }>} series
 * @param {{ width: number, height: number, pad: { top: number, right: number, bottom: number, left: number } }} size
 */
export function buildLatencyChart(series, size) {
  const { width, height, pad } = size;
  const withData = series.filter((p) => p.p95 !== null && p.p50 !== null);
  if (withData.length === 0) return { empty: true, width, height, yMax: 0, p50: "", p95: "", ticks: [], points: [] };

  const yMax = niceMax(Math.max(...withData.map((p) => p.p95)));
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (i) => pad.left + (series.length > 1 ? (i * innerW) / (series.length - 1) : innerW / 2);
  const y = (v) => pad.top + innerH * (1 - v / yMax);

  // Uma janela sem dado interrompe a linha: o próximo ponto começa um novo "M".
  const path = (key) => {
    let d = "";
    let pen = false;
    series.forEach((p, i) => {
      if (p[key] === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${num(x(i))} ${num(y(p[key]))}`;
      pen = true;
    });
    return d;
  };

  const points = [];
  series.forEach((p, i) => {
    if (p.p50 === null || p.p95 === null) return;
    points.push({
      x: x(i),
      y50: y(p.p50),
      y95: y(p.p95),
      label: `${dateFmt.format(new Date(p.t))} (6 h): p50 ${p.p50} ms · p95 ${p.p95} ms · ${p.n} amostras`,
    });
  });

  const ticks = [0, yMax / 2, yMax].map((v) => ({ y: y(v), label: fmtMs(v) }));
  return { empty: false, width, height, yMax, p50: path("p50"), p95: path("p95"), ticks, points };
}

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Cria o <svg> do gráfico de latência de um alvo. */
export function renderLatencyChart(series, summaryText) {
  const chart = buildLatencyChart(series, { width: 600, height: 140, pad: { top: 8, right: 8, bottom: 8, left: 52 } });
  const svg = el("svg", { viewBox: `0 0 ${chart.width} ${chart.height}`, class: "chart", role: "img" });
  svg.setAttribute("aria-label", summaryText);
  if (chart.empty) {
    const text = el("text", { x: chart.width / 2, y: chart.height / 2, "text-anchor": "middle", class: "chart__empty" });
    text.textContent = "Sem dados de latência na semana";
    svg.append(text);
    return svg;
  }
  for (const tick of chart.ticks) {
    svg.append(el("line", { x1: 52, x2: chart.width - 8, y1: tick.y, y2: tick.y, class: "chart__grid" }));
    const label = el("text", { x: 46, y: tick.y + 4, "text-anchor": "end", class: "chart__tick" });
    label.textContent = tick.label;
    svg.append(label);
  }
  svg.append(el("path", { d: chart.p95, class: "chart__line chart__line--p95" }));
  svg.append(el("path", { d: chart.p50, class: "chart__line chart__line--p50" }));
  for (const p of chart.points) {
    const g = el("g", { class: "chart__point" });
    const title = el("title");
    title.textContent = p.label;
    g.append(
      title,
      el("circle", { cx: p.x, cy: p.y95, r: 2.5, class: "chart__dot--p95" }),
      el("circle", { cx: p.x, cy: p.y50, r: 2.5, class: "chart__dot--p50" }),
    );
    svg.append(g);
  }
  return svg;
}
