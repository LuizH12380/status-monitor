# Design

## Decisions

- **Percentil nearest-rank:** valor na posição `ceil(p · n)` da amostra ordenada. Sempre devolve uma latência que de fato ocorreu e não interpola; com poucas amostras o p95 tende ao máximo, o que é honesto para o volume (≈ 48 checagens/dia).
- **Só sucessos** entram nos percentis, como na média: falhas têm latência de timeout/erro e já aparecem no uptime e nos incidentes.
- **Série:** 7 dias em 28 janelas de 6 h, alinhadas para terminar em `now`; cada ponto é `{ t (início), p50, p95, n }`, com `p50`/`p95` nulos quando `n = 0`. 6 h dá ≈ 12 amostras por ponto, o suficiente para um p95 menos ruidoso que janelas de 1 h (2 amostras).
- **Gráfico:** SVG gerado por `site/chart.js` com `createElementNS`, sem dependência. A geometria (`buildLatencyChart`: escala, caminhos com quebras nos pontos sem dado, rótulos do eixo Y) é pura e testada pelo vitest; o DOM é só montagem. `tsconfig` ganha `allowJs` para o teste importar o módulo.
- **Acessibilidade:** `role="img"` com `aria-label` resumindo p50/p95 de 24 h; `<title>` em cada ponto com horário e valores.

## Risks / Trade-offs

- [Pontos esparsos] → janelas sem dado quebram a linha em vez de ligar pontos distantes (não inventa tendência).
- [Atrasos do agendador] → janelas com menos amostras; `n` fica no `<title>` do ponto.
