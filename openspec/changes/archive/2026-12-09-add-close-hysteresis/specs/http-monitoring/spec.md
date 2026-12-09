## MODIFIED Requirements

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
