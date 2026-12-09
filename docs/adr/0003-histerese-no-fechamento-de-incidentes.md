# ADR 0003: Histerese no fechamento de incidentes

- **Status:** Aceito
- **Data:** 2026-12-09

## Contexto

Até a v0.2.0, um incidente terminava na primeira checagem bem-sucedida. Para um alvo que oscila (falha, falha, sucesso, falha, falha...), isso gerava vários incidentes curtos e, com os alertas da [ADR 0002](0002-alertas-via-issues-do-github.md), uma sequência de issues abertas e fechadas, que é justamente o ruído que um alerta deve evitar.

## Decisão

- Novo limite `settings.incidentMinSuccesses` (1–100, padrão 1): o incidente só termina após N sucessos **consecutivos**. Uma falha durante a recuperação zera a contagem e soma ao mesmo incidente.
- A abertura não muda (continua exigindo `incidentMinFailures` falhas seguidas): histerese assimétrica, rápida para alertar e conservadora para declarar resolvido.
- `resolvedAt` é o **primeiro** sucesso da sequência que encerrou (quando o alvo realmente voltou), não o N-ésimo (quando tivemos certeza). A duração do incidente fica fiel ao que o usuário sentiu.
- O status atual continua vindo só da última checagem; o incidente fica "em recuperação (k/N)" na página e a issue só fecha quando ele termina.
- Padrão 1 preserva o comportamento anterior; este repositório usa 2 (cerca de 1 h estável com o agendamento de 30 min).

## Alternativas consideradas

- **Janela de tempo** ("estável por 1 h") em vez de contagem — depende do agendador do GitHub, que atrasa e pula execuções; contar checagens é determinístico e testável.
- **Taxa de sucesso** (ex.: 80% nas últimas 5) — mais flexível, mas mais difícil de explicar e de testar; N seguidos cobre o caso de oscilação.
- **Histerese só no job de alertas** (página continua fechando no primeiro sucesso) — página e issue discordariam sobre o mesmo incidente.

## Consequências

- Menos issues duplicadas para alvos instáveis; incidentes intercalados viram um só, com `failures` somando todas as falhas.
- A issue fica aberta N-1 checagens a mais após a volta.
- `summary.json` ganha `incidentMinSuccesses` em `settings` e `recoveryChecks` em cada incidente; consumidores antigos ignoram os campos novos.
