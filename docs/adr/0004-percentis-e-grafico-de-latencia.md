# ADR 0004: Percentis de latência e gráfico SVG sem biblioteca

- **Status:** Aceito
- **Data:** 2026-12-09

## Contexto

A página mostrava só a latência média de 24 h. A média esconde caudas (um alvo com p50 de 100 ms e picos de 3 s parece "bom") e um número único não mostra tendência. A página é estática, sem build, e carrega só HTML, CSS e um módulo JS; uma biblioteca de gráficos (Chart.js, D3, uPlot) seria maior que todo o resto do site.

## Decisão

- Calcular no núcleo (`src/core/metrics.ts`, puro e testado) **p50 e p95** pelo método **nearest-rank** (valor na posição `ceil(p·n)` da amostra ordenada), só com checagens bem-sucedidas, como a média.
- Publicar em `summary.json` os percentis de 24 h e uma **série de 7 dias em 28 janelas de 6 h** (`{ t, p50, p95, n }`), com nulos nas janelas sem dado.
- Desenhar o gráfico com **SVG gerado por JS próprio** (`site/chart.js`, ~100 linhas). A geometria (`buildLatencyChart`) é uma função pura testada no vitest; a montagem do DOM é trivial.
- Janelas sem dado **interrompem a linha** em vez de ligar pontos distantes.

## Alternativas consideradas

- **Biblioteca de gráficos** — dependência e peso desproporcionais para duas linhas; exigiria bundler ou CDN de terceiros.
- **Percentil com interpolação linear** — produz valores que nunca foram observados e, com ~12 amostras por janela, dá falsa precisão; nearest-rank é simples e honesto.
- **Calcular a série no navegador a partir de `history.json`** — duplicaria a lógica fora do núcleo testado e baixaria o histórico inteiro.
- **Janelas de 1 h** — com checagens a cada 30 min (e o agendador pulando execuções) seriam 0–2 amostras; 6 h dá cerca de 12.

## Consequências

- `summary.json` cresce ~28 pontos por alvo (alguns KB).
- Com poucas amostras o p95 tende ao máximo da janela; o número de amostras aparece no `<title>` de cada ponto.
- `tsconfig.json` passa a usar `allowJs` para os testes importarem `site/chart.js`.
