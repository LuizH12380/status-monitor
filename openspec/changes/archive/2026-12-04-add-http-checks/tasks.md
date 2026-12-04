# Tasks

## 1. Configuração

- [x] 1.1 Escrever testes de validação da config (URL http/https, ids únicos, timeout entre 1 e 30 s, padrões) e implementar `parseConfig`
- [x] 1.2 Criar `config/targets.json` com alvos públicos de exemplo

## 2. Checagem HTTP

- [x] 2.1 Escrever testes de `checkTarget` com fetch falso (2xx/3xx ok, 5xx falha, erro de rede, timeout) e implementar

## 3. Histórico e métricas

- [x] 3.1 Testar e implementar retenção (`appendAndPrune`)
- [x] 3.2 Testar e implementar uptime por janela e latência média
- [x] 3.3 Testar e implementar detecção de incidentes (limiar, em andamento, resolvido)
- [x] 3.4 Testar e implementar status atual e `buildSummary`

## 4. CLI e site

- [x] 4.1 Implementar `npm run check` (lê config, checa, grava `data/history.json` e `data/summary.json`) e verificar execução real local
- [x] 4.2 Criar página em `site/` que lê `summary.json` e verificar manualmente no navegador local

## 5. Automação

- [x] 5.1 Workflow `ci.yml` com lint, testes e `openspec validate --all --strict`
- [x] 5.2 Workflow `monitor.yml` agendado que comita o histórico e publica no GitHub Pages; disparar manualmente e verificar a URL
