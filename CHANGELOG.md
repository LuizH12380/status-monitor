# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.3.0] - 2026-12-09

### Added

- Histerese no fechamento de incidentes: novo limite `settings.incidentMinSuccesses` (1–100, padrão 1); o incidente só termina após N sucessos seguidos e falhas no meio da recuperação somam ao mesmo incidente. Este repositório usa 2.
- Campo `recoveryChecks` nos incidentes e indicação "em recuperação (k/N sucessos)" na página.
- Percentis de latência (p50/p95, nearest-rank) das últimas 24 h e série de 7 dias em janelas de 6 h em `summary.json` (`latencyP50_24hMs`, `latencyP95_24hMs`, `latencySeries`).
- Gráfico SVG de latência p50/p95 por alvo na página, em `site/chart.js`, sem biblioteca; geometria testada no vitest.
- ADR 0003 (histerese) e ADR 0004 (percentis e gráfico).

### Changed

- O job `alerts` só fecha a issue quando o incidente terminou (respeitando a histerese); o comentário de fechamento cita os N sucessos exigidos.
- `tsconfig.json` com `allowJs` para os testes importarem `site/chart.js`.
- Dependabot ignora major/minor do `typescript` (peer do typescript-eslint 8.x exige `<6.1`) e major do `@types/node` (acompanha o Node 22).

### Fixed

- `monitor.yml`: quando o push de `data/` falha porque outro run comitou antes, o job volta para o `main` atual e refaz a checagem em vez de tentar um rebase que conflitava em `data/*.json` (e pulava o deploy da página).

## [0.2.0] - 2026-12-07

### Added

- Alertas via issues do GitHub: o job `alerts` do `monitor.yml` abre uma issue com label `incident` quando um alvo entra em incidente e a comenta e fecha quando ele volta, sem duplicar (marcador oculto no corpo).
- Comando `npm run alerts` com `--dry-run`; lógica de decisão pura (`planIncidentIssues`) e cliente REST com `fetch` injetado, ambos testados com dublês.
- Badge de uptime de 7 dias (geral e por alvo) em `data/badges/*.json`, no formato endpoint do shields.io, publicado no GitHub Pages.
- ADR 0002 (alertas via issues do GitHub) e specs `incident-alerts` e `uptime-badges` no OpenSpec.
- README com badges, destaques e diagrama mermaid; `CHANGELOG.md`, `SECURITY.md`, Dependabot e templates de issue/PR.

### Changed

- `monitor.yml` passa a ter três jobs (`check`, `alerts`, `deploy`); só `alerts` tem `issues: write`.

## [0.1.0] - 2026-12-04

### Added

- Checagem HTTP periódica de alvos em `config/targets.json`, com timeout explícito e validação da config.
- Histórico em `data/history.json` com retenção de 7 dias e resumo em `data/summary.json` (uptime 24h/7d, latência média, status atual e incidentes por falhas consecutivas).
- Página de status estática em `site/`, publicada no GitHub Pages.
- Workflows de CI (lint, testes, `openspec validate`) e de monitoramento agendado a cada 30 min.
- ADR 0001 (escolha de stack) e spec `http-monitoring`.

[Unreleased]: https://github.com/LuizH12380/status-monitor/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/LuizH12380/status-monitor/releases/tag/v0.3.0
[0.2.0]: https://github.com/LuizH12380/status-monitor/releases/tag/v0.2.0
[0.1.0]: https://github.com/LuizH12380/status-monitor/commits/eb5fb13
