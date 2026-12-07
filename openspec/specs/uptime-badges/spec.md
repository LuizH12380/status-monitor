# uptime-badges Specification

## Purpose

Expõe o uptime de 7 dias, geral e por alvo, como JSON no formato endpoint do shields.io, para exibir badges reais em qualquer Markdown.

## Requirements

### Requirement: Badge de uptime no formato endpoint do shields.io
O sistema MUST gerar, a cada rodada de checagens, um JSON com `schemaVersion` 1, `label`, `message` e `color` para o uptime geral de 7 dias e um para cada alvo, e SHALL NOT arredondar para cima a porcentagem exibida.

#### Scenario: Uptime alto
- **WHEN** o uptime de 7 dias é 0.99999
- **THEN** a mensagem é "99.99%" e a cor é "brightgreen"

#### Scenario: Uptime baixo
- **WHEN** o uptime de 7 dias é 0.85
- **THEN** a mensagem é "85%" e a cor é "red"

#### Scenario: Sem amostras
- **WHEN** não há checagens na janela de 7 dias
- **THEN** a mensagem é "sem dados" e a cor é "lightgrey"
