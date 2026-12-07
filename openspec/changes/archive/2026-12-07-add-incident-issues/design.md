# Design

## Context

O monitor já calcula incidentes (`detectIncidents`, sequência de ≥ `incidentMinFailures` falhas) e grava em `data/summary.json`. Falta transformar a *mudança* de estado em aviso. Ver `docs/adr/0002-alertas-via-issues-do-github.md`.

## Goals / Non-Goals

**Goals:**
- Uma issue aberta por alvo em incidente, nunca duplicada entre execuções.
- Fechamento automático com comentário quando o alvo volta.
- Lógica de decisão pura e testada; chamada de API isolada atrás de uma interface.
- Menor privilégio: `issues: write` só no job que precisa.

**Non-Goals:**
- Outros canais (e-mail, Slack, webhook).
- Abrir issue para falha isolada abaixo do limiar.
- Gerenciar issues de alvos removidos da config (ficam como estão, para decisão humana).

## Decisions

- **Gatilho de abertura:** o incidente mais recente do alvo está `ongoing` (ou seja, respeita `incidentMinFailures`). Status `down` com uma falha só não abre issue.
- **Gatilho de fechamento:** existe issue aberta para o alvo e o status atual é `up` ou `degraded` (última checagem bem-sucedida). `unknown` não fecha nada.
- **Identidade da issue:** marcador HTML oculto no corpo `<!-- status-monitor:target=<id> -->`, buscado entre as issues abertas com label `incident`. O título (`[incident] <nome> fora do ar`) é só para humanos. Pull requests retornados pela API de issues são ignorados.
- **Duplicatas pré-existentes:** se houver mais de uma issue aberta para o mesmo alvo, todas são fechadas quando ele volta; nenhuma nova é aberta enquanto houver ao menos uma.
- **Ordem determinística:** ações seguem a ordem dos alvos na config.
- **Interface `IssueTracker`:** `listOpen(label)`, `ensureLabel(label)`, `create(...)`, `comment(n, body)`, `close(n)`. Implementações: `createGitHubIssueTracker({ fetch, token, repo })` (REST v3) e um dublê em memória nos testes.
- **Falhas de API:** respostas não-2xx viram erro com status e caminho; o job `alerts` falha visivelmente, mas roda separado de `check`/`deploy`, então a página continua sendo publicada.
- **Listagem:** `GET /issues?state=open&per_page=100` com filtro de label feito localmente. No teste ponta a ponta o parâmetro `labels=` da API omitiu uma issue recém-criada por ~1-2 s (e gerou uma duplicata); a listagem geral também é eventualmente consistente por segundos, o que o intervalo de 30 min e o `concurrency` do workflow cobrem. Limite: uma página (100 issues abertas no repo).

## Risks / Trade-offs

- [Alvo oscilando gera issue abre/fecha a cada 30 min] → limiar de falhas consecutivas já filtra a maior parte; histerese de fechamento fica no roadmap.
- [Job de alertas roda sobre o summary da mesma execução, mas outro job pode ter comitado depois] → `concurrency: monitor` serializa execuções; o summary é passado por artefato entre jobs.
- [Token com escrita em issues] → só no job `alerts`, sem `contents: write`.
