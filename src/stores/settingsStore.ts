import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark' | 'system';
export type DietReminderMinutes = 0 | 10 | 20 | 30;

const STORAGE_KEY = 'fitflow_settings';

interface SettingsState {
  themeMode: ThemeMode;
  vibrationEnabled: boolean;
  dietReminderMinutes: DietReminderMinutes;
  loaded: boolean;
  loadSettings: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setVibrationEnabled: (enabled: boolean) => Promise<void>;
  setDietReminderMinutes: (minutes: DietReminderMinutes) => Promise<void>;
}

async function persist(state: { themeMode: ThemeMode; vibrationEnabled: boolean; dietReminderMinutes: DietReminderMinutes }) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  themeMode: 'system',
  vibrationEnabled: true,
  dietReminderMinutes: 0,
  loaded: false,

  loadSettings: async (): Promise<void> => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        set({
          themeMode: parsed.themeMode ?? 'system',
          vibrationEnabled: parsed.vibrationEnabled ?? true,
          dietReminderMinutes: parsed.dietReminderMinutes ?? 0,
          loaded: true,
        });
      } else {
        set({ loaded: true });
      }
    } catch (error) {
      console.error('Load settings error:', error);
      set({ loaded: true });
    }
  },

  setThemeMode: async (mode: ThemeMode): Promise<void> => {
    set({ themeMode: mode });
    const { vibrationEnabled, dietReminderMinutes } = get();
    await persist({ themeMode: mode, vibrationEnabled, dietReminderMinutes });
  },

  setVibrationEnabled: async (enabled: boolean): Promise<void> => {
    set({ vibrationEnabled: enabled });
    const { themeMode, dietReminderMinutes } = get();
    await persist({ themeMode, vibrationEnabled: enabled, dietReminderMinutes });
  },

  setDietReminderMinutes: async (minutes: DietReminderMinutes): Promise<void> => {
    set({ dietReminderMinutes: minutes });
    const { themeMode, vibrationEnabled } = get();
    await persist({ themeMode, vibrationEnabled, dietReminderMinutes: minutes });
  },
}));
