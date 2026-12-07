# Política de segurança

## Versões suportadas

Apenas a versão mais recente na branch `main` recebe correções.

## Como reportar uma vulnerabilidade

Não abra issue pública. Use o [reporte privado de vulnerabilidades do GitHub](https://github.com/LuizH12380/status-monitor/security/advisories/new) e descreva o problema, como reproduzir e o impacto esperado.

## Escopo

- Workflows do GitHub Actions e permissões do `GITHUB_TOKEN` (`contents`, `issues`, `pages`).
- Código em `src/` e a página em `site/` (que renderiza dados só com `textContent`).

O projeto não guarda segredos próprios: usa apenas o `GITHUB_TOKEN` efêmero fornecido pelo Actions.
