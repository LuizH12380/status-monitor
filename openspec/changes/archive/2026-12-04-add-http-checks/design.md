# Design

## Context

Ver proposal.md (Why). Não há servidor: o "backend" é um job agendado do GitHub Actions e o "banco" é um JSON versionado. Ver também `docs/adr/0001-escolha-de-stack.md`.

## Goals / Non-Goals

**Goals:**
- Fatia vertical funcional: config → checagem → histórico → métricas → página publicada.
- Núcleo 100% testável sem rede e sem relógio real.
- Todos os limites explícitos e configuráveis.

**Non-Goals:**
- Alertas (e-mail, chat), checagens TCP/ICMP/DNS, múltiplas regiões, autenticação nos alvos.
- Garantia de intervalo exato entre checagens (o agendador do GitHub atrasa).

## Decisions

- **Fluxo de dados:** `config/targets.json` → `checkTarget()` (fetch injetado) → `appendAndPrune()` → `data/history.json` → `buildSummary()` → `data/summary.json` → `site/`. O site lê só o resumo derivado; as regras de cálculo ficam num único lugar testado.
- **Timeout:** `AbortController` + `setTimeout` por requisição (padrão 10 s, faixa permitida 1–30 s). Timeout conta como falha com erro `timeout`.
- **Sucesso:** status final (após redirecionamentos) entre 200 e 399. O corpo da resposta é descartado.
- **Latência:** medida do início da requisição até os cabeçalhos; média calculada só sobre checagens bem-sucedidas (falhas têm latência enviesada pelo timeout).
- **Uptime:** `ok / total` das checagens dentro da janela `(now - janela, now]`; `null` quando não há amostras (não inventamos 100%).
- **Incidente:** sequência máxima de falhas consecutivas de um alvo com tamanho ≥ `incidentMinFailures` (padrão 2), para não abrir incidente por uma falha isolada do runner. Fica `ongoing` se a última checagem falhou; senão `resolvedAt` = horário da primeira checagem bem-sucedida após a sequência.
- **Status atual:** `unknown` sem checagens; `down` se a última falhou; `degraded` se a última passou mas a latência excedeu `degradedLatencyMs`; senão `up`.
- **Retenção:** checagens com mais de `retentionDays` (padrão 7) são descartadas a cada execução; alvos removidos da config também saem do histórico.
- **Formato do histórico:** uma checagem por linha, para diffs curtos nos commits do bot.

## Risks / Trade-offs

- [Falha de rede do runner parece queda do alvo] → limiar de falhas consecutivas para incidente.
- [Agendador do GitHub atrasa ou pula execuções] → métricas são amostragem; a página mostra o horário da última checagem.
- [Commits frequentes poluem o histórico do git] → intervalo de 30 min, `[skip ci]` e retenção no arquivo.
- [Corrida entre execuções concorrentes] → `concurrency` no workflow e `git pull --rebase` antes do push.
