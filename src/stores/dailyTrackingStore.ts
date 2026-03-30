import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase } from '../db/database';
import { getLocalToday } from '../utils/date';

const CALORIE_GOAL_KEY = 'fitflow_calorie_goal';
const DEFAULT_CALORIE_GOAL = 2000;

interface DailyTrackingState {
  todayWater: number;
  todayCalories: number;
  todayCaloriesBurned: number;
  todayCaloriesConsumed: number;
  calorieGoal: number;
  loadToday: (userId: number, date?: string) => Promise<void>;
  addWater: (userId: number, ml: number) => Promise<void>;
  setCalories: (userId: number, kcal: number) => Promise<void>;
  loadCalorieGoal: () => Promise<void>;
  setCalorieGoal: (goal: number) => Promise<void>;
}

function getToday(): string {
  return getLocalToday();
}

export const useDailyTrackingStore = create<DailyTrackingState>((set) => ({
  todayWater: 0,
  todayCalories: 0,
  todayCaloriesBurned: 0,
  todayCaloriesConsumed: 0,
  calorieGoal: DEFAULT_CALORIE_GOAL,

  loadToday: async (userId: number, date?: string): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = date ?? getToday();
      const row = await db.getFirstAsync<{ water_ml: number; calories: number }>(
        'SELECT water_ml, calories FROM daily_tracking WHERE user_id = ? AND date = ?',
        [userId, today]
      );

      // Calories burned (exercises)
      const burned = await db.getFirstAsync<{ total: number }>(
        `SELECT COALESCE(SUM(ei.calories), 0) as total
         FROM entry_items ei
         INNER JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND de.date = ?
           AND ei.kind = 'exercise' AND ei.calories IS NOT NULL`,
        [userId, today]
      );

      // Calories consumed (only confirmed meals)
      const consumed = await db.getFirstAsync<{ total: number }>(
        `SELECT COALESCE(SUM(ei.calories), 0) as total
         FROM entry_items ei
         INNER JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND de.date = ?
           AND ei.kind = 'meal' AND ei.calories IS NOT NULL AND ei.confirmed_at IS NOT NULL`,
        [userId, today]
      );

      const burnedVal = Math.round(burned?.total ?? 0);
      const consumedVal = Math.round(consumed?.total ?? 0);
      const manualCalories = row?.calories ?? 0;

      set({
        todayWater: row?.water_ml ?? 0,
        todayCaloriesBurned: burnedVal,
        todayCaloriesConsumed: consumedVal,
        todayCalories: Math.round(manualCalories + burnedVal + consumedVal),
      });
    } catch (error) {
      console.error('Load daily tracking error:', error);
    }
  },

  addWater: async (userId: number, ml: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getToday();
      await db.runAsync(
        `INSERT INTO daily_tracking (user_id, date, water_ml, calories)
         VALUES (?, ?, ?, 0)
         ON CONFLICT(user_id, date) DO UPDATE SET water_ml = water_ml + ?`,
        [userId, today, ml, ml]
      );
      set((state) => ({ todayWater: state.todayWater + ml }));
    } catch (error) {
      console.error('Add water error:', error);
    }
  },

  setCalories: async (userId: number, kcal: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getToday();
      await db.runAsync(
        `INSERT INTO daily_tracking (user_id, date, water_ml, calories)
         VALUES (?, ?, 0, ?)
         ON CONFLICT(user_id, date) DO UPDATE SET calories = ?`,
        [userId, today, kcal, kcal]
      );
      set({ todayCalories: kcal });
    } catch (error) {
      console.error('Set calories error:', error);
    }
  },

  loadCalorieGoal: async (): Promise<void> => {
    try {
      const saved = await AsyncStorage.getItem(CALORIE_GOAL_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed > 0) {
          set({ calorieGoal: parsed });
        }
      }
    } catch (error) {
      console.error('Load calorie goal error:', error);
    }
  },

  setCalorieGoal: async (goal: number): Promise<void> => {
    try {
      await AsyncStorage.setItem(CALORIE_GOAL_KEY, String(goal));
      set({ calorieGoal: goal });
    } catch (error) {
      console.error('Set calorie goal error:', error);
    }
  },
}));
