import { create } from 'zustand';
import { getDatabase } from '../db/database';

// ---------------------------------------------------------------------------
// Badge definitions
// ---------------------------------------------------------------------------

export type BadgeId =
  | 'first_workout'
  | 'first_meal'
  | 'exercises_50'
  | 'exercises_100'
  | 'exercises_500'
  | 'meals_30'
  | 'meals_100'
  | 'streak_7'
  | 'streak_30'
  | 'water_2l'
  | 'water_3l'
  | 'first_weight'
  | 'weight_loss_5'
  | 'cardio_10';

export interface BadgeDef {
  id: BadgeId;
  icon: string;          // MaterialCommunityIcons name
  titleKey: string;      // i18n key
  descKey: string;       // i18n key
  color: string;         // hex
}

export const BADGES: BadgeDef[] = [
  { id: 'first_workout',  icon: 'dumbbell',          titleKey: 'badges.first_workout',  descKey: 'badges.first_workout_desc',  color: '#00475E' },
  { id: 'first_meal',     icon: 'food-apple',        titleKey: 'badges.first_meal',     descKey: 'badges.first_meal_desc',     color: '#286B33' },
  { id: 'first_weight',   icon: 'scale-bathroom',    titleKey: 'badges.first_weight',   descKey: 'badges.first_weight_desc',   color: '#6B4C9A' },
  { id: 'streak_7',       icon: 'fire',              titleKey: 'badges.streak_7',       descKey: 'badges.streak_7_desc',       color: '#E65100' },
  { id: 'streak_30',      icon: 'trophy',            titleKey: 'badges.streak_30',      descKey: 'badges.streak_30_desc',      color: '#F59E0B' },
  { id: 'exercises_50',   icon: 'arm-flex',          titleKey: 'badges.exercises_50',   descKey: 'badges.exercises_50_desc',   color: '#1A5F7A' },
  { id: 'exercises_100',  icon: 'arm-flex-outline',  titleKey: 'badges.exercises_100',  descKey: 'badges.exercises_100_desc',  color: '#00475E' },
  { id: 'exercises_500',  icon: 'shield-star',       titleKey: 'badges.exercises_500',  descKey: 'badges.exercises_500_desc',  color: '#772507' },
  { id: 'meals_30',       icon: 'silverware-fork-knife', titleKey: 'badges.meals_30',   descKey: 'badges.meals_30_desc',       color: '#286B33' },
  { id: 'meals_100',      icon: 'food-variant',      titleKey: 'badges.meals_100',      descKey: 'badges.meals_100_desc',      color: '#1B5E20' },
  { id: 'water_2l',       icon: 'cup-water',         titleKey: 'badges.water_2l',       descKey: 'badges.water_2l_desc',       color: '#0288D1' },
  { id: 'water_3l',       icon: 'water',             titleKey: 'badges.water_3l',       descKey: 'badges.water_3l_desc',       color: '#01579B' },
  { id: 'cardio_10',      icon: 'run-fast',          titleKey: 'badges.cardio_10',      descKey: 'badges.cardio_10_desc',      color: '#E65100' },
  { id: 'weight_loss_5',  icon: 'trending-down',     titleKey: 'badges.weight_loss_5',  descKey: 'badges.weight_loss_5_desc',  color: '#6B4C9A' },
];

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

interface BadgeState {
  earnedIds: BadgeId[];
  loading: boolean;
  evaluate: (userId: number) => Promise<void>;
}

export const useBadgeStore = create<BadgeState>((set) => ({
  earnedIds: [],
  loading: false,

  evaluate: async (userId: number): Promise<void> => {
    set({ loading: true });
    try {
      const db = await getDatabase();
      const earned: BadgeId[] = [];

      // -- exercise count --
      const exCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM entry_items ei
         JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.kind = 'exercise'`,
        [userId]
      );
      const exercises = exCount?.c ?? 0;
      if (exercises >= 1)   earned.push('first_workout');
      if (exercises >= 50)  earned.push('exercises_50');
      if (exercises >= 100) earned.push('exercises_100');
      if (exercises >= 500) earned.push('exercises_500');

      // -- meal count (confirmed) --
      const mealCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM entry_items ei
         JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.kind = 'meal' AND ei.confirmed_at IS NOT NULL`,
        [userId]
      );
      const meals = mealCount?.c ?? 0;
      if (meals >= 1)   earned.push('first_meal');
      if (meals >= 30)  earned.push('meals_30');
      if (meals >= 100) earned.push('meals_100');

      // -- cardio sessions --
      const cardioCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM entry_items ei
         JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.kind = 'exercise' AND ei.name IN ('Caminhada', 'Corrida', 'Walking', 'Running')`,
        [userId]
      );
      if ((cardioCount?.c ?? 0) >= 10) earned.push('cardio_10');

      // -- streak (consecutive days with entries) --
      const days = await db.getAllAsync<{ date: string }>(
        `SELECT DISTINCT date FROM day_entries WHERE user_id = ? ORDER BY date DESC`,
        [userId]
      );
      let maxStreak = 0;
      let currentStreak = 0;
      for (let i = 0; i < days.length; i++) {
        if (i === 0) {
          currentStreak = 1;
        } else {
          const prev = new Date(days[i - 1].date + 'T12:00:00');
          const curr = new Date(days[i].date + 'T12:00:00');
          const diff = (prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24);
          if (Math.round(diff) === 1) {
            currentStreak++;
          } else {
            currentStreak = 1;
          }
        }
        if (currentStreak > maxStreak) maxStreak = currentStreak;
      }
      if (maxStreak >= 7)  earned.push('streak_7');
      if (maxStreak >= 30) earned.push('streak_30');

      // -- water --
      const water2l = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM daily_tracking WHERE user_id = ? AND water_ml >= 2000`,
        [userId]
      );
      if ((water2l?.c ?? 0) >= 1) earned.push('water_2l');

      const water3l = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM daily_tracking WHERE user_id = ? AND water_ml >= 3000`,
        [userId]
      );
      if ((water3l?.c ?? 0) >= 1) earned.push('water_3l');

      // -- body records --
      const bodyCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM body_records WHERE user_id = ?`,
        [userId]
      );
      if ((bodyCount?.c ?? 0) >= 1) earned.push('first_weight');

      // -- weight loss 5kg --
      const weightRange = await db.getFirstAsync<{ maxW: number; minAfterMax: number | null }>(
        `SELECT MAX(weight) as maxW,
          (SELECT MIN(b2.weight) FROM body_records b2
           WHERE b2.user_id = ? AND b2.date >= (
             SELECT b3.date FROM body_records b3 WHERE b3.user_id = ? ORDER BY b3.weight DESC LIMIT 1
           )) as minAfterMax
         FROM body_records WHERE user_id = ?`,
        [userId, userId, userId]
      );
      if (weightRange?.maxW && weightRange?.minAfterMax && (weightRange.maxW - weightRange.minAfterMax) >= 5) {
        earned.push('weight_loss_5');
      }

      set({ earnedIds: earned, loading: false });
    } catch (error) {
      console.error('Badge evaluate error:', error);
      set({ loading: false });
    }
  },
}));
