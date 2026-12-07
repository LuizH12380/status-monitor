# Proposal

## Why

Hoje um incidente só aparece na página de status: ninguém é avisado quando um alvo cai, e não há registro discutível (comentários, links, notificações) do que aconteceu. O GitHub já oferece notificações, histórico e permissões para issues; usar issues como "canal de alerta" mantém o projeto sem servidor e sem segredos extras (só o `GITHUB_TOKEN` do próprio workflow).

## What Changes

- Novo núcleo puro `planIncidentIssues()` que compara o `summary.json` com as issues abertas e decide o que fazer: abrir, fechar ou nada. Sem I/O, testável com dados em memória.
- Novo executor `syncIncidentIssues()` que aplica o plano por meio de uma interface `IssueTracker` (dublê em memória nos testes; cliente REST do GitHub com `fetch` injetado em produção).
- Uma issue por alvo, com label `incident` e um marcador oculto `<!-- status-monitor:target=<id> -->` no corpo, para não duplicar mesmo que o título seja editado.
- Quando o alvo volta, a issue recebe um comentário com horário de resolução, duração e número de falhas, e é fechada.
- Novo comando `npm run alerts` (com `--dry-run`) e novo job `alerts` no `monitor.yml` com permissão `issues: write`.

## Capabilities

### New Capabilities
- `incident-alerts`: abertura e fechamento automáticos de issues do GitHub conforme incidentes detectados.

### Modified Capabilities
<!-- nenhuma -->

## Impact

- Novos arquivos `src/core/alerts.ts`, `src/core/github-issues.ts`, `src/cli/alerts.ts` e testes.
- `monitor.yml` ganha um job com `issues: write` (os demais jobs continuam sem essa permissão).
- O repositório passa a ter a label `incident` (criada automaticamente se não existir).
