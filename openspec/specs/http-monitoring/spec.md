# http-monitoring Specification

## Purpose

Permite acompanhar disponibilidade, latência e quedas de endpoints públicos por meio de checagens HTTP periódicas e de uma página de status estática.

## Requirements

### Requirement: Configuração de alvos validada
O sistema MUST validar `config/targets.json` antes de qualquer checagem, rejeitando alvos sem URL http/https, ids duplicados, timeout fora da faixa de 1000 a 30000 ms e `incidentMinSuccesses` fora da faixa de 1 a 100, e aplicando valores padrão aos limites omitidos.

#### Scenario: Config com id duplicado
- **WHEN** a config tem dois alvos com id "example"
- **THEN** a validação falha com mensagem citando o id duplicado

#### Scenario: Limites omitidos
- **WHEN** a config não informa `settings`
- **THEN** são usados timeout de 10000 ms, retenção de 7 dias, limiar de incidente de 2 falhas, 1 sucesso para encerrar incidente e limiar de lentidão de 2000 ms

#### Scenario: Histerese fora da faixa
- **WHEN** a config informa `incidentMinSuccesses` igual a 0
- **THEN** a validação falha com mensagem citando `incidentMinSuccesses`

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
O sistema SHALL tratar como incidente toda sequência de falhas consecutivas de um alvo com tamanho igual ou maior ao limiar configurado e MUST considerá-lo resolvido somente após `incidentMinSuccesses` checagens bem-sucedidas consecutivas, registrando como horário de resolução o primeiro sucesso dessa sequência; falhas ocorridas antes de completar a sequência pertencem ao mesmo incidente, que permanece em andamento.

#### Scenario: Falha isolada não abre incidente
- **WHEN** o limiar é 2 e o alvo teve uma única falha entre sucessos
- **THEN** nenhum incidente é registrado

#### Scenario: Incidente resolvido
- **WHEN** `incidentMinSuccesses` é 1 e o alvo falhou às 10:00 e 10:30 e teve sucesso às 11:00
- **THEN** é registrado um incidente iniciado às 10:00, com 2 falhas, resolvido às 11:00

#### Scenario: Incidente em andamento
- **WHEN** as duas últimas checagens do alvo falharam
- **THEN** o incidente é marcado como em andamento

#### Scenario: Recuperação ainda não confirmada
- **WHEN** `incidentMinSuccesses` é 2, o alvo falhou às 10:00 e 10:30 e teve sucesso apenas às 11:00
- **THEN** o incidente continua em andamento com 1 checagem de recuperação

#### Scenario: Alvo oscilando
- **WHEN** `incidentMinSuccesses` é 2 e o alvo falhou às 10:00 e 10:30, teve sucesso às 11:00, falhou às 11:30 e teve sucesso às 12:00 e 12:30
- **THEN** é registrado um único incidente iniciado às 10:00, com 3 falhas, resolvido às 12:00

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

### Requirement: Percentis de latência
O sistema SHALL calcular, por alvo, o p50 e o p95 da latência das checagens bem-sucedidas nas últimas 24 horas pelo método nearest-rank e uma série dos últimos 7 dias em janelas de 6 horas com p50, p95 e número de amostras de cada janela, informando ausência de dado nas janelas sem sucessos.

#### Scenario: Percentis de 24 horas
- **WHEN** as checagens bem-sucedidas das últimas 24 horas tiveram latências de 100, 200, 300, 400 e 1000 ms
- **THEN** o p50 de 24 horas é 300 ms e o p95 é 1000 ms

#### Scenario: Janela sem sucessos
- **WHEN** uma janela de 6 horas da série não tem checagens bem-sucedidas
- **THEN** o ponto dessa janela tem p50 e p95 indisponíveis e 0 amostras

### Requirement: Gráfico de latência na página
A página de status SHALL exibir, em cada cartão de alvo, um gráfico SVG gerado sem bibliotecas externas com as linhas de p50 e p95 da série de 7 dias, sem ligar pontos separados por janelas sem dado.

#### Scenario: Visitante vê o gráfico
- **WHEN** o visitante abre a página e o alvo tem checagens bem-sucedidas na semana
- **THEN** o cartão mostra um gráfico com as linhas p50 e p95 e a legenda correspondente

#### Scenario: Lacuna na série
- **WHEN** a série tem uma janela sem dado entre duas janelas com dado
- **THEN** a linha é interrompida nessa janela
