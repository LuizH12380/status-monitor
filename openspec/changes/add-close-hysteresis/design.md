# Design

## Decisions

- **Máquina de estados por alvo**, percorrendo as checagens em ordem: `normal` → (≥ `incidentMinFailures` falhas seguidas) → `incidente` → (≥ `incidentMinSuccesses` sucessos seguidos) → `normal`. Uma falha durante a recuperação zera a contagem de sucessos e soma ao mesmo incidente.
- **`resolvedAt`** = horário do primeiro sucesso da sequência que encerrou o incidente (é quando o alvo de fato voltou); a confirmação vem `N-1` checagens depois.
- **`failures`** conta todas as falhas do incidente, inclusive as intercaladas durante a recuperação.
- **Padrão 1**: mantém a semântica anterior para quem não configurar; o repositório usa 2 (≈ 1 h de estabilidade com o agendamento de 30 min).
- **Status atual** continua vindo só da última checagem (`up` durante a recuperação); o que muda é o incidente e, portanto, a issue.

## Risks / Trade-offs

- [Fechamento mais lento] → a issue fica aberta `N-1` checagens a mais após a volta; aceitável e configurável.
- [Retenção] → se a sequência de recuperação for cortada pela retenção, o incidente some junto com as falhas, como antes.
