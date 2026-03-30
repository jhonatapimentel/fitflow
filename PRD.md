# PRD — FitFlow: App de Treino e Estilo de Vida

**Versão:** 1.0
**Data:** 2026-03-18
**Plataforma:** Android & iOS (Expo / React Native)
**Status:** Rascunho

---

## 1. Visão Geral

FitFlow é um aplicativo mobile para acompanhamento de treinos e alimentação. O diferencial é a flexibilidade: o usuário pode tanto seguir treinos e dietas pré-montadas quanto criar seu próprio plano no modo **Freestyle** — adicionando exercícios e refeições de forma livre e intuitiva, na hora que quiser.

A tela inicial funciona como um painel de controle pessoal, exibindo estatísticas corporais, peso e um histórico visual em calendário que destaca os dias de atividade e o tipo (Freestyle ou Treino).

---

## 2. Objetivos do Produto

- Oferecer um registro ágil e sem fricção de treinos e refeições do dia
- Permitir ao usuário seguir planos estruturados ou criar os próprios do zero
- Mostrar evolução corporal e consistência por meio de estatísticas e calendário visual
- Funcionar 100% offline com sincronização opcional futura

---

## 3. Personas

| Persona           | Descrição                                                               |
| ----------------- | ----------------------------------------------------------------------- |
| **O Iniciante**   | Quer seguir planos prontos, sem saber por onde começar                  |
| **O Autônomo**    | Já sabe o que faz, quer registrar livremente sem restrições             |
| **O Consistente** | Foca em manter a sequência (streak), quer ver o histórico no calendário |

---

## 4. Fluxo de Telas

```
Splash → Login / Cadastro
             ↓
         Home (Dashboard)
         ├── Freestyle
         │     └── Lista do dia (Exercícios + Refeições)
         │           ├── [FAB] Adicionar Exercício
         │           └── [FAB] Adicionar Refeição
         └── Treinos
               ├── Planos Pré-montados
               │     ├── Treinos prontos
               │     └── Dietas prontas
               └── Criar Plano Próprio
                     ├── Novo Treino
                     └── Nova Dieta
```

---

## 5. Requisitos por Tela

### 5.1 Autenticação (Login / Cadastro)

- Login com e-mail + senha
- Cadastro com nome, e-mail e senha
- Validação de campos em tempo real
- Persistência de sessão via AsyncStorage (stay logged in)
- Dados armazenados localmente no dispositivo

---

### 5.2 Home — Dashboard

**Seção superior: Estatísticas Corporais**

- Peso atual (kg) com histórico gráfico simples (linha)
- Campos rápidos: IMC, % gordura (opcional, inserido pelo usuário)
- Botão para atualizar peso do dia

**Seção central: Acesso Rápido**

- Dois cards / botões principais:
  - **Freestyle** — ícone de raio/play, cor vibrante
  - **Treinos** — ícone de haltere, cor secundária

**Seção inferior: Calendário de Atividades**

- Exibe mês atual com navegação por mês
- Cada dia marcado com ícone/cor:
  - Verde escuro = Treino (plano)
  - Azul = Freestyle
  - Cinza = sem atividade
  - Destaque especial para streak (dias seguidos — Freestyle e Treino contam juntos)
- Ao tocar em um dia, exibe resumo do que foi feito

---

### 5.3 Freestyle

**Objetivo:** Registro livre e rápido do treino/dieta do dia.

- Lista vertical com as entradas do dia atual (ordenadas por hora)
- Cada item mostra: ícone (exercício ou refeição), nome, detalhes resumidos
- Swipe para deletar item
- Toque no item para editar

**FABs (botões flutuantes, canto inferior direito, empilhados):**

- **[+] Adicionar Exercício** — abre bottom sheet com:
  - Nome do exercício (texto livre ou busca em biblioteca básica)
  - Séries, repetições, carga (kg) — campos opcionais
  - Observações
- **[+] Adicionar Refeição** — abre bottom sheet com:
  - Nome da refeição
  - Alimentos (texto livre ou lista simples)
  - Calorias estimadas (opcional)
  - Observações

**Comportamento:**

- Sem data fixa — registra no dia atual automaticamente
- Ao finalizar o dia, o usuário marca como "Concluído" (ou automático à meia-noite)
- O dia aparece no calendário como Freestyle

---

### 5.4 Treinos

**Objetivo:** Planos estruturados ou criação própria.

**Aba / Seção: Planos Pré-montados**

- Lista de treinos prontos (ex: Treino A - Peito/Tríceps, Treino B - Costas/Bíceps, Full Body)
- Cada plano mostra: nome, dias sugeridos, nível (iniciante/intermediário/avançado)
- Botão "Iniciar hoje" que lança os exercícios para o dia
- Lista de dietas prontas (ex: Low Carb, Dieta Hipercalórica, Cutting)
- Cada dieta mostra: refeições do dia, calorias totais estimadas
- Botão "Adotar dieta"

**Aba / Seção: Criar Plano Próprio**

- Criar Treino:
  - Nome do treino
  - Dias da semana associados
  - Lista de exercícios com séries/reps/carga
  - Salvar e poder iniciar em qualquer dia
- Criar Dieta:
  - Nome da dieta
  - Refeições do dia (café, almoço, lanche, jantar...)
  - Alimentos por refeição
  - Salvar e adotar

**Comportamento:**

- Ao iniciar um treino/dieta do plano, gera entradas no dia atual (registradas separadamente de Freestyle)
- O dia aparece no calendário como Treino

---

## 6. Arquitetura Técnica Sugerida

| Camada              | Tecnologia                                     |
| ------------------- | ---------------------------------------------- |
| Framework           | Expo (SDK 51+) com Expo Router                 |
| Linguagem           | TypeScript                                     |
| Navegação           | Expo Router (file-based)                       |
| Estado global       | Zustand                                        |
| Banco local         | SQLite via expo-sqlite ou AsyncStorage simples |
| UI Components       | React Native Paper ou NativeWind (Tailwind)    |
| Formulários         | React Hook Form + Zod                          |
| Calendário          | react-native-calendars                         |
| Gráficos            | Victory Native ou react-native-gifted-charts   |
| Auth                | Local com AsyncStorage (sem backend)           |
| Internacionalização | i18next + react-i18next + expo-localization    |

---

## 7. Estrutura de Dados (simplificada)

```typescript
// Usuário
User { id, name, email, createdAt }

// Registro corporal
BodyRecord { id, userId, weight, bodyFat?, bmi?, date }

// Entrada do dia (Freestyle ou Treino)
DayEntry { id, userId, date, type: 'freestyle' | 'workout', items: EntryItem[] }

// Item de entrada
EntryItem {
  id,
  entryId,
  kind: 'exercise' | 'meal',
  name,
  // exercício
  sets?, reps?, load?,
  // refeição
  foods?, calories?,
  notes?,
  createdAt
}

// Plano de Treino (estruturado)
WorkoutPlan { id, userId, name, days: WeekDay[], exercises: PlanExercise[], isPreset }

// Plano de Dieta
DietPlan { id, userId, name, meals: DietMeal[], totalCalories, isPreset }
```

---

## 8. Critérios de Aceite (MVP)

| #   | Funcionalidade        | Critério                                                           |
| --- | --------------------- | ------------------------------------------------------------------ |
| 1   | Login                 | Usuário consegue criar conta e logar, sessão persiste              |
| 2   | Freestyle - Exercício | Adicionar exercício com nome e séries/reps aparece na lista do dia |
| 3   | Freestyle - Refeição  | Adicionar refeição aparece na lista do dia                         |
| 4   | Editar/Deletar item   | Swipe ou botão remove/edita item da lista                          |
| 5   | Calendário            | Dias com atividade aparecem coloridos no calendário                |
| 6   | Streak                | Calendário destaca dias consecutivos                               |
| 7   | Peso                  | Usuário registra peso do dia, aparece no dashboard                 |
| 8   | Treinos pré-montados  | Pelo menos 3 treinos e 2 dietas pré-cadastrados                    |
| 9   | Criar treino próprio  | Usuário cria, salva e inicia treino customizado                    |
| 10  | Histórico por dia     | Tocar no dia do calendário mostra o que foi feito                  |

---

## 9. Monetização — Planos Free e Pro

### 9.1 Estratégia

O app será lançado inicialmente **sem paywall** para validar a proposta de valor. Após validação, o modelo Freemium será ativado com o plano **Pro** desbloqueando funcionalidades avançadas.

> **Decisão atual:** Toda a funcionalidade é liberada (equivalente ao Pro). A infraestrutura de planos será implementada após validação com usuários reais.

---

### 9.2 Sistema de Pagamento

**RevenueCat** — padrão da indústria para apps mobile.

| Por quê RevenueCat?                                                                          |                                                |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Apple e Google **exigem** uso do In-App Purchase / Google Play Billing para conteúdo digital | Sem exceção para assinaturas no app            |
| RevenueCat abstrai ambas as lojas com uma única SDK                                          | Funciona com Expo via `react-native-purchases` |
| Gerencia entitlements (quem tem Pro ativo) automaticamente                                   | Inclusive renovações, cancelamentos e restore  |
| Painel de analytics de receita                                                               | MRR, churn, trials, conversão                  |
| Plano gratuito até $2.5k MRR                                                                 | Sem custo para validar                         |

**Modelo de cobrança sugerido:**

- Assinatura mensal: R$ 19,90/mês
- Assinatura anual: R$ 149,90/ano (~37% desconto)
- Trial gratuito de 7 dias no plano anual

---

### 9.3 Comparativo de Planos

| Funcionalidade                              | Free                      | Pro                |
| ------------------------------------------- | ------------------------- | ------------------ |
| Registro Freestyle (exercícios + refeições) | Limitado a 5 entradas/dia | Ilimitado          |
| Histórico no calendário                     | Últimos 7 dias            | Histórico completo |
| Streak                                      | Sim                       | Sim                |
| Registro de peso                            | Sim                       | Sim                |
| Planos de treino pré-montados               | —                         | Sim                |
| Criar treino/dieta própria                  | —                         | Sim                |
| Estatísticas corporais avançadas            | —                         | Sim                |
| Exportar dados                              | —                         | Sim (fase futura)  |
| Notificações de lembrete                    | —                         | Sim (fase futura)  |

---

### 9.4 Tag de Plano na Interface

Uma tag visual indicará o plano do usuário em pontos estratégicos:

**Onde aparece:**

- Canto superior direito da tela **Home** (header)
- Tela de **Perfil / Configurações**
- Ao tentar acessar funcionalidade bloqueada (paywall suave)

**Visual:**

```
Free → tag cinza  | "FREE"
Pro  → tag dourada | "✦ PRO"
```

- Tag é um badge pequeno, discreta mas visível
- Ao tocar na tag, abre a tela de upgrade (quando paywall estiver ativo)
- **Fase atual:** todos os usuários veem a tag "PRO" — o plano Pro está totalmente desbloqueado

---

### 9.5 Implementação Futura (Roadmap de Monetização)

```
Fase 1 (atual)     → App completo liberado, sem paywall, tag PRO visível
Fase 2 (validação) → Coletar feedback, medir retenção e uso das features
Fase 3 (paywall)   → Ativar RevenueCat, bloquear features Free/Pro, adicionar tela de upgrade
Fase 4 (growth)    → Trial gratuito, campanhas de desconto, referral program
```

---

## 10. Internacionalização (i18n)

### 10.1 Idiomas suportados

| Idioma         | Código  | Status    |
| -------------- | ------- | --------- |
| Português (BR) | `pt-BR` | Padrão    |
| English        | `en`    | Suportado |

### 10.2 Comportamento

- Na **primeira abertura**, o app detecta o idioma do sistema via `expo-localization`
  - Se o sistema for PT-BR → português
  - Qualquer outro → inglês
- O usuário pode **sobrescrever** o idioma nas Configurações a qualquer momento
- A escolha é salva no AsyncStorage e persiste entre sessões

### 10.3 Implementação

- **i18next + react-i18next** como engine de tradução
- Arquivos de tradução em `src/locales/pt-BR.json` e `src/locales/en.json`
- Todo texto do app passa por chaves de tradução — nenhuma string hardcoded na UI
- Troca de idioma em tempo real, sem reiniciar o app

---

## 11. Tela de Configurações

Acessível via ícone de engrenagem no header da **Home** ou via tab na navegação principal.

### Itens da tela

| Item             | Descrição                                                          |
| ---------------- | ------------------------------------------------------------------ |
| **Tag de plano** | Badge PRO/FREE no topo, com botão de upgrade (fase futura)         |
| **Idioma**       | Seletor com duas opções: Português 🇧🇷 / English 🇺🇸. Troca imediata |
| **Suporte**      | Abre e-mail ou link de contato (ex: WhatsApp / e-mail de suporte)  |
| **Sair**         | Logout — limpa sessão do AsyncStorage e redireciona para Login     |

### Layout sugerido

```
┌─────────────────────────────┐
│  Configurações              │
├─────────────────────────────┤
│  [✦ PRO]  Seu plano         │
├─────────────────────────────┤
│  Idioma                     │
│  ○ Português 🇧🇷             │
│  ○ English 🇺🇸               │
├─────────────────────────────┤
│  Suporte          →         │
├─────────────────────────────┤
│  [Sair da conta]            │
└─────────────────────────────┘
```

- **Sair** tem confirmação via alert antes de executar
- **Suporte** abre `mailto:` ou `Linking.openURL` para canal de suporte

---

## 12. Fora do Escopo (MVP)

- Sincronização em nuvem
- Social / compartilhamento
- Notificações push de lembrete
- Integração com wearables
- Login com Google/Apple
- Timer de descanso entre séries
- Paywall ativo (implementar após validação)
- Mais de 2 idiomas

---

## 13. Próximos Passos

1. [x] Validar PRD e ajustar requisitos
2. [ ] Setup do projeto Expo com TypeScript + Expo Router
3. [ ] Configurar i18n (i18next + arquivos pt-BR/en)
4. [ ] Criar design system básico (cores, tipografia, componentes)
5. [ ] Implementar autenticação local
6. [ ] Implementar tela Home + calendário
7. [ ] Implementar Freestyle (exercício + refeição)
8. [ ] Implementar Treinos (pré-montados + criação própria)
9. [ ] Integrar estatísticas corporais
10. [ ] Implementar tela de Configurações (idioma, suporte, logout, tag PRO)
11. [ ] Testes e polimento
12. [ ] Build e publicação (EAS Build)
13. [ ] (pós-validação) Integrar RevenueCat e ativar paywall
14. [ ] Compartilhamento de progresso (share-progress) — tela já existe, reativar ícone nas tabs
