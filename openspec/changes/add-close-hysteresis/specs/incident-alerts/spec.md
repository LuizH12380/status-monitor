## MODIFIED Requirements

### Requirement: Fechamento com comentário na recuperação
O sistema MUST, quando um alvo com issue aberta tiver a última checagem bem-sucedida e nenhum incidente em andamento (isto é, após `incidentMinSuccesses` sucessos consecutivos), comentar na issue o horário de resolução, a duração e o número de falhas do incidente e, em seguida, fechá-la.

#### Scenario: Alvo volta
- **WHEN** existe issue aberta para "example", o status atual de "example" é `up` e o incidente mais recente está resolvido
- **THEN** a issue recebe um comentário com o horário de resolução e é fechada

#### Scenario: Alvo em recuperação
- **WHEN** existe issue aberta para "example", o status atual é `up` mas o incidente mais recente ainda está em andamento por não ter atingido `incidentMinSuccesses` sucessos seguidos
- **THEN** a issue permanece aberta e sem comentários novos

#### Scenario: Alvo sem dados
- **WHEN** existe issue aberta para "example" e o status atual de "example" é `unknown`
- **THEN** a issue permanece aberta e sem comentários novos
