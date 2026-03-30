import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'fitflow_custom_foods';

export interface CustomFood {
  id: string;
  name: string;
  nameEn: string;
  kcalPer100g: number;
  category: string;
}

interface CustomFoodState {
  foods: CustomFood[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (food: Omit<CustomFood, 'id'>) => Promise<void>;
  update: (id: string, food: Omit<CustomFood, 'id'>) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useCustomFoodStore = create<CustomFoodState>((set, get) => ({
  foods: [],
  loaded: false,

  load: async () => {
    if (get().loaded) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) set({ foods: JSON.parse(raw), loaded: true });
      else set({ loaded: true });
    } catch {
      set({ loaded: true });
    }
  },

  add: async (food) => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const newFood: CustomFood = { ...food, id };
    const next = [...get().foods, newFood];
    set({ foods: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  update: async (id, food) => {
    const next = get().foods.map((f) => (f.id === id ? { ...food, id } : f));
    set({ foods: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  remove: async (id) => {
    const next = get().foods.filter((f) => f.id !== id);
    set({ foods: next });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },
}));
