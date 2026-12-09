# Proposal

## Why

Um alvo que oscila (falha, sucesso, falha...) faz o incidente "terminar" na primeira checagem bem-sucedida, e o job de alertas abre e fecha issues repetidamente. Exigir N sucessos seguidos antes de encerrar o incidente (histerese) reduz esse ruído sem atrasar a abertura.

## What Changes

- Novo limite `settings.incidentMinSuccesses` (padrão 1, faixa 1–100) em `config/targets.json`; o repositório passa a usar 2.
- `detectIncidents` só encerra um incidente após `incidentMinSuccesses` sucessos consecutivos; falhas durante a recuperação continuam o mesmo incidente. `resolvedAt` é o horário do primeiro sucesso da sequência que encerrou.
- O incidente ganha o campo `recoveryChecks` (sucessos seguidos desde a última falha) para a página mostrar "em recuperação (k/N)".
- `planIncidentIssues` só fecha a issue quando o incidente mais recente não está em andamento; o comentário de fechamento cita os N sucessos.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `http-monitoring`: config ganha `incidentMinSuccesses`; detecção de incidentes com histerese.
- `incident-alerts`: fechamento da issue respeita a histerese.

## Impact

- `src/core/{types,config,metrics,alerts}.ts`, testes correspondentes, `site/app.js` (texto de recuperação e de configuração), `config/targets.json`, README e ADR 0003.
- Com o padrão 1 o comportamento é idêntico ao da v0.2.0 (compatível com configs existentes).
