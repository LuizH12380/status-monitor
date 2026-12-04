# Proposal

## Why

Não existe hoje uma forma simples, gratuita e sem servidor de acompanhar se alguns endpoints públicos estão no ar, quão rápidos estão e quando caíram. Queremos uma página de status alimentada por checagens periódicas no GitHub Actions, com métricas calculadas de forma explícita e testável (uptime por janela, latência, incidentes).

## What Changes

- Arquivo `config/targets.json` com alvos e limites (timeout, retenção, limiar de incidente, limiar de lentidão), validado antes do uso.
- Comando `npm run check` que faz HTTP GET em cada alvo com timeout, registra status e latência em `data/history.json` e gera `data/summary.json`.
- Núcleo puro para retenção do histórico, uptime 24h/7d, latência média, status atual e detecção de incidentes.
- Página estática em `site/` que mostra, por alvo, status atual, uptime, latência média e incidentes.
- Workflow agendado que roda a checagem, comita o histórico e publica o site no GitHub Pages.

## Capabilities

### New Capabilities
- `http-monitoring`: checagem HTTP periódica de alvos configurados, histórico com retenção, métricas de disponibilidade/latência, detecção de incidentes e página de status.

### Modified Capabilities
<!-- nenhuma -->

## Impact

- Novos diretórios `src/core`, `src/cli`, `config`, `data`, `site`.
- Novos workflows `.github/workflows/ci.yml` e `.github/workflows/monitor.yml`.
- O repositório passa a receber commits automáticos do bot a cada execução do monitor.
