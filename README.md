# 🏋️ FitFlow

App mobile de **treino e alimentação**, feito com React Native + Expo. Siga planos prontos ou registre tudo livremente no modo **Freestyle**: exercícios, cardio e refeições, com cálculo de calorias e um calendário mostrando sua consistência.

![React Native](https://img.shields.io/badge/React_Native-0.83-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo-SDK_55-000020?style=flat-square&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-offline--first-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Status](https://img.shields.io/badge/status-em_desenvolvimento-F5A623?style=flat-square)

---

## ✨ Funcionalidades

- **Dashboard** com peso, estatísticas corporais e **calendário** destacando os dias de treino
- **Modo Freestyle**: registre exercícios, grupos de exercícios, cardio e refeições na hora que quiser
- **Planos de treino e dieta**: crie os seus ou **importe por CSV**
- **Catálogo com ~100 exercícios** com GIFs demonstrativos (em cache para uso offline) e histórico por exercício
- **Cálculo de calorias** dos exercícios de força com o modelo próprio *Net Hybrid* (gasto base + trabalho realizado)
- **Busca de alimentos** pela API pública do [Open Food Facts](https://world.openfoodfacts.org), com cálculo por gramagem
- **Sequência (streak) e insígnias** para manter a constância
- **Compartilhar progresso** como imagem e **exportar dados em CSV**
- **Lembretes** por notificação
- **Português e inglês**, tema claro e escuro
- **100% offline**: o SQLite no aparelho é a fonte de verdade

## 🛠️ Stack

| Camada | Tecnologia |
|---|---|
| App | React Native 0.83 + Expo SDK 55 |
| Navegação | Expo Router (rotas por arquivo) |
| Linguagem | TypeScript (strict) |
| Estado | Zustand (12 stores) com persistência |
| Banco | SQLite via expo-sqlite (WAL mode) |
| UI | React Native Paper (Material Design 3), Manrope + Inter |
| Formulários | React Hook Form + Zod |
| i18n | i18next + react-i18next + expo-localization |
| Outros | react-native-calendars, expo-notifications, react-native-view-shot |

## 📂 Estrutura

```
src/
  app/              # Rotas (Expo Router)
    (auth)/         # Login e cadastro
    (tabs)/         # Home, Freestyle e Perfil
    exercise/       # Detalhe e histórico de exercícios
  stores/           # Estado global (Zustand)
  db/               # Schema SQLite e migrations
  data/             # Catálogo de exercícios
  utils/            # Calorias, datas, APIs, import/export CSV, notificações
  locales/          # Traduções pt-BR / en
  theme/            # Design system
```

## 🚀 Como rodar

Pré-requisitos: Node.js 18+ e o app **Expo Go** no celular (ou um emulador Android/iOS).

```bash
npm install
npm start          # abre o Expo; escaneie o QR code com o Expo Go
```

Outros comandos:

```bash
npm run android    # abre direto no emulador Android
npm run web        # versão web
npm run build:apk  # gera o APK de release
```

## 🤖 Desenvolvido com IA

Este projeto foi construído com **desenvolvimento assistido por IA** (Claude Code), guiado por documentação:

- [`PRD.md`](PRD.md) e [`PRD-v1.1.md`](PRD-v1.1.md): requisitos do produto, telas, critérios de aceite e roadmap
- [`CLAUDE.md`](CLAUDE.md): stack, convenções e regras de trabalho do agente
- [`docs/superpowers/specs`](docs/superpowers/specs): especificações de design

---

Feito por [Jhonata Pimentel](https://github.com/jhonatapimentel) · [LinkedIn](https://www.linkedin.com/in/jhonatareis/)
