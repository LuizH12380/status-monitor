# Proposal

## Why

O uptime só é visível abrindo a página de status. Um badge no README mostra o número real logo na primeira tela do repositório, sem servidor: o shields.io lê um JSON no formato "endpoint" publicado no GitHub Pages.

## What Changes

- Função pura `buildUptimeBadge()` que converte uptime de 7 dias em JSON do shields.io (`schemaVersion`, `label`, `message`, `color`).
- `npm run check` passa a gravar `data/badges/uptime.json` (geral) e `data/badges/<id>.json` (por alvo).
- O workflow publica `data/badges/` no Pages e o README exibe o badge.

## Capabilities

### New Capabilities
- `uptime-badges`: badges de uptime em JSON compatível com o endpoint do shields.io.

### Modified Capabilities
<!-- nenhuma -->

## Impact

- Novo `src/core/badge.ts` e teste; `src/cli/check.ts` grava os badges; `monitor.yml` comita e publica `data/badges/`.
