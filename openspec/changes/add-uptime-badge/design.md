# Design

## Decisions

- **Janela:** 7 dias (igual à retenção padrão), para o número não oscilar a cada checagem.
- **Uptime geral:** fração de checagens bem-sucedidas de todos os alvos nos últimos 7 dias (amostras somadas, não média de médias), calculada a partir do histórico.
- **Formato da mensagem:** porcentagem com até 2 casas, truncada para baixo (99,999% nunca vira "100%"); sem amostras → `sem dados`, cor `lightgrey`.
- **Cores:** ≥ 99,9% `brightgreen`; ≥ 99% `green`; ≥ 95% `yellow`; ≥ 90% `orange`; abaixo `red`.
- **Publicação:** `data/badges/*.json` é comitado junto com o histórico e copiado para o Pages; a URL do badge é `https://img.shields.io/endpoint?url=<pages>/data/badges/uptime.json`.

## Risks / Trade-offs

- [Cache do shields.io] → o badge pode demorar alguns minutos para refletir o valor novo; aceitável para uma janela de 7 dias.
