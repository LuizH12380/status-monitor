# Proposal

## Why

A página mostra só a latência média de 24 h, que esconde caudas: um alvo com p50 de 100 ms e picos de 3 s tem média "boa". Percentis (p50/p95) e a evolução ao longo da semana mostram degradações graduais que a média e o status atual não mostram.

## What Changes

- Função pura `percentile()` (nearest-rank) e `latencySeries()` que agrupa as checagens bem-sucedidas dos últimos 7 dias em 28 janelas de 6 h com p50, p95 e número de amostras.
- `summary.json` ganha, por alvo, `latencyP50_24hMs`, `latencyP95_24hMs` e `latencySeries`.
- A página exibe p50/p95 de 24 h e um gráfico SVG por alvo (duas linhas, p50 e p95), desenhado com JS próprio em `site/chart.js` (sem biblioteca), cuja geometria é uma função pura testada.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `http-monitoring`: percentis de latência por janela e gráfico de latência na página.

## Impact

- `src/core/{types,metrics}.ts`, `site/{chart.js,app.js,index.html,style.css}`, testes, `tsconfig.json` (`allowJs` para testar `site/chart.js`), README e ADR 0004.
- `summary.json` cresce ~28 pontos por alvo (alguns KB); `history.json` não muda.
