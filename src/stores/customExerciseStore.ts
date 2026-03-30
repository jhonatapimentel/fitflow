import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'fitflow_custom_exercises';
const LINKAGE_KEY = 'fitflow_exercise_linkages';

export interface CustomExercise {
  id: string;
  name: string;        // pt-BR
  nameEn: string;
  muscle: string;
  equipment: string;
  gifUrl: string | null;
}

// Vincula um nome de exercício do usuário a um exercício do catálogo (pelo nameEn)
export interface ExerciseLinkage {
  exerciseName: string;   // nome exato do usuário (lowercase trimmed)
  catalogNameEn: string;  // nameEn do exercício no catálogo
  gifUrl: string | null;
}

interface CustomExerciseState {
  exercises: CustomExercise[];
  linkages: ExerciseLinkage[];
  loaded: boolean;

  load: () => Promise<void>;
  add: (exercise: Omit<CustomExercise, 'id'>) => Promise<void>;
  update: (id: string, exercise: Omit<CustomExercise, 'id'>) => Promise<void>;
  remove: (id: string) => Promise<void>;

  // Vinculação de exercícios existentes ao catálogo
  addLinkage: (linkage: ExerciseLinkage) => Promise<void>;
  removeLinkage: (exerciseName: string) => Promise<void>;
  getLinkage: (exerciseName: string) => ExerciseLinkage | undefined;
}

export const useCustomExerciseStore = create<CustomExerciseState>((set, get) => ({
  exercises: [],
  linkages: [],
  loaded: false,

  load: async () => {
    if (get().loaded) return;
    try {
      const [rawExercises, rawLinkages] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(LINKAGE_KEY),
      ]);
      set({
        exercises: rawExercises ? JSON.parse(rawExercises) : [],
        linkages: rawLinkages ? JSON.parse(rawLinkages) : [],
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },

  add: async (exercise) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const newExercise: CustomExercise = { ...exercise, id };
    const next = [...get().exercises, newExercise];
    set({ exercises: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  update: async (id, exercise) => {
    const next = get().exercises.map((e) => (e.id === id ? { ...exercise, id } : e));
    set({ exercises: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  remove: async (id) => {
    const next = get().exercises.filter((e) => e.id !== id);
    set({ exercises: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  addLinkage: async (linkage) => {
    const normalized = { ...linkage, exerciseName: linkage.exerciseName.toLowerCase().trim() };
    const next = [
      ...get().linkages.filter((l) => l.exerciseName !== normalized.exerciseName),
      normalized,
    ];
    set({ linkages: next });
    await AsyncStorage.setItem(LINKAGE_KEY, JSON.stringify(next));
  },

  removeLinkage: async (exerciseName) => {
    const key = exerciseName.toLowerCase().trim();
    const next = get().linkages.filter((l) => l.exerciseName !== key);
    set({ linkages: next });
    await AsyncStorage.setItem(LINKAGE_KEY, JSON.stringify(next));
  },

  getLinkage: (exerciseName) => {
    const key = exerciseName.toLowerCase().trim();
    return get().linkages.find((l) => l.exerciseName === key);
  },
}));
