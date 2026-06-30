# MVP — Ganância de Pesca + Balatro

A direção recomendada é:

> **MVP single-player roguelite de pesca, com mecânica central de Ganância/Farkle, progressão curta em runs, loja de upgrades e chefes que alteram regras.**

O objetivo do MVP não é ter muito conteúdo. É provar que o ciclo abaixo é divertido:

> **Arremessar → capturar pontos → decidir parar ou arriscar → bater meta → comprar upgrade → enfrentar lago mais difícil → repetir.**

---

## 1. Escopo recomendado do MVP

A recomendação é separar o desenvolvimento em dois níveis: **protótipo jogável** e **MVP de mercado**.

### Protótipo jogável

Serve para validar se a mecânica é divertida sem arte final.

| Área | Conteúdo mínimo |
|---|---|
| Pesca/Ganância | 5 peixes/dados, pontuação básica, falha, guardar pontos |
| Fases | 3 fases normais + 1 chefe |
| Upgrades | 8 a 12 cartas simples |
| Loja | Escolher 1 entre 3 cartas |
| Run | Vitória ou derrota |
| Visual | UI simples, sem polimento pesado |

### MVP de mercado

Serve para mostrar para jogadores, publicar como demo, testar interesse e coletar feedback.

| Área | Conteúdo recomendado |
|---|---|
| Run completa | 9 fases normais + 3 chefes |
| Duração | 20 a 35 minutos por run |
| Peixes base | 6 tipos, equivalentes aos números 1 a 6 |
| Cartas de upgrade | 25 a 35 cartas |
| Consumíveis | 6 a 10 iscas |
| Chefes | 6 chefes possíveis, 3 aparecem por run |
| Loja | Compra, reroll, remover carta, consumíveis |
| Progressão | Aleatoriedade de loja, chefes e recompensas |
| Tutorial | Curto e integrado |
| Polimento | Animações, sons, feedback de risco, tela de resultado |

O MVP não precisa ter multiplayer, ranking online, temporadas, cosméticos, meta progressão pesada ou muitos biomas. Isso fica para depois.

---

## 2. Vocabulário do jogo

Para a mecânica ficar menos abstrata, a recomendação é usar termos de pesca em vez de termos de dado.

| Conceito técnico | Nome no jogo |
|---|---|
| Dado | Peixe |
| Face do dado | Espécie do peixe |
| Rolar dados | Arremessar a linha |
| Dado pontuável | Peixe fisgado |
| Separar dados | Puxar peixes |
| Pontos temporários | Cesto |
| Pontos seguros | Viveiro |
| Falhar a rolagem | Cardume escapou |
| Continuar jogando | Arremessar de novo |
| Parar | Guardar captura |
| Trinca | Cardume |
| Todos os dados pontuam | Cardume perfeito |

---

## 3. Mecânica central

### Regra base

Cada fase é uma pescaria com uma **meta de pontos**.

O jogador tem, por exemplo, **3 turnos de pesca** para alcançar essa meta.

Cada turno funciona assim:

1. O jogador arremessa a linha.
2. O jogo revela 5 peixes.
3. Alguns peixes ou combinações pontuam.
4. O jogador escolhe quais peixes puxar.
5. Os pontos vão para o **cesto**, que ainda é temporário.
6. O jogador escolhe:
   - **Guardar captura**: soma o cesto ao viveiro da fase.
   - **Arriscar**: arremessa novamente os peixes restantes.
7. Se um arremesso não tiver nenhuma captura válida, o cardume escapa.
8. Quando o cardume escapa, o jogador perde o cesto temporário daquele turno.
9. Se atingir a meta da fase, avança.
10. Se acabar os turnos sem atingir a meta, perde a run.

---

## 4. Pontuação inicial

Para o MVP, a pontuação pode ficar próxima de Ganância/Farkle, mas com nomes visuais.

| Peixe | Valor como peixe único | Valor em trinca |
|---|---:|---:|
| Peixe Dourado, equivalente ao 1 | 100 | 1000 |
| Peixe Prateado, equivalente ao 5 | 50 | 500 |
| Peixe 2 | 0 | 200 |
| Peixe 3 | 0 | 300 |
| Peixe 4 | 0 | 400 |
| Peixe 6 | 0 | 600 |

Regras adicionais para o MVP:

| Combinação | Efeito |
|---|---|
| 4 iguais | Valor da trinca x2 |
| 5 iguais | Valor da trinca x3 |
| 1-2-3-4-5 | 750 pontos |
| 2-3-4-5-6 | 750 pontos |
| Todos os 5 peixes usados | Cardume perfeito: pode arremessar 5 peixes de novo mantendo o cesto |

Sequência e 4/5 iguais já entram no MVP porque aumentam os momentos de surpresa positiva sem exigir sistemas complexos.

---

## 5. O detalhe mais importante: risco visível

O jogo precisa mostrar ao jogador que ele está fazendo uma escolha de risco.

Quanto menos peixes restam para arremessar, maior o risco de falhar.

Considerando a regra básica de que 1, 5 e trincas pontuam, a chance aproximada de falha é:

| Peixes restantes | Chance aproximada de falha |
|---:|---:|
| 5 | 4,6% |
| 4 | 15,7% |
| 3 | 27,8% |
| 2 | 44,4% |
| 1 | 66,7% |

Isso é ótimo para o jogo, porque cria decisões claras.

Exemplo:

> “Tenho 450 pontos no cesto e restam 2 peixes. Tenho quase 45% de chance de perder tudo. Guardo ou arrisco?”

Na UI, pode aparecer algo como:

> **Risco atual: Alto**  
> **Chance de cardume escapar: 44%**

Mesmo que depois os números exatos sejam escondidos, para o MVP isso ajuda muito o jogador a entender a tensão.

---

## 6. Estrutura da run

A estrutura recomendada é inspirada em Balatro, mas com identidade própria.

### Formato recomendado

Uma run tem 3 atos.

Cada ato tem:

1. Lago normal
2. Lago normal
3. Lago especial
4. Chefe

| Ato | Fases |
|---|---|
| Ato 1 | Fase 1, Fase 2, Fase 3, Chefe 1 |
| Ato 2 | Fase 4, Fase 5, Fase 6, Chefe 2 |
| Ato 3 | Fase 7, Fase 8, Fase 9, Chefe Final |

Total:

> **9 fases normais + 3 chefes = 12 encontros**

Isso é suficiente para um MVP de mercado.

---

## 7. Exemplo de progressão de dificuldade

Esta tabela não é definitiva. Serve como ponto inicial para playtest.

| Fase | Tipo | Meta inicial | Turnos |
|---:|---|---:|---:|
| 1 | Lago normal | 600 | 3 |
| 2 | Lago normal | 900 | 3 |
| 3 | Lago especial | 1.200 | 3 |
| 4 | Chefe 1 | 1.700 | 3 |
| 5 | Lago normal | 1.800 | 3 |
| 6 | Lago normal | 2.300 | 3 |
| 7 | Lago especial | 2.900 | 3 |
| 8 | Chefe 2 | 3.800 | 3 |
| 9 | Lago normal | 3.600 | 3 |
| 10 | Lago normal | 4.600 | 3 |
| 11 | Lago especial | 5.800 | 3 |
| 12 | Chefe final | 7.500 | 3 |

O ponto mais importante: **as metas precisam crescer mais rápido do que a pontuação base**, porque o jogador vai escalar por upgrades.

Sem upgrades, ele não deveria conseguir vencer a run com facilidade.

---

## 8. Loop principal do jogo

```mermaid
flowchart TD
    A[Iniciar Run] --> B[Escolher vara/barco inicial]
    B --> C[Entrar em um lago]
    C --> D[Ver meta de pontos e regra do lago]
    D --> E[Começar turno de pesca]
    E --> F[Arremessar linha: revelar 5 peixes]
    F --> G{Existe captura válida?}

    G -- Não --> H[Cardume escapou: perde cesto temporário]
    H --> I{Ainda há turnos?}
    I -- Não --> Z[Game Over]
    I -- Sim --> E

    G -- Sim --> J[Selecionar peixes pontuáveis]
    J --> K[Somar pontos ao cesto temporário]
    K --> L{Guardar ou arriscar?}

    L -- Arriscar --> M{Todos os peixes foram usados?}
    M -- Sim --> N[Cardume perfeito: arremessa 5 peixes de novo]
    M -- Não --> O[Arremessa apenas peixes restantes]
    N --> G
    O --> G

    L -- Guardar --> P[Somar cesto ao viveiro da fase]
    P --> Q{Meta atingida?}
    Q -- Não --> I
    Q -- Sim --> R[Receber moedas/recompensa]
    R --> S[Loja: comprar upgrades/iscas]
    S --> T{Última fase?}
    T -- Não --> C
    T -- Sim --> U[Vitória da Run]
```

---

## 9. Sequência de uma jogada

```mermaid
sequenceDiagram
    actor Jogador
    participant UI as Interface
    participant Run as Run Controller
    participant Pesca as Fishing Engine
    participant Score as Scoring Engine
    participant Mods as Modifier Engine

    Jogador->>UI: Clica em Arremessar
    UI->>Run: Solicita novo arremesso
    Run->>Pesca: Gerar peixes disponíveis
    Pesca->>Score: Avaliar combinações possíveis
    Score->>Mods: Aplicar modificadores de cartas
    Mods-->>Score: Pontuação modificada
    Score-->>UI: Retorna capturas válidas
    UI-->>Jogador: Mostra peixes, combos e risco

    Jogador->>UI: Seleciona captura
    UI->>Run: Confirma peixes escolhidos
    Run->>Score: Calcula pontos do cesto
    Score->>Mods: Aplica bônus de captura
    Mods-->>Run: Pontuação final da captura
    Run-->>UI: Atualiza cesto temporário

    Jogador->>UI: Escolhe Guardar ou Arriscar

    alt Guardar
        UI->>Run: Guardar captura
        Run-->>UI: Soma ao viveiro da fase
    else Arriscar
        UI->>Run: Arremessar peixes restantes
        Run->>Pesca: Gerar novo resultado
    end
```

---

## 10. Arquitetura recomendada

Para o MVP, a recomendação é **não fazer backend**.

O jogo deve ser **offline, data-driven e fácil de balancear**.

Isso significa:

> Cartas, chefes, metas, peixes, preços e efeitos devem vir de arquivos de configuração, não de lógica hardcoded espalhada.

Pode ser JSON, YAML, ScriptableObjects, Resources do Godot, banco local, etc. O importante é a lógica ser separada do conteúdo.

### C4 simplificado — visão de containers

```mermaid
flowchart LR
    Player[Jogador] --> Game[Cliente do Jogo]

    Game --> Save[(Save Local)]
    Game --> Content[(Arquivos de Conteúdo)]
    Game --> Settings[(Configurações Locais)]

    Game -. opcional .-> Analytics[Eventos Locais/Analytics]

    Content --> Cards[Cartas]
    Content --> Bosses[Chefes]
    Content --> Lakes[Lagos]
    Content --> Fish[Peixes]
    Content --> Balance[Metas e Economia]
```

### Componentes internos do jogo

```mermaid
flowchart TD
    Game[Game App] --> RunController[Run Controller]
    RunController --> EncounterController[Encounter Controller]
    EncounterController --> FishingEngine[Fishing Engine]
    EncounterController --> ScoringEngine[Scoring Engine]
    EncounterController --> ModifierEngine[Modifier Engine]
    RunController --> ShopEngine[Shop Engine]
    RunController --> RewardEngine[Reward Engine]
    RunController --> SaveSystem[Save System]
    RunController --> ContentLoader[Content Loader]

    ContentLoader --> CardsData[(Cards Data)]
    ContentLoader --> BossData[(Boss Data)]
    ContentLoader --> LakeData[(Lake Data)]
    ContentLoader --> BalanceData[(Balance Data)]

    FishingEngine --> RNG[RNG / Seed]
    ScoringEngine --> ModifierEngine
    ShopEngine --> ModifierEngine
```

---

## 11. Modelo mental dos sistemas

### Run Controller

Responsável pela run inteira.

Guarda:

| Informação | Exemplo |
|---|---|
| Fase atual | 5 |
| Ato atual | 2 |
| Moedas | 14 |
| Cartas do jogador | 8 cartas |
| Iscas consumíveis | 2 iscas |
| Chefes restantes | lista |
| Seed da run | `RUN-12345` |

### Encounter Controller

Responsável por uma fase/lago.

Guarda:

| Informação | Exemplo |
|---|---|
| Meta da fase | 2.300 |
| Pontos seguros | 1.650 |
| Turnos restantes | 2 |
| Regra especial do lago | “Peixes 5 valem +25” |
| Estado atual | Arremessando, selecionando, guardando, falhou |

### Fishing Engine

Responsável por gerar os peixes.

No MVP:

| Regra | Decisão |
|---|---|
| Quantidade inicial | 5 peixes |
| Tipo de peixe | 1 a 6 |
| RNG | Seed controlada |
| Modificadores | Cartas podem alterar resultado |

### Scoring Engine

Responsável por detectar combinações.

Precisa responder:

| Pergunta | Exemplo |
|---|---|
| Existe pontuação? | Sim/não |
| Quais peixes podem ser puxados? | Peixe 1, Peixe 5, trinca de 3 |
| Quanto vale cada opção? | 100, 50, 300 |
| Quais combos existem? | Trinca, sequência, 4 iguais |
| Qual o risco atual? | Alto, médio, baixo |

### Modifier Engine

Esse é um dos sistemas mais importantes.

Ele permite que as cartas “quebrem” as regras.

Exemplos de eventos:

| Evento | Quando acontece |
|---|---|
| `onRunStart` | Ao iniciar uma run |
| `onEncounterStart` | Ao entrar em um lago |
| `onRoll` | Ao arremessar peixes |
| `onScorePreview` | Ao calcular pontuação possível |
| `onCaptureSelected` | Ao selecionar peixes |
| `onBank` | Ao guardar captura |
| `onBust` | Quando o cardume escapa |
| `onShopOpen` | Ao abrir a loja |
| `onBossStart` | Ao iniciar chefe |

Essa estrutura facilita criar cartas novas sem mexer em toda a base do jogo.

---

## 12. Estados mínimos da partida

```mermaid
stateDiagram-v2
    [*] --> RunStart
    RunStart --> EncounterStart
    EncounterStart --> WaitingRoll
    WaitingRoll --> Rolling
    Rolling --> CheckingScore

    CheckingScore --> Bust: Nenhuma captura válida
    Bust --> WaitingRoll: Ainda há turnos
    Bust --> GameOver: Sem turnos

    CheckingScore --> SelectingCapture: Existe captura válida
    SelectingCapture --> CaptureConfirmed
    CaptureConfirmed --> Decision

    Decision --> WaitingRoll: Arriscar
    Decision --> Banked: Guardar

    Banked --> Shop: Meta atingida
    Banked --> WaitingRoll: Meta não atingida e há turnos
    Banked --> GameOver: Meta não atingida e sem turnos

    Shop --> EncounterStart: Próxima fase
    Shop --> Victory: Última fase vencida
```

---

## 13. Cartas de upgrade do jogo

A recomendação é começar com 5 famílias de cartas.

### Família 1: Segurança

Reduzem punição e ajudam o jogador a sobreviver.

| Carta | Efeito |
|---|---|
| Isopor Reforçado | Ao falhar, mantém 20% do cesto temporário |
| Anzol Reserva | 1 vez por fase, ignora uma falha com apenas 1 peixe |
| Linha Grossa | A primeira falha da fase perde só metade do cesto |
| Bote Estável | Começa cada chefe com +1 turno |
| Freio do Molinete | Depois de guardar, ganha +50 pontos se o risco anterior era alto |

### Família 2: Pontuação

Aumentam pontos diretamente.

| Carta | Efeito |
|---|---|
| Anzol Dourado | Peixes Dourados únicos valem +50 |
| Escama Prateada | Peixes Prateados únicos valem +25 |
| Vara de Cardume | Trincas valem +25% |
| Caixa de Gelo | Pontos guardados recebem +10% |
| Troféu de Pesca | A primeira captura de cada turno vale o dobro se tiver trinca |

### Família 3: Manipulação

Mudam o resultado dos peixes.

| Carta | Efeito |
|---|---|
| Sonar Simples | 1 vez por turno, pode relançar 1 peixe não pontuável |
| Isca Seletiva | Ao arremessar 5 peixes, escolha 1 para relançar |
| Rede Pequena | Se capturar exatamente 2 peixes, ganha +100 |
| Chumbada Precisa | Peixes 2 podem pontuar como 50 uma vez por turno |
| Bússola de Maré | O primeiro peixe 6 de cada fase conta como 5 |

### Família 4: Ganância

Recompensam risco alto.

| Carta | Efeito |
|---|---|
| Aposta do Pescador | Se arriscar com 1 peixe e pontuar, ganha +300 |
| Coração Ganancioso | Cada arremesso consecutivo no mesmo turno dá +10% no cesto |
| Barco Furado | Pontuação +30%, mas falhas perdem +20% |
| Isca Proibida | Chefes dão +50% moedas, mas têm +15% meta |
| Sorte de Principiante | Se falhar no primeiro arremesso do turno, ganha 100 pontos seguros |

### Família 5: Economia

Melhoram loja e progressão.

| Carta | Efeito |
|---|---|
| Comerciante do Porto | Loja sempre tem +1 opção |
| Cupom de Isca | Reroll da loja custa 1 moeda a menos |
| Baú Enferrujado | Ao vencer chefe, ganha +5 moedas |
| Peixe de Mercado | Toda captura com 5 peixes diferentes dá +2 moedas |
| Contrato de Torneio | Metas +10%, recompensas +30% |

Para o MVP de mercado, a sugestão é:

| Tipo | Quantidade |
|---|---:|
| Segurança | 6 cartas |
| Pontuação | 8 cartas |
| Manipulação | 8 cartas |
| Ganância | 6 cartas |
| Economia | 5 cartas |
| Total | 33 cartas |

Isso já dá bastante rejogabilidade.

---

## 14. Iscas consumíveis

As iscas são cartas de uso único. Elas ajudam o jogador a sair de situações ruins.

| Isca | Efeito |
|---|---|
| Minhoca Comum | No próximo arremesso, um peixe 2 conta como Prateado |
| Isca Brilhante | No próximo arremesso, +1 chance de aparecer Peixe Dourado |
| Ração de Cardume | Se sair uma dupla, transforma em trinca |
| Boia Extra | Ganha +1 turno nesta fase |
| Rede de Emergência | Guarda o cesto imediatamente sem encerrar o turno |
| Isca Pesada | Próxima trinca vale o dobro |
| Sardinha Falsa | Relança todos os peixes não pontuáveis |
| Amuleto de Maré | Cancela a próxima falha |

No MVP, a recomendação é começar com 6 iscas.

---

## 15. Chefes

Chefes devem alterar regras, não apenas aumentar número.

O chefe precisa forçar o jogador a adaptar a build.

| Chefe | Regra especial |
|---|---|
| Fiscal da Pesca | Você não pode guardar captura no primeiro arremesso de cada turno |
| Lago Nebuloso | Um peixe aparece oculto em cada arremesso |
| Tempestade | Cada fase começa com apenas 2 turnos, mas trincas valem +50% |
| Tubarão Ladrão | Ao falhar, perde 10% dos pontos já seguros na fase |
| Rei do Lago | Meta muito alta; cardume perfeito dá bônus dobrado |
| Maré Ruim | Peixes Prateados únicos não pontuam; trincas de 5 ainda pontuam |

Para o MVP, começar com 3 chefes fixos:

1. Fiscal da Pesca
2. Lago Nebuloso
3. Rei do Lago

Depois, adicionar os outros para variedade.

---

## 16. Lagos especiais

Além dos chefes, algumas fases normais podem ter pequenas regras.

| Lago | Modificador |
|---|---|
| Lago Calmo | Sem modificador |
| Lago Raso | Peixes únicos valem +25 |
| Rio Turvo | Risco não mostra porcentagem exata |
| Lago de Cardumes | Trincas aparecem com mais frequência |
| Pântano | Falhas custam 50 pontos seguros |
| Lago Dourado | Peixes Dourados valem +50, mas meta é maior |
| Lago Gelado | Só pode guardar se tiver pelo menos 300 no cesto |

No MVP, começar com 4 tipos de lago.

---

## 17. Loja

A loja aparece depois de cada fase vencida.

### Loja mínima

| Ação | Descrição |
|---|---|
| Comprar carta | Escolher entre 3 cartas |
| Comprar isca | Consumível de uso único |
| Reroll | Atualiza opções da loja |
| Remover carta | Remove uma carta ruim da build |

### Moeda

Recompensas sugeridas:

| Evento | Moedas |
|---|---:|
| Vencer fase normal | 4 |
| Vencer chefe | 7 |
| Turno sobrando | +1 por turno |
| Excedente de pontuação | +1 a cada 500 pontos acima da meta |
| Perfect clear | +2 |

Isso incentiva jogar bem sem obrigar o jogador a maximizar tudo.

---

## 18. Estrutura de dados sugerida para cartas

Mesmo sem definir tecnologia agora, as cartas podem ser modeladas assim:

```json
{
  "id": "golden_hook",
  "name": "Anzol Dourado",
  "rarity": "common",
  "family": "score",
  "description": "Peixes Dourados únicos valem +50.",
  "trigger": "onScorePreview",
  "condition": {
    "fishFace": 1,
    "comboType": "single"
  },
  "effect": {
    "type": "addScore",
    "value": 50
  }
}
```

O ideal é o jogo conseguir carregar carta por arquivo/configuração.

Para cartas muito específicas, pode haver efeitos customizados por código, mas o início deve tentar manter o máximo possível data-driven.

---

## 19. Prioridade das mecânicas

### P0 — Obrigatório para o jogo existir

| Sistema | Por quê |
|---|---|
| Arremesso de 5 peixes | Núcleo do jogo |
| Detecção de pontuação | Núcleo do risco/recompensa |
| Guardar ou arriscar | Decisão principal |
| Falha e perda do cesto | Tensão principal |
| Meta da fase | Objetivo claro |
| Run com fases | Progressão mínima |
| Loja | Rejogabilidade |
| Cartas modificadoras | Identidade roguelite |
| Chefes | Variação e clímax |

### P1 — Obrigatório para MVP de mercado

| Sistema | Por quê |
|---|---|
| Tutorial curto | Jogador precisa entender rápido |
| Feedback de risco | Ajuda a tomada de decisão |
| Animações e som | Dá prazer ao loop repetitivo |
| Save local | Produto minimamente robusto |
| Tela de resultado da run | Incentiva replay |
| Balanceamento por seed | Ajuda testes |
| Configuração externa de cartas | Facilita iterar |

### P2 — Pós-MVP

| Sistema | Motivo para deixar depois |
|---|---|
| Multiplayer | Aumenta complexidade cedo demais |
| Ranking online | Precisa backend e anti-cheat |
| Daily challenge | Bom, mas não essencial |
| Meta progressão | Pode mascarar problemas de balanceamento |
| Muitos biomas | Conteúdo caro antes da validação |
| Cosméticos | Só faz sentido se a base for divertida |

---

## 20. Roadmap de desenvolvimento

### Etapa 1 — Protótipo matemático

Objetivo:

> Provar que a regra de Ganância funciona bem como jogo single-player.

Entregas:

| Entrega | Descrição |
|---|---|
| Simulador simples | Rodar arremessos e calcular pontuação |
| Tabela de chances | Medir frequência de falha e pontuação média |
| Metas iniciais | Definir alvos das fases |
| Teste de 3 turnos | Ver se a fase é vencível sem upgrades |

Não precisa ter arte. Pode ser terminal, planilha, web simples ou tela crua.

### Etapa 2 — Core loop jogável

Objetivo:

> O jogador consegue jogar uma fase inteira.

Entregas:

| Entrega | Descrição |
|---|---|
| UI de arremesso | Mostrar 5 peixes |
| Seleção de peixes | Clicar nos peixes pontuáveis |
| Botão arriscar | Relançar peixes restantes |
| Botão guardar | Salvar pontos no viveiro |
| Falha | Perder cesto temporário |
| Vitória/derrota da fase | Meta atingida ou turnos acabaram |

Essa etapa precisa ser divertida mesmo feia.

### Etapa 3 — Run curta

Objetivo:

> O jogador consegue jogar uma sequência com começo, meio e fim.

Entregas:

| Entrega | Descrição |
|---|---|
| 3 fases normais | Metas crescentes |
| 1 chefe | Regra especial |
| Recompensa | Moedas após vencer fase |
| Loja simples | Escolher 1 entre 3 cartas |
| 8 cartas | Primeiros upgrades |
| Tela de vitória/derrota | Resultado da run curta |

Aqui você valida o formato roguelite.

### Etapa 4 — Vertical slice

Objetivo:

> O jogo já parece um produto pequeno.

Entregas:

| Entrega | Descrição |
|---|---|
| Arte temporária consistente | Mesmo simples, precisa parecer intencional |
| Sons básicos | Arremesso, captura, falha, loja |
| 12 a 18 cartas | Variedade inicial |
| 3 chefes | Regras diferentes |
| 6 a 8 fases | Run de 15 a 20 minutos |
| Tutorial curto | Ensina durante a primeira fase |
| Balanceamento inicial | Metas e recompensas ajustadas |

Essa é a versão para mostrar para amigos/devs.

### Etapa 5 — MVP de mercado

Objetivo:

> Ter uma demo pública que represente bem o produto.

Entregas:

| Entrega | Descrição |
|---|---|
| 12 encontros | 9 fases + 3 chefes |
| 25 a 35 cartas | Rejogabilidade real |
| 6 iscas | Consumíveis estratégicos |
| 6 chefes possíveis | 3 aparecem por run |
| 4 lagos especiais | Modificadores leves |
| Tela de coleção | Ver cartas conhecidas |
| Tela final da run | Build, pontuação, fase alcançada |
| Save local | Opções, progresso e coleção |
| Polish básico | Feedback visual e sonoro satisfatório |

---

## 21. Cards para Trello

Estrutura recomendada do Trello:

1. **Backlog**
2. **Próximas**
3. **Em desenvolvimento**
4. **Em teste**
5. **Feito**
6. **Ideias pós-MVP**

### Épico 1 — Fundação do projeto

| Card | Descrição | Critério de aceite |
|---|---|---|
| Definir vocabulário do jogo | Nomear conceitos: cesto, viveiro, cardume, arremesso, chefe | Todos os termos principais documentados |
| Definir regra base de pontuação | Especificar singles, trincas, sequências, 4/5 iguais | Tabela de pontuação fechada para protótipo |
| Criar projeto base | Criar estrutura inicial do jogo | Projeto roda com cena/tela inicial |
| Criar sistema de estados | Estados: arremesso, seleção, decisão, falha, loja | Fluxo não depende de flags soltas |
| Criar seed de RNG | Run pode ser reproduzida por seed | Mesma seed gera mesmos resultados |

### Épico 2 — Mecânica de pesca

| Card | Descrição | Critério de aceite |
|---|---|---|
| Implementar geração de peixes | Gerar 1 a 6 para cada peixe | 5 peixes aparecem por arremesso |
| Implementar Scoring Engine | Detectar capturas válidas | Sistema identifica 1, 5, trincas e sequências |
| Implementar seleção de captura | Jogador escolhe quais peixes puxar | Só permite confirmar captura válida |
| Implementar cesto temporário | Pontos capturados ficam em risco | Cesto zera ao falhar |
| Implementar viveiro da fase | Pontos guardados ficam seguros | Guardar soma cesto ao total da fase |
| Implementar botão Arriscar | Relança apenas peixes restantes | Peixes capturados saem do arremesso |
| Implementar botão Guardar | Encerra turno e salva pontos | Pontos vão para o viveiro |
| Implementar cardume perfeito | Se usar os 5 peixes, volta a arremessar 5 | Cesto continua acumulado |
| Implementar falha | Se não houver captura válida, perde cesto | Turno é consumido |

### Épico 3 — Fases e run

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar modelo de fase | Fase tem meta, turnos e modificador | Dados carregados por configuração |
| Implementar vitória de fase | Passa se viveiro >= meta | Tela mostra recompensa |
| Implementar derrota de fase | Perde se turnos acabam sem meta | Run termina corretamente |
| Criar sequência de fases | Run avança por lista de encontros | Jogador joga múltiplas fases |
| Implementar ato/bioma | Separar fases em blocos | UI mostra ato atual |
| Implementar tela de resultado da run | Mostrar fase alcançada e build | Tela aparece ao vencer ou perder |

### Épico 4 — Cartas e modificadores

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar estrutura de carta | id, nome, raridade, descrição, efeito | Carta pode ser carregada por dados |
| Criar Modifier Engine | Cartas escutam eventos do jogo | Pelo menos 3 eventos funcionando |
| Implementar evento onScorePreview | Carta altera pontuação prevista | UI mostra valor modificado |
| Implementar evento onBust | Carta reage à falha | Ex: manter 20% do cesto |
| Implementar evento onBank | Carta reage ao guardar pontos | Ex: bônus ao guardar |
| Implementar inventário de cartas | Jogador mantém cartas durante a run | Cartas compradas aparecem na build |
| Criar 8 cartas iniciais | Segurança, pontuação, manipulação | Todas funcionam em jogo |
| Criar 25 cartas MVP | Conjunto mínimo de mercado | Cartas testadas e sem efeitos quebrados |

### Épico 5 — Loja e economia

| Card | Descrição | Critério de aceite |
|---|---|---|
| Implementar moedas | Jogador ganha moedas após fases | Moeda aparece na UI |
| Implementar recompensas | Base + bônus por turno sobrando | Valor calculado corretamente |
| Criar tela de loja | Mostrar 3 opções de carta | Jogador compra uma carta |
| Implementar preço de cartas | Carta tem custo | Compra bloqueada sem moedas |
| Implementar reroll da loja | Atualiza opções por custo | Reroll consome moedas |
| Implementar iscas consumíveis | Comprar e usar durante fase | Isca aplica efeito e some |
| Implementar raridade | Comum, incomum, rara | Loja respeita peso de raridade |

### Épico 6 — Chefes e lagos especiais

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar estrutura de chefe | Chefe tem meta e regra especial | Chefe carregado por dados |
| Implementar Fiscal da Pesca | Não pode guardar no primeiro arremesso | Regra aparece e funciona |
| Implementar Lago Nebuloso | Um peixe oculto por arremesso | UI mostra ocultação |
| Implementar Rei do Lago | Meta alta + bônus em cardume perfeito | Chefe muda estratégia |
| Criar lagos especiais | Pequenos modificadores de fase | Pelo menos 4 lagos funcionando |
| Sortear chefes por run | Variação entre runs | 3 chefes aparecem por run |
| Mostrar regra da fase | UI comunica modificador atual | Jogador entende antes de começar |

### Épico 7 — UI e feedback

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar tela principal de pesca | Lago, peixes, cesto, viveiro, meta | Jogador entende estado da fase |
| Destacar capturas válidas | Peixes pontuáveis ficam visíveis | UI guia sem jogar pelo jogador |
| Mostrar risco atual | Baixo, médio, alto ou porcentagem | Risco muda conforme peixes restantes |
| Criar animação de arremesso | Feedback ao gerar peixes | Não parece mudança seca de número |
| Criar animação de captura | Peixes vão para o cesto | Pontuação sobe com feedback |
| Criar feedback de falha | Cardume escapa | Jogador entende que perdeu cesto |
| Criar feedback de guardar | Cesto vai para viveiro | Pontos seguros ficam claros |
| Criar tela de loja clara | Cartas, custo e descrição legíveis | Compra sem confusão |

### Épico 8 — Tutorial e onboarding

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar primeira fase tutorial | Ensinar arremessar, capturar, guardar | Jogador completa sem ler manual |
| Explicar risco | Mostrar por que arriscar pode perder pontos | Jogador entende cesto temporário |
| Explicar trincas | Tutorial mostra combo de trinca | Jogador entende pontuação maior |
| Explicar loja | Após primeira fase, comprar carta | Jogador aplica primeiro upgrade |
| Criar glossário simples | Termos principais acessíveis | Ajuda disponível no menu |

### Épico 9 — Balanceamento

| Card | Descrição | Critério de aceite |
|---|---|---|
| Criar log local de run | Salvar decisões e resultados | Arquivo mostra fases, falhas e compras |
| Medir taxa de vitória | Saber quantas runs vencem | Dados coletados em playtests |
| Medir pontuação média por fase | Ajustar metas | Média visível por fase |
| Ajustar metas iniciais | Balancear fases 1 a 12 | Run é difícil, mas vencível |
| Ajustar preços da loja | Economia não pode sobrar demais | Jogador faz escolhas reais |
| Classificar cartas por força | Identificar cartas quebradas | Cartas fortes/fracas ajustadas |
| Criar seeds de teste | Seeds fixas para debug | Bugs e balanceamento reproduzíveis |

### Épico 10 — MVP de mercado

| Card | Descrição | Critério de aceite |
|---|---|---|
| Implementar save local | Salvar opções e progresso básico | Dados persistem ao fechar jogo |
| Criar menu inicial | Jogar, coleção, opções, sair | Fluxo completo fora da run |
| Criar tela de coleção | Mostrar cartas já vistas | Jogador entende conteúdo |
| Criar tela final detalhada | Build, pontos, chefes vencidos | Incentiva replay |
| Adicionar configurações | Som, música, tela, idioma | Opções básicas funcionando |
| Polir feedback sonoro | Sons principais do loop | Sem silêncio em ações importantes |
| Polir feedback visual | Pequenas animações e efeitos | Loop fica prazeroso |
| Preparar build pública | Gerar versão jogável | Build limpa, sem ferramentas de debug visíveis |

---

## 22. Ordem prática dos cards

Ordem recomendada de execução:

1. Definir regra base de pontuação
2. Criar projeto base
3. Implementar geração de peixes
4. Implementar Scoring Engine
5. Implementar seleção de captura
6. Implementar cesto temporário
7. Implementar botão Guardar
8. Implementar botão Arriscar
9. Implementar falha
10. Implementar meta da fase
11. Implementar vitória/derrota da fase
12. Criar sequência de 3 fases
13. Criar estrutura de carta
14. Criar Modifier Engine
15. Criar 8 cartas iniciais
16. Implementar moedas
17. Implementar loja
18. Criar 1 chefe
19. Fechar run curta
20. Playtest
21. Ajustar metas
22. Expandir para 12 encontros
23. Expandir para 25+ cartas
24. Adicionar chefes restantes
25. Polir UI
26. Adicionar tutorial
27. Adicionar save
28. Preparar MVP de mercado

---

## 23. Critérios para saber se a mecânica está funcionando

Durante playtest, observar estes pontos:

| Pergunta | Sinal bom |
|---|---|
| O jogador entende quando deve parar? | Ele comenta risco antes de clicar |
| O jogador se culpa ao perder? | “Fui ganancioso demais” |
| As cartas mudam decisões? | Ele joga diferente após comprar upgrade |
| A loja gera dúvida real? | Ele demora escolhendo entre opções boas |
| Chefes mudam estratégia? | Ele adapta o jeito de pescar |
| Uma derrota dá vontade de tentar de novo? | Ele pede outra run |
| A run não fica longa demais? | 20 a 35 minutos parece bom |
| A sorte parece aceitável? | Ele sente que perdeu por decisão, não só azar |

O sinal mais importante:

> O jogador precisa sentir que a derrota foi consequência de ganância, build ruim ou decisão arriscada — não de aleatoriedade injusta.

---

## 24. Decisões que recomendo fechar agora

Para evitar escopo aberto, fechar estas decisões no MVP:

| Decisão | Recomendação |
|---|---|
| Modo principal | Single-player roguelite |
| Multiplayer | Fora do MVP |
| Backend | Fora do MVP |
| Estrutura da run | 9 fases + 3 chefes |
| Turnos por fase | 3 |
| Peixes por arremesso | 5 |
| Pontuação base | Ganância/Farkle adaptado |
| Progressão | Loja entre fases |
| Upgrades | Cartas passivas + iscas consumíveis |
| Chefes | Alteram regra, não só aumentam número |
| Conteúdo inicial | 25 a 35 cartas |
| Balanceamento | Feito por playtest + logs locais |

---

## 25. Resumo da proposta

O MVP deveria ser:

> **Um jogo de runs curtas onde o jogador pesca para bater metas de pontuação, tomando decisões constantes entre guardar a captura ou arriscar perder tudo. A profundidade vem das cartas que modificam regras, das lojas entre fases e dos chefes que forçam adaptação.**

A primeira versão boa não precisa de muito conteúdo. Ela precisa de:

1. Decisão de risco clara.
2. Pontuação prazerosa.
3. Upgrades que mudam o jeito de jogar.
4. Chefes com regras memoráveis.
5. Runs curtas com vontade de repetir.

O próximo passo mais útil seria transformar os cards do Trello em um quadro inicial com colunas, prioridades e labels como **Mecânica**, **UI**, **Conteúdo**, **Balanceamento**, **Polimento** e **Pós-MVP**.
