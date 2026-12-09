## ADDED Requirements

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
