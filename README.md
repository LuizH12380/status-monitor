# status-monitor

[![CI](https://github.com/LuizH12380/status-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/LuizH12380/status-monitor/actions/workflows/ci.yml)
[![Monitor](https://github.com/LuizH12380/status-monitor/actions/workflows/monitor.yml/badge.svg)](https://github.com/LuizH12380/status-monitor/actions/workflows/monitor.yml)
[![Uptime 7d](https://img.shields.io/endpoint?url=https%3A%2F%2Fluizh12380.github.io%2Fstatus-monitor%2Fdata%2Fbadges%2Fuptime.json)](https://luizh12380.github.io/status-monitor/)
[![Release](https://img.shields.io/github/v/release/LuizH12380/status-monitor)](https://github.com/LuizH12380/status-monitor/releases)
[![Licença: MIT](https://img.shields.io/github/license/LuizH12380/status-monitor)](LICENSE)
[![Node >=22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](package.json)
[![TypeScript 6.0](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](tsconfig.json)

Página de status **estática e sem servidor**: o GitHub Actions checa alguns endpoints públicos a cada ~30 min, guarda o histórico no próprio repositório, publica no GitHub Pages uma página com status atual, uptime 24h/7d, latência média, **gráfico de latência p50/p95** e incidentes, e **abre uma issue quando um alvo cai** (fechando-a sozinho quando ele volta de forma estável).

**Página de status ao vivo:** https://luizh12380.github.io/status-monitor/

## Destaques

- **Zero infraestrutura:** Actions agendado como "cron", JSON versionado como "banco", Pages como "frontend", issues como canal de alerta.
- **Alertas idempotentes com histerese:** uma issue `incident` por alvo, sem duplicar entre execuções, comentada e fechada só após N sucessos seguidos (alvo oscilando não vira enxurrada de issues); o job de alertas é o único com `issues: write`.
- **Latência p50/p95:** percentis de 24 h e gráfico SVG de 7 dias por alvo, desenhado com ~100 linhas de JS próprio (sem biblioteca de gráficos).
- **Badge de uptime real** gerado a cada rodada (JSON no formato endpoint do shields.io), o mesmo exibido acima.
- **Núcleo puro e testado:** `fetch`, relógio e API de issues injetados; testes nunca tocam a rede.
- **SDD + TDD:** cada funcionalidade nasceu como change no [OpenSpec](openspec/), com teste vermelho antes do código ([ADRs](docs/adr/README.md)).

## Por que existe

É um projeto de portfólio para exercitar **pensamento sistêmico e observabilidade** em escala pequena:

- **Medir antes de opinar:** latência por checagem, uptime como fração de amostras numa janela, ausência de dado tratada como "sem dados" (e não como 100%).
- **Incidente ≠ falha:** um incidente é uma *sequência* de falhas consecutivas acima de um limiar, o que filtra ruído (ex.: soluço de rede do runner), e só termina após N sucessos seguidos (histerese).
- **Média esconde cauda:** além da média, p50 e p95 (nearest-rank) por janela.
- **Limites explícitos:** timeout por requisição, janela de retenção do histórico, limiar de incidente e de lentidão, todos em `config/targets.json` e validados.
- **Núcleo puro e testável:** `fetch` e relógio injetados; os testes não tocam a rede.
- **Infra mínima:** Actions agendado como "cron", JSON versionado como "banco", Pages como "frontend".

## Como funciona

```mermaid
flowchart LR
    cfg[config/targets.json] --> check["npm run check<br/>(GET + timeout)"]
    check --> hist[(data/history.json<br/>últimos 7 dias)]
    hist --> sum[data/summary.json]
    hist --> badges[data/badges/*.json]
    sum --> site[site/ HTML+CSS+JS]
    site --> pages[GitHub Pages]
    badges --> pages
    pages --> shields[shields.io badge]
    sum --> alerts["npm run alerts<br/>(job com issues: write)"]
    alerts -->|incidente em andamento| open[abre issue incident]
    alerts -->|alvo voltou| close[comenta e fecha issue]
```

O workflow [`monitor.yml`](.github/workflows/monitor.yml) roda em `schedule` (*/30) e `workflow_dispatch` com três jobs:

1. **check** (`contents: write`): checa os alvos, comita `data/` com `[skip ci]` e empacota `site/` + `data/` para o Pages.
2. **alerts** (`issues: write`): recebe o `summary.json` por artefato e sincroniza as issues de incidente.
3. **deploy** (`pages: write`): publica via `actions/deploy-pages`. Não depende de `alerts`, então falha na API de issues não derruba a página.

### Alertas por issue

- Abre quando o incidente mais recente do alvo está **em andamento** (≥ `incidentMinFailures` falhas seguidas). Uma falha isolada não abre nada.
- A issue é reconhecida por um marcador oculto no corpo (`<!-- status-monitor:target=<id> -->`), então editar o título não gera duplicata.
- **Histerese:** o incidente só termina após `incidentMinSuccesses` sucessos seguidos (2 neste repositório). Enquanto isso a página mostra "em recuperação (1/2 sucessos)" e a issue continua aberta; uma falha no meio zera a contagem e soma ao mesmo incidente. Detalhes: [ADR 0003](docs/adr/0003-histerese-no-fechamento-de-incidentes.md).
- Quando o incidente termina, a issue recebe um comentário (horário de resolução = primeiro sucesso da sequência, duração, número de falhas) e é fechada como concluída.
- Detalhes e alternativas: [ADR 0002](docs/adr/0002-alertas-via-issues-do-github.md).

## Instalar, rodar e testar

Requer Node 22+.

```bash
npm ci
npm test                    # vitest, sem rede
npm run lint                # ESLint + tsc --noEmit
npm run check               # checagens reais; grava data/history.json, data/summary.json e data/badges/
npm run alerts -- --dry-run # mostra quais issues seriam abertas/fechadas, sem escrever nada
npm run serve               # abre a página em http://localhost:8080 (PORT=... para trocar)
```

Exemplo real de `npm run check` (rede local lenta nesta execução):

```
OK   example-com          200   3017 ms 
OK   github-status        200   3378 ms 
OK   cloudflare-dns       200   5527 ms 
histórico: 3 checagens (retenção 7 d)
badge: uptime 7d 100%
```

Exemplo real de `npm run alerts -- --dry-run` com um `summary.json` simulado em que `example-com` está em incidente (`STATUS_SUMMARY=/tmp/down.json`):

```
dry-run sem GITHUB_TOKEN/GITHUB_REPOSITORY: assumindo nenhuma issue aberta
[dry-run] ABRIR   example-com          [incident] Example Domain fora do ar
```

Fora do dry-run o comando exige `GITHUB_TOKEN` e `GITHUB_REPOSITORY` (`owner/name`); no Actions ambos vêm do próprio runner. `STATUS_PAGE_URL` (opcional) é citado no corpo da issue.

### Badge de uptime

Cada rodada grava `data/badges/uptime.json` (todos os alvos, 7 dias) e `data/badges/<id>.json` (por alvo), publicados no Pages. Para usar em qualquer Markdown:

```markdown
![Uptime 7d](https://img.shields.io/endpoint?url=https%3A%2F%2Fluizh12380.github.io%2Fstatus-monitor%2Fdata%2Fbadges%2Fuptime.json)
```

A porcentagem é truncada (99,999% aparece como 99.99%, nunca 100%). Cores: ≥ 99,9% verde-claro, ≥ 99% verde, ≥ 95% amarelo, ≥ 90% laranja, abaixo vermelho.

### Gráfico de latência p50/p95

Cada cartão da página mostra p50/p95 das últimas 24 h e um gráfico SVG dos últimos 7 dias em janelas de 6 h (passe o mouse num ponto para ver horário, valores e número de amostras). Janelas sem dado interrompem a linha. Os dados vêm de `summary.json`:

```json
"latencyP50_24hMs": 89,
"latencyP95_24hMs": 274,
"latencySeries": [
  { "t": "2026-12-09T05:11:00.000Z", "p50": 92, "p95": 140, "n": 3 },
  { "t": "2026-12-09T11:11:00.000Z", "p50": 89, "p95": 274, "n": 4 }
]
```

Percentil nearest-rank, só com checagens bem-sucedidas; com poucas amostras o p95 tende ao máximo da janela. Detalhes: [ADR 0004](docs/adr/0004-percentis-e-grafico-de-latencia.md).

### Configurando alvos

`config/targets.json`:

```json
{
  "settings": { "timeoutMs": 10000, "retentionDays": 7, "incidentMinFailures": 2, "incidentMinSuccesses": 2, "degradedLatencyMs": 2000 },
  "targets": [{ "id": "example-com", "name": "Example Domain", "url": "https://example.com" }]
}
```

| Campo | Padrão | Faixa | Significado |
|---|---|---|---|
| `timeoutMs` | 10000 | 1000–30000 | Requisição abortada após esse tempo (falha `timeout`). |
| `retentionDays` | 7 | 1–30 | Checagens mais antigas saem de `history.json`. |
| `incidentMinFailures` | 2 | 1–100 | Falhas consecutivas para abrir incidente. |
| `incidentMinSuccesses` | 1 | 1–100 | Sucessos consecutivos para encerrar incidente (histerese; 1 = encerra no primeiro sucesso). |
| `degradedLatencyMs` | 2000 | 1–60000 | Sucesso acima disso aparece como "Lento". |

Sucesso = status final (após redirecionamentos) entre 200 e 399.

## Estrutura de pastas

```
.
├── config/targets.json        # alvos e limites
├── data/                      # history.json, summary.json e badges/ (gerados pelo bot)
├── site/                      # página estática (index.html, style.css, app.js, chart.js)
├── src/
│   ├── core/                  # lógica pura: config, check, history, metrics, badge, alerts, github-issues
│   └── cli/                   # I/O: check.ts (checagens), alerts.ts (issues), serve.ts (preview local)
├── test/                      # testes vitest (fetch falso, relógio fixo, IssueTracker em memória)
├── docs/adr/                  # decisões de arquitetura
├── openspec/                  # specs (SDD) e changes
└── .github/workflows/         # ci.yml e monitor.yml
```

## Documentação

- Decisões de arquitetura: [`docs/adr/`](docs/adr/README.md)
- Especificação viva (OpenSpec): [`openspec/specs/`](openspec/specs/) e histórico de changes em [`openspec/changes/archive/`](openspec/changes/archive/)

## Roadmap

- [x] Alerta via issue do GitHub quando um incidente começa/termina (v0.2.0).
- [x] Badge de uptime para o README (v0.2.0).
- [x] Histerese no fechamento (exigir N sucessos seguidos) para alvos que oscilam (v0.3.0).
- [x] Gráfico de latência (p50/p95) por alvo (v0.3.0).
- [ ] Checagem de conteúdo esperado no corpo e de validade do certificado TLS.
- [ ] Compactar checagens antigas em agregados diários para estender a retenção sem inchar o arquivo.

## Limitações conhecidas

- O agendador do GitHub atrasa ou pula execuções; uptime é **amostral**.
- Checagens partem de um único ponto (runners do GitHub).
- Cada execução gera um commit de bot no histórico do git.
- A listagem de issues da API do GitHub é eventualmente consistente (segundos); execuções seguidas sem intervalo poderiam duplicar uma issue. O agendamento de 30 min e o `concurrency` do workflow evitam isso na prática.
- A sincronização lê uma página de issues abertas (até 100).

## Changelog e segurança

- Histórico de versões: [CHANGELOG.md](CHANGELOG.md)
- Como reportar vulnerabilidades: [SECURITY.md](SECURITY.md)

## Licença

[MIT](LICENSE) © 2026 Luiz Henrique de Jesus
