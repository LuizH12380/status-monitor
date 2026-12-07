# Tasks

## 1. Núcleo de decisão

- [ ] 1.1 Escrever testes de `planIncidentIssues` (abre em incidente, não abre abaixo do limiar, não duplica, fecha na volta, ignora `unknown`, ignora PRs e issues de outros alvos)
- [ ] 1.2 Implementar `planIncidentIssues` em `src/core/alerts.ts`

## 2. Execução contra o tracker

- [ ] 2.1 Escrever testes de `syncIncidentIssues` com `IssueTracker` em memória (cria label, abre, comenta e fecha)
- [ ] 2.2 Escrever testes do cliente REST com `fetch` falso (URLs, cabeçalhos, erro não-2xx, filtro de PRs, label já existente)
- [ ] 2.3 Implementar `syncIncidentIssues` e `createGitHubIssueTracker`

## 3. CLI e workflow

- [ ] 3.1 Implementar `npm run alerts` com `--dry-run` e verificação local
- [ ] 3.2 Adicionar job `alerts` com `issues: write` em `monitor.yml`
- [ ] 3.3 Teste ponta a ponta no repo real com summary simulado (abrir e fechar), sem deixar issue aberta
- [ ] 3.4 ADR 0002 e README
