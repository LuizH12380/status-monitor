# ADR 0001: Escolha de stack

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

Quero uma página de status que mostre disponibilidade, latência e histórico de quedas de alguns endpoints públicos, **sem manter servidor, banco ou custo**. O projeto existe para exercitar pensamento sistêmico e observabilidade: medir latência, calcular uptime por janela, tratar incidentes como sequências de falhas e deixar todo limite explícito (timeout, retenção, limiar).

Restrições:

- Execução periódica e hospedagem precisam ser gratuitas e públicas → GitHub Actions (`schedule`) + GitHub Pages.
- Estado persistente tem de caber no próprio repositório → arquivo JSON versionado, com janela de retenção para não inchar o histórico do git.
- Lógica de cálculo precisa ser testável sem rede.

## Decisão

- **Node 22 + TypeScript (estrito)** executado com **tsx** (`tsx src/cli/check.ts`), sem etapa de build nem pasta `dist/`.
- **vitest** para testes; **ESLint + typescript-eslint** e `tsc --noEmit` para lint/tipos.
- **Núcleo puro** (`src/core`): validação de config, checagem HTTP com `fetch` injetado e timeout via `AbortController`, retenção, uptime, latência e detecção de incidentes. O relógio (`now`) também é parâmetro.
- **Persistência**: `data/history.json` (checagens brutas, últimos 7 dias, uma linha por checagem para diffs legíveis) e `data/summary.json` (derivado, consumido pelo site).
- **Site**: HTML + CSS + JS puro em `site/`, sem framework nem bundler.
- **Agendamento**: `monitor.yml` a cada 30 min (`schedule` + `workflow_dispatch`), comitando o histórico com `[skip ci]` e publicando via `actions/upload-pages-artifact` + `actions/deploy-pages`.

## Alternativas consideradas

- **Upptime / serviços SaaS de status** — resolvem o problema, mas escondem exatamente o que quero praticar.
- **Python + pytest** — igualmente adequado; preferi TypeScript para compartilhar o mesmo modelo de dados com o site JS.
- **SQLite ou serviço externo para histórico** — exigiria armazenamento fora do repo ou binário versionado; JSON com retenção é suficiente para poucos alvos.
- **Site com framework (React/Vite)** — build mais pesado sem ganho para uma página de uma tela.
- **Type stripping nativo do Node (`node arquivo.ts`)** — seria o ideal (zero dependência), mas builds de Node de distribuições Linux podem vir sem suporte (`ERR_NO_TYPESCRIPT`); `tsx` funciona em qualquer Node 22.
- **Compilar com `tsc` para `dist/`** — adiciona etapa de build e artefato sem ganho aqui.
- **Cron a cada 5 min** — o GitHub não garante intervalos curtos e o repo receberia commits demais; 30 min equilibra resolução e ruído.

## Consequências

- Zero infraestrutura: tudo roda no GitHub e o histórico é auditável pelo `git log`.
- A resolução temporal é limitada pelo agendador do GitHub (atrasos de minutos são comuns); o uptime é uma **amostragem**, não monitoramento contínuo.
- As checagens partem dos runners do GitHub; quedas de rede do próprio runner podem gerar falsos negativos — mitigado exigindo N falhas consecutivas para abrir incidente.
- O repo recebe um commit de bot a cada execução; a retenção de 7 dias limita o tamanho do arquivo, mas não o histórico do git.
- TypeScript restrito a sintaxe "apagável" (`erasableSyntaxOnly`): nada de `enum` ou *parameter properties*, o que mantém aberta a migração futura para o type stripping nativo.
