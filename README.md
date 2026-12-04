# status-monitor

[![CI](https://github.com/LuizH12380/status-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/LuizH12380/status-monitor/actions/workflows/ci.yml)
[![Monitor](https://github.com/LuizH12380/status-monitor/actions/workflows/monitor.yml/badge.svg)](https://github.com/LuizH12380/status-monitor/actions/workflows/monitor.yml)

Página de status **estática e sem servidor**: o GitHub Actions checa alguns endpoints públicos a cada ~30 min, guarda o histórico no próprio repositório e publica no GitHub Pages uma página com status atual, uptime 24h/7d, latência média e incidentes.

**Página publicada:** https://luizh12380.github.io/status-monitor/

## Por que existe

É um projeto de portfólio para exercitar **pensamento sistêmico e observabilidade** em escala pequena:

- **Medir antes de opinar:** latência por checagem, uptime como fração de amostras numa janela, ausência de dado tratada como "sem dados" (e não como 100%).
- **Incidente ≠ falha:** um incidente é uma *sequência* de falhas consecutivas acima de um limiar, o que filtra ruído (ex.: soluço de rede do runner).
- **Limites explícitos:** timeout por requisição, janela de retenção do histórico, limiar de incidente e de lentidão, todos em `config/targets.json` e validados.
- **Núcleo puro e testável:** `fetch` e relógio injetados; os testes não tocam a rede.
- **Infra mínima:** Actions agendado como "cron", JSON versionado como "banco", Pages como "frontend".

## Como funciona

```
config/targets.json ──► npm run check ──► data/history.json (últimos 7 dias)
                         (GET + timeout)       │
                                               ▼
                                       data/summary.json ──► site/ (HTML+CSS+JS) ──► GitHub Pages
```

O workflow [`monitor.yml`](.github/workflows/monitor.yml) roda em `schedule` (*/30) e `workflow_dispatch`, comita `data/` com `[skip ci]` e publica `site/` + `data/` via `actions/upload-pages-artifact` + `actions/deploy-pages`.

## Instalar, rodar e testar

Requer Node 22+.

```bash
npm ci
npm test          # vitest, sem rede
npm run lint      # ESLint + tsc --noEmit
npm run check     # faz as checagens reais e grava data/history.json e data/summary.json
npm run serve     # abre a página em http://localhost:8080 (PORT=... para trocar)
```

Exemplo real de `npm run check`:

```
OK   example-com          200    237 ms
OK   github-status        200    364 ms
OK   cloudflare-dns       200    715 ms
histórico: 3 checagens (retenção 7 d)
```

### Configurando alvos

`config/targets.json`:

```json
{
  "settings": { "timeoutMs": 10000, "retentionDays": 7, "incidentMinFailures": 2, "degradedLatencyMs": 2000 },
  "targets": [{ "id": "example-com", "name": "Example Domain", "url": "https://example.com" }]
}
```

| Campo | Padrão | Faixa | Significado |
|---|---|---|---|
| `timeoutMs` | 10000 | 1000–30000 | Requisição abortada após esse tempo (falha `timeout`). |
| `retentionDays` | 7 | 1–30 | Checagens mais antigas saem de `history.json`. |
| `incidentMinFailures` | 2 | 1–100 | Falhas consecutivas para abrir incidente. |
| `degradedLatencyMs` | 2000 | 1–60000 | Sucesso acima disso aparece como "Lento". |

Sucesso = status final (após redirecionamentos) entre 200 e 399.

## Estrutura de pastas

```
.
├── config/targets.json        # alvos e limites
├── data/                      # history.json e summary.json (gerados pelo bot)
├── site/                      # página estática (index.html, style.css, app.js)
├── src/
│   ├── core/                  # lógica pura: config, check, history, metrics
│   └── cli/                   # I/O: check.ts (rodada de checagens), serve.ts (preview local)
├── test/                      # testes vitest (fetch falso, relógio fixo)
├── docs/adr/                  # decisões de arquitetura
├── openspec/                  # specs (SDD) e changes
└── .github/workflows/         # ci.yml e monitor.yml
```

## Documentação

- Decisões de arquitetura: [`docs/adr/`](docs/adr/README.md)
- Especificação viva (OpenSpec): [`openspec/specs/`](openspec/specs/) e histórico de changes em [`openspec/changes/archive/`](openspec/changes/archive/)

## Roadmap

- [ ] Gráfico de latência (p50/p95) por alvo.
- [ ] Alerta opcional (abrir issue no GitHub quando um incidente começa/termina).
- [ ] Checagem de conteúdo esperado no corpo e de validade do certificado TLS.
- [ ] Compactar checagens antigas em agregados diários para estender a retenção sem inchar o arquivo.

## Limitações conhecidas

- O agendador do GitHub atrasa ou pula execuções; uptime é **amostral**.
- Checagens partem de um único ponto (runners do GitHub).
- Cada execução gera um commit de bot no histórico do git.

## Licença

[MIT](LICENSE) © 2026 Luiz Henrique de Jesus
