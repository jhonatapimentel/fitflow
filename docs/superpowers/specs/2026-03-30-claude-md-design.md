# Design: CLAUDE.md Operacional para FitFlow

**Data:** 2026-03-30
**Status:** Aprovado

## Decisao

Abordagem B — "Regras Operacionais Completas": stack + estrutura + convencoes + regras de comportamento do Claude, sem templates ou exemplos de codigo.

## Contexto

- Dev avancado com experiencia solida em RN/Expo
- Workflow hibrido: tarefas simples executa direto, complexas planeja antes
- Projeto ja tem 60 arquivos, 12 stores, 27 rotas

## Secoes do CLAUDE.md

1. **Stack** — Todas as tecnologias com versoes relevantes
2. **Estrutura** — Mapa completo de diretorios com descricao
3. **Convencoes** — i18n obrigatorio, offline-first, path alias, tema, stores, forms, datas
4. **Regras do Claude** — Workflow, codigo, i18n, git, proibicoes
5. **Referencias** — PRDs, design system, catalogos, schema
6. **Roadmap** — Proximas features (Google Auth, RevenueCat, GIFs)

## Regras-chave

- NUNCA incluir Co-Authored-By em commits
- Commits em portugues
- Nao instalar deps, alterar configs ou schema sem aprovacao
- Tarefas simples: executa direto. Complexas: planeja antes.
