// ---------------------------------------------------------------------------
// Busca e match de exercícios no catálogo local
// ---------------------------------------------------------------------------
import { LOCAL_EXERCISES, LocalExercise } from '../data/exercises';
import { useCustomExerciseStore, CustomExercise, ExerciseLinkage } from '../stores/customExerciseStore';
import { getExerciseGif } from '../assets/exercises';
import { ImageSourcePropType } from 'react-native';

// Remove acentos e normaliza para minúsculo
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// Pontua a similaridade entre query e target (quanto maior, melhor)
function score(query: string, target: string): number {
  const q = normalize(query);
  const t = normalize(target);
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;

  const words = q.split(/\s+/);
  let pts = 0;
  for (const word of words) {
    if (word.length >= 3 && t.includes(word)) pts += 15;
  }
  return pts;
}

// Retorna o exercício do catálogo que melhor bate com o nome fornecido
// Busca nos nomes pt-BR e en
export function findExerciseMatch(name: string): LocalExercise | null {
  if (!name.trim()) return null;

  let best: LocalExercise | null = null;
  let bestScore = 0;

  for (const ex of LOCAL_EXERCISES) {
    const s = Math.max(score(name, ex.name), score(name, ex.nameEn));
    if (s > bestScore) {
      bestScore = s;
      best = ex;
    }
  }

  // Só retorna se a pontuação for razoável (evita falsos positivos)
  return bestScore >= 15 ? best : null;
}

export type GifResult = {
  gifSource: ImageSourcePropType | null;
  gifUrl: string | null; // URL remota para linkages/custom (fallback)
  matchedName: string | null;
  source: 'linkage' | 'auto' | 'custom' | null;
};

// Resolve o GIF para um exercício: vinculação manual > match automático > custom
export function resolveGifUrl(
  exerciseName: string,
  linkages: ExerciseLinkage[],
  customExercises: CustomExercise[]
): GifResult {
  const key = exerciseName.toLowerCase().trim();

  // 1. Vinculação manual salva pelo usuário (URL remota)
  const linkage = linkages.find((l) => l.exerciseName === key);
  if (linkage) {
    return { gifSource: null, gifUrl: linkage.gifUrl, matchedName: linkage.catalogNameEn, source: 'linkage' };
  }

  // 2. Exercício customizado com gifUrl (URL remota)
  const custom = customExercises.find((e) => normalize(e.name) === normalize(exerciseName) && e.gifUrl);
  if (custom?.gifUrl) {
    return { gifSource: null, gifUrl: custom.gifUrl, matchedName: custom.nameEn, source: 'custom' };
  }

  // 3. Match automático no catálogo (asset local)
  const match = findExerciseMatch(exerciseName);
  if (match?.gifAsset) {
    const localGif = getExerciseGif(match.gifAsset);
    if (localGif) {
      return { gifSource: localGif, gifUrl: null, matchedName: match.nameEn, source: 'auto' };
    }
    // Asset não encontrado no registry — exercício existe mas GIF ainda não foi adicionado
    return { gifSource: null, gifUrl: null, matchedName: match.nameEn, source: 'auto' };
  }

  return { gifSource: null, gifUrl: null, matchedName: null, source: null };
}

// Busca exercícios no catálogo local + customizados para o autocomplete
export interface ExerciseSearchResult {
  name: string;
  nameEn: string;
  muscle: string;
  equipment: string;
  gifUrl: string | null;
  gifAsset: string | null;
  source: 'local' | 'custom';
}

export function searchExercises(query: string): ExerciseSearchResult[] {
  const { exercises: customExercises } = useCustomExerciseStore.getState();

  if (!query.trim()) return [];

  const results: Array<ExerciseSearchResult & { _score: number }> = [];

  // Custom exercises (prioridade)
  for (const ex of customExercises) {
    const s = Math.max(score(query, ex.name), score(query, ex.nameEn));
    if (s >= 15) {
      results.push({ ...ex, gifAsset: null, source: 'custom', _score: s + 10 });
    }
  }

  // Catálogo local
  for (const ex of LOCAL_EXERCISES) {
    const s = Math.max(score(query, ex.name), score(query, ex.nameEn));
    if (s >= 15) {
      results.push({ name: ex.name, nameEn: ex.nameEn, muscle: ex.muscle, equipment: ex.equipment, gifUrl: null, gifAsset: ex.gifAsset, source: 'local', _score: s });
    }
  }

  return results
    .sort((a, b) => b._score - a._score)
    .slice(0, 8)
    .map(({ _score: _, ...rest }) => rest);
}
