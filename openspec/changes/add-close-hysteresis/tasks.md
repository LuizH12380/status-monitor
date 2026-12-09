# Tasks

## 1. Config

- [ ] 1.1 Testar `incidentMinSuccesses` (padrão 1, faixa 1–100) em `parseConfig`
- [ ] 1.2 Implementar o novo limite em `types.ts` e `config.ts`

## 2. Detecção com histerese

- [ ] 2.1 Testar `detectIncidents` com N sucessos (oscilação, recuperação parcial, `recoveryChecks`)
- [ ] 2.2 Implementar a máquina de estados em `metrics.ts` e repassar o limite em `buildSummary`

## 3. Alertas

- [ ] 3.1 Testar que a issue não fecha com incidente ainda em recuperação
- [ ] 3.2 Ajustar `planIncidentIssues` e o comentário de fechamento

## 4. Página e docs

- [ ] 4.1 Mostrar "em recuperação (k/N)" e o limite na página
- [ ] 4.2 Usar `incidentMinSuccesses: 2` em `config/targets.json`; README e ADR 0003
