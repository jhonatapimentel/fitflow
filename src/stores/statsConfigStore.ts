import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type StatKey = 'weight' | 'bmi' | 'calories' | 'water' | 'bodyFat';

const STORAGE_KEY = 'fitflow_stats_config';
const DEFAULT_STATS: StatKey[] = ['weight', 'bmi', 'calories', 'water'];

interface StatsConfigState {
  visibleStats: StatKey[];
  loadConfig: () => Promise<void>;
  setVisibleStats: (stats: StatKey[]) => Promise<void>;
}

export const ALL_STATS: { key: StatKey; icon: string; labelKey: string }[] = [
  { key: 'weight', icon: 'scale-bathroom', labelKey: 'home.statWeight' },
  { key: 'bmi', icon: 'human', labelKey: 'home.statBmi' },
  { key: 'calories', icon: 'fire', labelKey: 'home.statCalories' },
  { key: 'water', icon: 'water', labelKey: 'home.statWater' },
  { key: 'bodyFat', icon: 'percent', labelKey: 'home.statBodyFat' },
];

export const useStatsConfigStore = create<StatsConfigState>((set) => ({
  visibleStats: DEFAULT_STATS,

  loadConfig: async (): Promise<void> => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) {
          const validKeys = ALL_STATS.map((s) => s.key);
          const filtered = parsed.filter((k) => validKeys.includes(k as StatKey)) as StatKey[];
          if (filtered.length > 0) {
            set({ visibleStats: filtered });
          }
        }
      }
    } catch (error) {
      console.error('Load stats config error:', error);
    }
  },

  setVisibleStats: async (stats: StatKey[]): Promise<void> => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
      set({ visibleStats: stats });
    } catch (error) {
      console.error('Save stats config error:', error);
    }
  },
}));
