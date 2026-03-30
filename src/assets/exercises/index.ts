// ---------------------------------------------------------------------------
// Registry de GIFs de exercícios bundled localmente.
//
// Para adicionar um novo GIF:
//   1. Coloque o arquivo .gif nesta pasta com nome kebab-case
//      (ex: barbell-bench-press.gif)
//   2. Adicione a entrada no mapa abaixo
//
// O nome da chave deve bater com o campo `gifAsset` em exercises.ts
// (que é o nameEn convertido para kebab-case).
// ---------------------------------------------------------------------------
import { ImageSourcePropType } from 'react-native';

const exerciseGifs: Record<string, ImageSourcePropType> = {
  // Adicione aqui conforme for baixando os GIFs:
  // 'barbell-bench-press': require('./barbell-bench-press.gif'),
  // 'push-up': require('./push-up.gif'),
  // 'barbell-squat': require('./barbell-squat.gif'),
};

export function getExerciseGif(gifAsset: string | null): ImageSourcePropType | null {
  if (!gifAsset) return null;
  return exerciseGifs[gifAsset] ?? null;
}

export default exerciseGifs;
