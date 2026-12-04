# http-monitoring Specification

## Purpose

Permite acompanhar disponibilidade, latência e quedas de endpoints públicos por meio de checagens HTTP periódicas e de uma página de status estática.

## Requirements

### Requirement: Configuração de alvos validada
O sistema MUST validar `config/targets.json` antes de qualquer checagem, rejeitando alvos sem URL http/https, ids duplicados e timeout fora da faixa de 1000 a 30000 ms, e aplicando valores padrão aos limites omitidos.

#### Scenario: Config com id duplicado
- **WHEN** a config tem dois alvos com id "example"
- **THEN** a validação falha com mensagem citando o id duplicado

#### Scenario: Limites omitidos
- **WHEN** a config não informa `settings`
- **THEN** são usados timeout de 10000 ms, retenção de 7 dias, limiar de incidente de 2 falhas e limiar de lentidão de 2000 ms

### Requirement: Checagem HTTP com timeout
O sistema SHALL fazer um HTTP GET em cada alvo, registrando horário, status HTTP e latência, considerando sucesso apenas status final entre 200 e 399, e MUST abortar a requisição ao atingir o timeout configurado, registrando-a como falha.

#### Scenario: Alvo responde 200
- **WHEN** o alvo responde 200 em 120 ms
- **THEN** a checagem é registrada como sucesso com status 200 e latência 120 ms

#### Scenario: Alvo responde 503
- **WHEN** o alvo responde 503
- **THEN** a checagem é registrada como falha com status 503

#### Scenario: Alvo não responde a tempo
- **WHEN** o alvo não responde dentro do timeout
- **THEN** a requisição é abortada e a checagem é registrada como falha com erro "timeout"

### Requirement: Retenção limitada do histórico
O sistema MUST manter em `data/history.json` apenas checagens dentro da janela de retenção configurada e de alvos presentes na config.

#### Scenario: Checagem antiga descartada
- **WHEN** a retenção é de 7 dias e existe uma checagem de 8 dias atrás
- **THEN** essa checagem é removida ao gravar o histórico

### Requirement: Uptime e latência por janela
O sistema SHALL calcular, por alvo, o uptime como a fração de checagens bem-sucedidas nas últimas 24 horas e nos últimos 7 dias, e a latência média das checagens bem-sucedidas nas últimas 24 horas, informando ausência de dado quando não houver amostras.

#### Scenario: Três sucessos e uma falha
- **WHEN** nas últimas 24 horas houve 3 checagens bem-sucedidas e 1 falha
- **THEN** o uptime de 24 horas é 75%

#### Scenario: Sem amostras
- **WHEN** não há checagens do alvo na janela
- **THEN** o uptime e a latência são informados como indisponíveis, não como 100%

### Requirement: Detecção de incidentes
O sistema SHALL tratar como incidente toda sequência de falhas consecutivas de um alvo com tamanho igual ou maior ao limiar configurado, marcando-o como em andamento quando a última checagem falhou ou como resolvido no horário da primeira checagem bem-sucedida seguinte.

#### Scenario: Falha isolada não abre incidente
- **WHEN** o limiar é 2 e o alvo teve uma única falha entre sucessos
- **THEN** nenhum incidente é registrado

#### Scenario: Incidente resolvido
- **WHEN** o alvo falhou às 10:00 e 10:30 e teve sucesso às 11:00
- **THEN** é registrado um incidente iniciado às 10:00, com 2 falhas, resolvido às 11:00

#### Scenario: Incidente em andamento
- **WHEN** as duas últimas checagens do alvo falharam
- **THEN** o incidente é marcado como em andamento

### Requirement: Status atual do alvo
O sistema SHALL classificar cada alvo como `up`, `degraded`, `down` ou `unknown` a partir da última checagem, usando `degraded` quando ela teve sucesso com latência acima do limiar de lentidão.

#### Scenario: Sucesso lento
- **WHEN** a última checagem teve sucesso com latência acima do limiar de lentidão
- **THEN** o status atual é `degraded`

### Requirement: Página de status publicada
O sistema SHALL publicar no GitHub Pages uma página estática que exibe, por alvo, o status atual, o uptime de 24 horas e 7 dias, a latência média, os incidentes e o horário da última checagem.

#### Scenario: Visitante abre a página
- **WHEN** o visitante abre a URL do GitHub Pages após uma execução do monitor
- **THEN** a página carrega com HTTP 200 e mostra um cartão por alvo configurado
