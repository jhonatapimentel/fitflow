# PRD v1.1 — FitFlow: Melhorias de Calorias, Layout e Dieta

**Versao:** 1.1
**Data:** 2026-03-25
**Status:** Em Desenvolvimento

---

## 1. Visao Geral

Este PRD documenta tres melhorias para o FitFlow:

1. **Net Hybrid V1.0** — Novo modelo de calculo de calorias para exercicios de forca
2. **Fix Calendar Overflow** — Correcao de layout quando ha muitos cards no resumo do dia
3. **Open Food Facts** — Integracao com API publica para busca inteligente de alimentos por gramagem

---

## 2. Melhoria 1: Novo Calculo de Calorias (Net Hybrid V1.0)

### 2.1 Problema

O modelo anterior usa MET variavel por intensidade (3.5 / 5.0 / 6.0) + volume factor de 0.015, o que pode causar "contagem dupla" de esforco e carga. Isso torna a estimativa menos precisa, especialmente para usuarios com meta de peso especifica.

### 2.2 Solucao: Formula Mestra

```
Total Kcal = Kcal_Base + Kcal_Trabalho
```

**Kcal_Base** (componente temporal):
```
(2.5 * 3.5 * Peso_kg * Tempo_min) / 200
```
- MET fixo de 2.5 (custo metabolico de estar ativo, sem variar por intensidade)

**Kcal_Trabalho** (componente mecanico):
```
Volume_Total * 0.012
```
- `Volume_Total = Soma(Reps * Carga_kg)`
- Para exercicios de peso corporal: `Carga = Peso_do_Usuario`

### 2.3 Mudancas no Codigo

| Arquivo | Mudanca |
|---------|---------|
| `src/utils/calories.ts` | Substituir MET variavel por fixo 2.5; VOLUME_FACTOR de 0.015 para 0.012; Remover classificacao de intensidade do calculo base |

### 2.4 Impacto

- `estimateCalories()` e `estimateCaloriesFromSets()` usarao o novo modelo
- A funcao `getIntensity()` continua existindo para exibicao na UI (label leve/moderado/pesado)
- Cardio NAO e afetado (mantem modelo MET interpolado)

---

## 3. Melhoria 2: Correcao de Layout — Overflow de Cards

### 3.1 Problema

Na tela Home, a lista de "Resumo de Hoje" (cards de exercicios/refeicoes confirmados) pode crescer indefinidamente, empurrando o calendario para baixo e desconfigurando o layout.

### 3.2 Solucao

- Limitar a exibicao a **4 cards** no resumo (ja implementado com `slice(0, 4)`)
- Adicionar um botao **"Ver todos (N)"** que redireciona para a tela Freestyle quando houver mais de 4 itens
- Envolver o Dialog de detalhes do dia em um ScrollView com `maxHeight` para evitar overflow em dias com muitos registros

### 3.3 Mudancas no Codigo

| Arquivo | Mudanca |
|---------|---------|
| `src/app/(tabs)/index.tsx` | Adicionar ScrollView com maxHeight no Dialog de detalhes do dia; Mostrar contador "ver todos" quando items > 4 |

---

## 4. Melhoria 3: Integracao Open Food Facts (Gramagem)

### 4.1 Problema

Atualmente, o usuario precisa digitar manualmente o nome do alimento e suas calorias. Isso e impreciso e trabalhoso.

### 4.2 Solucao

Integrar a API publica do Open Food Facts para busca de alimentos com calculo proporcional por gramagem.

### 4.3 API

**Endpoint de busca:**
```
https://world.openfoodfacts.org/cgi/search.pl?search_terms={termo}&search_simple=1&action=process&json=1&fields=product_name,nutriments,image_front_thumb_url
```

**Calculo de proporcao:**
```typescript
function calcularPorGramas(kcal100g: number, gramas: number): number {
  return Math.round((kcal100g * gramas) / 100);
}
```

### 4.4 UI Flow

1. Campo de nome do alimento ganha icone de busca
2. Ao digitar (com debounce de 500ms), busca na API
3. Dropdown mostra resultados com thumbnail + nome + kcal/100g
4. Ao selecionar, preenche nome e permite digitar gramagem
5. Calorias calculadas automaticamente (proporcional)
6. Fallback: se API nao retornar resultado, usuario digita manualmente (comportamento atual)

### 4.5 FoodItem Type Update

```typescript
interface FoodItem {
  name: string;
  calories: number;
  grams?: number;        // gramagem digitada
  kcalPer100g?: number;  // valor da API para recalculo
}
```

### 4.6 Mudancas no Codigo

| Arquivo | Mudanca |
|---------|---------|
| `src/types/index.ts` | Adicionar `grams` e `kcalPer100g` ao FoodItem |
| `src/utils/foodApi.ts` | Novo: funcao de busca + calculo proporcional |
| `src/app/(tabs)/freestyle/add-meal.tsx` | UI de busca com debounce, dropdown de resultados, campo de gramagem |
| `src/locales/pt-BR.json` | Novas chaves: busca, gramagem, sem resultados |
| `src/locales/en.json` | Novas chaves: search, grams, no results |

---

## 5. Criterios de Aceite

| # | Feature | Criterio |
|---|---------|----------|
| 1 | Net Hybrid V1.0 | Calorias calculadas usando MET fixo 2.5 + volume * 0.012 |
| 2 | Net Hybrid V1.0 | Bodyweight exercises usam peso do usuario como carga |
| 3 | Calendar Overflow | Dialog de dia com scroll quando muitos itens |
| 4 | Calendar Overflow | Maximo de 4 cards no resumo, com link "ver todos" |
| 5 | Open Food Facts | Busca retorna resultados da API com debounce |
| 6 | Open Food Facts | Calorias calculadas proporcionalmente pela gramagem |
| 7 | Open Food Facts | Fallback para input manual quando sem resultados |
| 8 | Open Food Facts | Todos os textos via i18n (pt-BR e en) |

---

## 6. Fora do Escopo

- Cache local de alimentos frequentes (fase futura)
- Barcode scanning
- Tracking de macros (proteina, carb, gordura)
- Alteracoes no calculo de cardio
