# FitFlow - App de Treino e Estilo de Vida

## Stack
- Expo SDK 55+ com Expo Router (file-based routing)
- TypeScript (strict mode)
- Zustand (estado global com persistencia AsyncStorage + SQLite)
- SQLite via expo-sqlite (banco local, WAL mode)
- React Native Paper (UI — Material Design 3)
- React Hook Form + Zod (formularios e validacao)
- react-native-calendars (calendario)
- i18next + react-i18next + expo-localization (i18n)
- Fontes: Manrope (headings) + Inter (body)

## Estrutura do Projeto
- `src/app/` — Rotas (Expo Router file-based)
  - `(auth)/` — Login e registro
  - `(tabs)/` — Navegacao principal (Home, Freestyle, Profile)
  - `exercise/[id].tsx` — Rotas dinamicas
- `src/components/` — Componentes reutilizaveis
- `src/stores/` — Zustand stores (12 stores)
- `src/db/` — SQLite schema e migrations
- `src/data/` — Dados estaticos (catalogo de exercicios e alimentos)
- `src/locales/` — Traducoes (pt-BR.json, en.json)
- `src/types/` — Tipos TypeScript
- `src/theme/` — Design system (cores, tipografia, ThemeContext)
- `src/utils/` — Utilitarios (calorias, datas, APIs, export/import)
- `src/assets/exercises/` — Registry de GIFs de exercicios

## Convencoes
- Todo texto na UI usa chaves de traducao via i18next (sem strings hardcoded)
- Idiomas: pt-BR (padrao) e en — ao criar/alterar texto na UI, atualizar AMBOS os arquivos
- Arquitetura offline-first — SQLite e a fonte de verdade
- Componentes funcionais com hooks
- Path alias: `@/*` mapeia para `./src/*`
- Tema: usar cores e tipografia do theme/index.ts, nunca hardcodar cores
- Stores: seguir o padrao existente (Zustand + persist com AsyncStorage)
- Formularios: React Hook Form + Zod schema para validacao
- Datas: usar utilitarios de src/utils/date.ts (timezone-safe)

## Regras do Claude

### Workflow
- Tarefas simples (bug fix, ajuste de UI, refactor pequeno): executa direto
- Tarefas complexas (feature nova, mudanca de arquitetura, multiplos arquivos): apresenta plano antes, espera aprovacao
- Sempre ler o codigo existente antes de propor mudancas

### Codigo
- Nao adicionar features, refactors ou melhorias alem do que foi pedido
- Nao adicionar comentarios, docstrings ou type annotations em codigo que nao alterou
- Nao criar abstracoes prematuras — codigo simples e direto
- Nao adicionar error handling para cenarios impossiveis
- Nao criar arquivos novos se pode editar um existente
- Respeitar os padroes ja existentes no codebase (stores, componentes, rotas)

### i18n
- Toda string nova na UI precisa de chave em pt-BR.json E en.json
- Nunca usar texto hardcoded na UI, sem excecao

### Git & PRs
- NUNCA incluir "Co-Authored-By" em commits — sob nenhuma circunstancia
- Commits em portugues, concisos, focados no "porque"
- Nao fazer push sem pedir confirmacao
- Nao fazer commit automatico — so quando solicitado

### Proibicoes
- Nao instalar dependencias novas sem aprovacao
- Nao alterar app.json, eas.json ou tsconfig.json sem aprovacao
- Nao modificar o schema do banco (db/database.ts) sem aprovacao
- Nao remover ou renomear exports existentes sem verificar uso
- Nao criar arquivos .md (README, docs) a menos que pedido explicitamente

## Referencias
- PRD principal: `PRD.md` (v1.0 — features completas, monetizacao, i18n)
- PRD incremental: `PRD-v1.1.md` (calculo calorias, calendar fix, Open Food Facts)
- Design system: `src/theme/index.ts` (cores light/dark, tipografia, MD3)
- Catalogo de exercicios: `src/data/exercises.ts` (~150+ exercicios)
- Catalogo de alimentos: `src/data/foods.ts` (~100+ alimentos brasileiros)
- Schema do banco: `src/db/database.ts`

## Proximas Features (Roadmap)
- Login com Google Account (substituir auth local)
- Servico de pagamento PRO (RevenueCat)
- GIFs animados nos exercicios
