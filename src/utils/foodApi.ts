// ---------------------------------------------------------------------------
// Food search — Local database + Open Food Facts API fallback
// ---------------------------------------------------------------------------

import { LOCAL_FOODS, LocalFood } from '../data/foods';
import { useCustomFoodStore, CustomFood } from '../stores/customFoodStore';

const BASE_URL = 'https://world.openfoodfacts.org/cgi/search.pl';

export interface FoodSearchResult {
  productName: string;
  kcalPer100g: number;
  imageUrl?: string;
  source: 'local' | 'api' | 'custom';
}

// ── Local search with accent-insensitive fuzzy matching ──

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function searchLocal(term: string): FoodSearchResult[] {
  const normalized = normalize(term);
  const words = normalized.split(/\s+/).filter(Boolean);

  const scored: Array<{ food: LocalFood; score: number }> = [];

  for (const food of LOCAL_FOODS) {
    const namePt = normalize(food.name);
    const nameEn = normalize(food.nameEn);

    let score = 0;

    // Exact start match = highest score
    if (namePt.startsWith(normalized) || nameEn.startsWith(normalized)) {
      score = 100;
    } else {
      // Each matching word adds score
      for (const word of words) {
        if (namePt.includes(word)) score += 10;
        if (nameEn.includes(word)) score += 10;
      }
    }

    if (score > 0) {
      scored.push({ food, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(({ food }) => ({
      productName: food.name,
      kcalPer100g: food.kcalPer100g,
      source: 'local' as const,
    }));
}

// ── API search (Open Food Facts) ──

async function searchApi(
  term: string,
  signal?: AbortSignal
): Promise<FoodSearchResult[]> {
  const params = new URLSearchParams({
    search_terms: term.trim(),
    search_simple: '1',
    action: 'process',
    json: '1',
    fields: 'product_name,nutriments,image_front_thumb_url',
    page_size: '8',
  });

  const res = await fetch(`${BASE_URL}?${params}`, { signal });
  if (!res.ok) return [];

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('json')) return [];

  const data = await res.json();
  if (!data.products || !Array.isArray(data.products)) return [];

  return data.products
    .filter(
      (p: any) =>
        p.product_name &&
        p.nutriments &&
        typeof p.nutriments['energy-kcal_100g'] === 'number'
    )
    .map((p: any) => ({
      productName: p.product_name,
      kcalPer100g: Math.round(p.nutriments['energy-kcal_100g']),
      imageUrl: p.image_front_thumb_url || undefined,
      source: 'api' as const,
    }));
}

// ── Custom foods search ──

function searchCustom(term: string): FoodSearchResult[] {
  const customFoods = useCustomFoodStore.getState().foods;
  if (customFoods.length === 0) return [];

  const normalized = normalize(term);
  const words = normalized.split(/\s+/).filter(Boolean);

  const scored: Array<{ food: CustomFood; score: number }> = [];

  for (const food of customFoods) {
    const namePt = normalize(food.name);
    const nameEn = normalize(food.nameEn);

    let score = 0;
    if (namePt.startsWith(normalized) || nameEn.startsWith(normalized)) {
      score = 100;
    } else {
      for (const word of words) {
        if (namePt.includes(word)) score += 10;
        if (nameEn.includes(word)) score += 10;
      }
    }

    if (score > 0) scored.push({ food, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(({ food }) => ({
      productName: food.name,
      kcalPer100g: food.kcalPer100g,
      source: 'custom' as const,
    }));
}

// ── Combined search: custom + local first, API as supplement ──

export async function searchFoods(
  term: string,
  signal?: AbortSignal
): Promise<FoodSearchResult[]> {
  if (!term || term.trim().length < 2) return [];

  // Custom foods first (user's own), then local database
  const customResults = searchCustom(term);
  const localResults = searchLocal(term);

  // Deduplicate custom vs local by normalized name
  const customNames = new Set(customResults.map((r) => normalize(r.productName)));
  const uniqueLocal = localResults.filter((r) => !customNames.has(normalize(r.productName)));
  const combinedLocal = [...customResults, ...uniqueLocal];

  // If local has good results, try API in background but don't block
  if (combinedLocal.length >= 3) {
    // Return local immediately, API results won't add much
    return combinedLocal;
  }

  // Few local results — supplement with API
  try {
    const apiResults = await searchApi(term, signal);
    // Deduplicate by normalized name
    const allNames = new Set(combinedLocal.map((r) => normalize(r.productName)));
    const unique = apiResults.filter(
      (r) => !allNames.has(normalize(r.productName))
    );
    return [...combinedLocal, ...unique].slice(0, 10);
  } catch {
    // API failed — return local only
    return combinedLocal;
  }
}

export function calculateCaloriesByGrams(
  kcalPer100g: number,
  grams: number
): number {
  if (kcalPer100g <= 0 || grams <= 0) return 0;
  return Math.round((kcalPer100g * grams) / 100);
}
