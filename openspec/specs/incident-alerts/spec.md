# incident-alerts Specification

## Purpose

Avisa sobre quedas abrindo automaticamente uma issue do GitHub por alvo em incidente e fechando-a com comentário quando o alvo volta, sem duplicatas e com o menor privilégio possível no workflow.

## Requirements

### Requirement: Abertura de issue de incidente
O sistema MUST abrir uma issue com label `incident` quando o incidente mais recente de um alvo estiver em andamento e não houver issue aberta para esse alvo, incluindo no corpo um marcador oculto com o id do alvo.

#### Scenario: Alvo entra em incidente
- **WHEN** o alvo "example" tem um incidente em andamento e não há issue aberta com o marcador de "example"
- **THEN** é criada uma issue com label `incident`, título citando o nome do alvo e corpo contendo `<!-- status-monitor:target=example -->`

#### Scenario: Falha isolada abaixo do limiar
- **WHEN** a última checagem do alvo falhou mas não há incidente em andamento
- **THEN** nenhuma issue é criada

### Requirement: Sem issues duplicadas
O sistema SHALL NOT abrir uma segunda issue para um alvo que já tem issue aberta com label `incident` e o marcador desse alvo, mesmo que o título tenha sido editado.

#### Scenario: Execução seguinte com o alvo ainda fora
- **WHEN** o alvo continua em incidente e já existe issue aberta com seu marcador
- **THEN** nenhuma issue nova é criada e a existente não é alterada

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

### Requirement: Menor privilégio no workflow
O workflow de monitoramento SHALL conceder `issues: write` apenas ao job que sincroniza issues, e o comando MUST permitir execução sem efeitos colaterais com `--dry-run`.

#### Scenario: Dry-run
- **WHEN** `npm run alerts -- --dry-run` é executado
- **THEN** o plano de ações é impresso e nenhuma chamada de escrita é feita
