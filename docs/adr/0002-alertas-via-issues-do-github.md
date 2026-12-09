# ADR 0002: Alertas de incidente via issues do GitHub

- **Status:** Aceito
- **Data:** 2026-12-07

## Contexto

Incidentes já eram detectados (sequência de ≥ `incidentMinFailures` falhas) e exibidos na página, mas ninguém era avisado. O projeto não tem servidor nem segredos além do `GITHUB_TOKEN` que o próprio Actions fornece, e quero manter assim.

## Decisão

- Usar **issues do repositório** como canal de alerta: uma issue aberta por alvo em incidente (label `incident`), comentada e fechada automaticamente quando o alvo volta.
- Identificar a issue por um **marcador HTML oculto** no corpo (`<!-- status-monitor:target=<id> -->`), não pelo título, para tolerar edições humanas e evitar duplicatas.
- Separar **decisão** (`planIncidentIssues`, função pura sobre `summary.json` + issues abertas) de **efeito** (`IssueTracker`, com cliente REST e `fetch` injetado). Testes usam dublês em memória e `fetch` falso.
- Rodar num **job próprio** (`alerts`) com `issues: write`; `check` mantém só `contents: write` e o deploy da página não depende do sucesso dos alertas.

## Alternativas consideradas

- **E-mail/Slack/Discord via webhook** — exige segredo extra e conta externa; issues já notificam quem acompanha o repo.
- **Action pronta de terceiros para criar issues** — menos código, mas tira do projeto justamente a lógica de idempotência que quero testar.
- **Identificar pelo título** — quebra se alguém editar o título; buscar por label + marcador é mais robusto.
- **Guardar o número da issue em `data/`** — mais um estado para manter em sincronia; a própria lista de issues abertas já é a fonte da verdade.

## Consequências

- Notificações, histórico, comentários e links de incidente ficam no próprio GitHub, sem custo.
- A listagem de issues da API é eventualmente consistente (segundos); execuções seguidas sem intervalo podem duplicar. O agendamento de 30 min e o `concurrency` do workflow tornam isso improvável.
- Um alvo que oscila abre e fecha issues repetidamente; mitigado pela histerese da [ADR 0003](0003-histerese-no-fechamento-de-incidentes.md) (v0.3.0).
- Issues de alvos removidos da config ficam abertas para decisão humana.
