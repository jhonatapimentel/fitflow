import { create } from 'zustand';
import { getDatabase } from '../db/database';
import { WorkoutPlan, DietPlan, PlanExercise, DietMeal } from '../types';
import { getLocalToday } from '../utils/date';

function safeParseArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return value.split(',').map(s => s.trim()).filter(Boolean);
  }
}

interface WorkoutState {
  presetWorkouts: WorkoutPlan[];
  customWorkouts: WorkoutPlan[];
  presetDiets: DietPlan[];
  customDiets: DietPlan[];
  activeWorkoutId: number | null;
  activeDietId: number | null;
  loadPlans: (userId: number) => Promise<void>;
  loadActivePlans: (userId: number) => Promise<void>;
  activateWorkout: (userId: number, planId: number) => Promise<void>;
  deactivateWorkout: (userId: number) => Promise<void>;
  activateDiet: (userId: number, planId: number) => Promise<void>;
  deactivateDiet: (userId: number) => Promise<void>;
  createWorkout: (userId: number, data: { name: string; days: string[]; exercises: Array<{ name: string; sets: number; reps: number; load?: number; day?: string; groupTag?: string; scheduledTime?: string }> }) => Promise<void>;
  createDiet: (userId: number, data: { name: string; days?: string[]; meals: Array<{ name: string; foods: string[]; calories?: number; scheduledTime?: string; day?: string }> }) => Promise<void>;
  startWorkout: (userId: number, planId: number) => Promise<void>;
  adoptDiet: (userId: number, planId: number) => Promise<void>;
  updateWorkout: (userId: number, planId: number, data: { name: string; days: string[]; exercises: Array<{ name: string; sets: number; reps: number; load?: number; day?: string; groupTag?: string; scheduledTime?: string }> }) => Promise<void>;
  updateDiet: (userId: number, planId: number, data: { name: string; days?: string[]; meals: Array<{ name: string; foods: string[]; calories?: number; scheduledTime?: string; day?: string }> }) => Promise<void>;
  deleteWorkout: (planId: number) => Promise<void>;
  deleteDiet: (planId: number) => Promise<void>;
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  presetWorkouts: [],
  customWorkouts: [],
  presetDiets: [],
  customDiets: [],
  activeWorkoutId: null,
  activeDietId: null,

  loadActivePlans: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const workout = await db.getFirstAsync<{ plan_id: number }>(
        'SELECT plan_id FROM active_plans WHERE user_id = ? AND plan_type = ?',
        [userId, 'workout']
      );
      const diet = await db.getFirstAsync<{ plan_id: number }>(
        'SELECT plan_id FROM active_plans WHERE user_id = ? AND plan_type = ?',
        [userId, 'diet']
      );
      set({
        activeWorkoutId: workout?.plan_id ?? null,
        activeDietId: diet?.plan_id ?? null,
      });
    } catch (error) {
      console.error('Load active plans error:', error);
    }
  },

  activateWorkout: async (userId: number, planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync(
        'INSERT OR REPLACE INTO active_plans (user_id, plan_type, plan_id) VALUES (?, ?, ?)',
        [userId, 'workout', planId]
      );
      set({ activeWorkoutId: planId });
    } catch (error) {
      console.error('Activate workout error:', error);
    }
  },

  deactivateWorkout: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync(
        'DELETE FROM active_plans WHERE user_id = ? AND plan_type = ?',
        [userId, 'workout']
      );
      set({ activeWorkoutId: null });
    } catch (error) {
      console.error('Deactivate workout error:', error);
    }
  },

  activateDiet: async (userId: number, planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync(
        'INSERT OR REPLACE INTO active_plans (user_id, plan_type, plan_id) VALUES (?, ?, ?)',
        [userId, 'diet', planId]
      );
      set({ activeDietId: planId });
    } catch (error) {
      console.error('Activate diet error:', error);
    }
  },

  deactivateDiet: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync(
        'DELETE FROM active_plans WHERE user_id = ? AND plan_type = ?',
        [userId, 'diet']
      );
      set({ activeDietId: null });
    } catch (error) {
      console.error('Deactivate diet error:', error);
    }
  },

  loadPlans: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();

      const workoutPlans = await db.getAllAsync<{ id: number; user_id: number; name: string; days: string; is_preset: number }>(
        'SELECT * FROM workout_plans WHERE user_id = ? OR is_preset = 1',
        [userId]
      );

      const workoutsWithExercises: WorkoutPlan[] = await Promise.all(
        workoutPlans.map(async (plan) => {
          const exercises = await db.getAllAsync<{ id: number; plan_id: number; name: string; sets: number; reps: number; load: number | null; day: string | null; group_tag: string | null; scheduled_time: string | null }>(
            'SELECT * FROM plan_exercises WHERE plan_id = ?',
            [plan.id]
          );
          return {
            id: plan.id,
            userId: plan.user_id,
            name: plan.name,
            days: safeParseArray(plan.days),
            isPreset: !!plan.is_preset,
            exercises: exercises.map(e => ({ id: e.id, planId: e.plan_id, name: e.name, sets: e.sets, reps: e.reps, load: e.load ?? undefined, day: e.day ?? undefined, groupTag: e.group_tag ?? undefined, scheduledTime: e.scheduled_time ?? undefined })),
          };
        })
      );

      const dietPlans = await db.getAllAsync<{ id: number; user_id: number; name: string; total_calories: number; is_preset: number; days: string | null }>(
        'SELECT * FROM diet_plans WHERE user_id = ? OR is_preset = 1',
        [userId]
      );

      const dietsWithMeals: DietPlan[] = await Promise.all(
        dietPlans.map(async (plan) => {
          const meals = await db.getAllAsync<{ id: number; plan_id: number; name: string; foods: string; calories: number | null; scheduled_time: string | null; day: string | null }>(
            'SELECT * FROM diet_meals WHERE plan_id = ?',
            [plan.id]
          );
          return {
            id: plan.id,
            userId: plan.user_id,
            name: plan.name,
            days: plan.days ? safeParseArray(plan.days) : undefined,
            totalCalories: plan.total_calories,
            isPreset: !!plan.is_preset,
            meals: meals.map(m => ({ id: m.id, planId: m.plan_id, name: m.name, foods: safeParseArray(m.foods), calories: m.calories ?? undefined, scheduledTime: m.scheduled_time ?? undefined, day: m.day ?? undefined })),
          };
        })
      );

      set({
        presetWorkouts: workoutsWithExercises.filter((w) => w.isPreset),
        customWorkouts: workoutsWithExercises.filter((w) => !w.isPreset),
        presetDiets: dietsWithMeals.filter((d) => d.isPreset),
        customDiets: dietsWithMeals.filter((d) => !d.isPreset),
      });
    } catch (error) {
      console.error('Load plans error:', error);
    }
  },

  createWorkout: async (userId: number, data: { name: string; days: string[]; exercises: Array<{ name: string; sets: number; reps: number; load?: number; day?: string; groupTag?: string; scheduledTime?: string }> }): Promise<void> => {
    try {
      const db = await getDatabase();

      const result = await db.runAsync(
        'INSERT INTO workout_plans (user_id, name, days, is_preset) VALUES (?, ?, ?, ?)',
        [userId, data.name, JSON.stringify(data.days), 0]
      );

      const planId = result.lastInsertRowId;
      const exercises: PlanExercise[] = [];

      for (const exercise of data.exercises) {
        const exResult = await db.runAsync(
          'INSERT INTO plan_exercises (plan_id, name, sets, reps, load, day, group_tag, scheduled_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [planId, exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, exercise.day ?? null, exercise.groupTag ?? null, exercise.scheduledTime ?? null]
        );
        exercises.push({
          id: exResult.lastInsertRowId,
          planId,
          name: exercise.name,
          sets: exercise.sets,
          reps: exercise.reps,
          load: exercise.load,
          day: exercise.day,
          groupTag: exercise.groupTag,
          scheduledTime: exercise.scheduledTime,
        });
      }

      const newPlan: WorkoutPlan = {
        id: planId,
        userId,
        name: data.name,
        days: data.days,
        exercises,
        isPreset: false,
      };

      set((state) => ({ customWorkouts: [...state.customWorkouts, newPlan] }));
    } catch (error) {
      console.error('Create workout error:', error);
    }
  },

  createDiet: async (userId: number, data: { name: string; days?: string[]; meals: Array<{ name: string; foods: string[]; calories?: number; scheduledTime?: string; day?: string }> }): Promise<void> => {
    try {
      const db = await getDatabase();
      const totalCalories = data.meals.reduce((sum, meal) => sum + (meal.calories ?? 0), 0);

      const result = await db.runAsync(
        'INSERT INTO diet_plans (user_id, name, total_calories, is_preset, days) VALUES (?, ?, ?, ?, ?)',
        [userId, data.name, totalCalories, 0, data.days ? JSON.stringify(data.days) : null]
      );

      const planId = result.lastInsertRowId;
      const meals: DietMeal[] = [];

      for (const meal of data.meals) {
        const mealResult = await db.runAsync(
          'INSERT INTO diet_meals (plan_id, name, foods, calories, scheduled_time, day) VALUES (?, ?, ?, ?, ?, ?)',
          [planId, meal.name, JSON.stringify(meal.foods), meal.calories ?? null, meal.scheduledTime ?? null, meal.day ?? null]
        );
        meals.push({
          id: mealResult.lastInsertRowId,
          planId,
          name: meal.name,
          foods: meal.foods,
          calories: meal.calories,
          scheduledTime: meal.scheduledTime,
          day: meal.day,
        });
      }

      const newPlan: DietPlan = {
        id: planId,
        userId,
        name: data.name,
        days: data.days,
        meals,
        totalCalories,
        isPreset: false,
      };

      set((state) => ({ customDiets: [...state.customDiets, newPlan] }));
    } catch (error) {
      console.error('Create diet error:', error);
    }
  },

  startWorkout: async (userId: number, planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getLocalToday();
      const todayDay = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()];

      // Activate this plan
      await get().activateWorkout(userId, planId);
      const { presetWorkouts, customWorkouts } = get();
      const allWorkouts = [...presetWorkouts, ...customWorkouts];
      const plan = allWorkouts.find((w) => w.id === planId);

      if (!plan) return;

      // Use existing freestyle entry for today, or create one
      let entry = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [userId, today, 'freestyle']
      );

      if (!entry) {
        const entryResult = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [userId, today, 'freestyle', 0]
        );
        entry = { id: entryResult.lastInsertRowId };
      }

      const entryId = entry.id;

      // Filter exercises for today (or all if no day-specific data)
      const todayExercises = plan.exercises.filter((e) => !e.day || e.day === todayDay);

      // Group exercises by groupTag
      const groupTagMap = new Map<string, typeof todayExercises>();
      const standalone: typeof todayExercises = [];

      for (const ex of todayExercises) {
        if (ex.groupTag) {
          if (!groupTagMap.has(ex.groupTag)) groupTagMap.set(ex.groupTag, []);
          groupTagMap.get(ex.groupTag)!.push(ex);
        } else {
          standalone.push(ex);
        }
      }

      // Helper: build created_at from scheduledTime in local timezone, or use now
      const buildCreatedAt = (scheduledTime?: string) => {
        if (scheduledTime) {
          // Parse HH:mm and create a local Date for today
          const [h, m] = scheduledTime.split(':').map(Number);
          const d = new Date();
          d.setHours(h || 0, m || 0, 0, 0);
          return d.toISOString();
        }
        return new Date().toISOString();
      };

      // Insert standalone exercises
      for (const exercise of standalone) {
        await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [entryId, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, buildCreatedAt(exercise.scheduledTime)]
        );
      }

      // Insert grouped exercises with exercise_groups
      for (const [, groupExercises] of groupTagMap) {
        const groupType = groupExercises.length >= 3 ? 'triset' : 'biset';
        const groupResult = await db.runAsync(
          'INSERT INTO exercise_groups (entry_id, group_type, rest_timer_seconds) VALUES (?, ?, ?)',
          [entryId, groupType, 60]
        );
        const groupId = groupResult.lastInsertRowId;

        for (const exercise of groupExercises) {
          await db.runAsync(
            'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, group_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [entryId, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, groupId, buildCreatedAt(exercise.scheduledTime)]
          );
        }
      }
    } catch (error) {
      console.error('Start workout error:', error);
    }
  },

  adoptDiet: async (userId: number, planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getLocalToday();
      const todayDay = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()];

      // Activate this plan
      await get().activateDiet(userId, planId);
      const { presetDiets, customDiets } = get();
      const allDiets = [...presetDiets, ...customDiets];
      const plan = allDiets.find((d) => d.id === planId);

      if (!plan) return;

      // Use existing freestyle entry or create one
      let entry = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [userId, today, 'freestyle']
      );

      if (!entry) {
        const entryResult = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [userId, today, 'freestyle', 0]
        );
        entry = { id: entryResult.lastInsertRowId };
      }

      const entryId = entry.id;

      // Filter meals for today (or all if no day-specific data)
      const todayMeals = plan.meals.filter((m) => !m.day || m.day === todayDay);

      for (const meal of todayMeals) {
        let createdAt = new Date().toISOString();
        if (meal.scheduledTime) {
          const [h, m] = meal.scheduledTime.split(':').map(Number);
          const d = new Date();
          d.setHours(h || 0, m || 0, 0, 0);
          createdAt = d.toISOString();
        }

        await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, foods, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [entryId, 'meal', meal.name, JSON.stringify(meal.foods), meal.calories ?? null, createdAt]
        );
      }
    } catch (error) {
      console.error('Adopt diet error:', error);
    }
  },

  updateWorkout: async (userId: number, planId: number, data: { name: string; days: string[]; exercises: Array<{ name: string; sets: number; reps: number; load?: number; day?: string; groupTag?: string; scheduledTime?: string }> }): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync('UPDATE workout_plans SET name = ?, days = ? WHERE id = ?', [data.name, JSON.stringify(data.days), planId]);
      // Delete old exercises and re-insert
      await db.runAsync('DELETE FROM plan_exercises WHERE plan_id = ?', [planId]);

      const exercises: PlanExercise[] = [];
      for (const exercise of data.exercises) {
        const exResult = await db.runAsync(
          'INSERT INTO plan_exercises (plan_id, name, sets, reps, load, day, group_tag, scheduled_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [planId, exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, exercise.day ?? null, exercise.groupTag ?? null, exercise.scheduledTime ?? null]
        );
        exercises.push({
          id: exResult.lastInsertRowId, planId, name: exercise.name, sets: exercise.sets,
          reps: exercise.reps, load: exercise.load, day: exercise.day,
          groupTag: exercise.groupTag, scheduledTime: exercise.scheduledTime,
        });
      }

      const updatedPlan: WorkoutPlan = { id: planId, userId, name: data.name, days: data.days, exercises, isPreset: false };
      set((state) => ({
        customWorkouts: state.customWorkouts.map((w) => (w.id === planId ? updatedPlan : w)),
      }));

      // Sync today's unconfirmed items if this is the active plan
      const { activeWorkoutId } = get();
      if (activeWorkoutId === planId) {
        const today = getLocalToday();
        const entry = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
          [userId, today, 'freestyle']
        );
        if (entry) {
          const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(today + 'T12:00:00').getDay()];

          // Delete unconfirmed exercise items (not meals) that have no confirmed_at
          // Also delete their exercise_sets and orphaned groups
          const unconfirmedExercises = await db.getAllAsync<{ id: number; group_id: number | null }>(
            `SELECT id, group_id FROM entry_items WHERE entry_id = ? AND kind = 'exercise' AND confirmed_at IS NULL`,
            [entry.id]
          );

          // Collect group IDs to check
          const groupIdsToCheck = new Set<number>();
          for (const item of unconfirmedExercises) {
            if (item.group_id) groupIdsToCheck.add(item.group_id);
          }

          // For groups, only delete if ALL items in the group are unconfirmed
          const groupsToDelete = new Set<number>();
          for (const gid of groupIdsToCheck) {
            const confirmedInGroup = await db.getFirstAsync<{ count: number }>(
              'SELECT COUNT(*) as count FROM entry_items WHERE group_id = ? AND confirmed_at IS NOT NULL',
              [gid]
            );
            if ((confirmedInGroup?.count ?? 0) === 0) {
              groupsToDelete.add(gid);
            }
          }

          for (const item of unconfirmedExercises) {
            // Skip items in groups that have confirmed items
            if (item.group_id && !groupsToDelete.has(item.group_id)) continue;
            await db.runAsync('DELETE FROM exercise_sets WHERE entry_item_id = ?', [item.id]);
            await db.runAsync('DELETE FROM entry_items WHERE id = ?', [item.id]);
          }

          for (const gid of groupsToDelete) {
            await db.runAsync('DELETE FROM exercise_groups WHERE id = ?', [gid]);
          }

          // Re-insert from updated plan for today
          const todayExercises = data.exercises.filter((e) => !e.day || e.day === dayOfWeek);

          const buildCreatedAt = (scheduledTime?: string | null) => {
            if (scheduledTime) {
              const [h, m] = scheduledTime.split(':').map(Number);
              const d = new Date(today + 'T12:00:00');
              d.setHours(h || 0, m || 0, 0, 0);
              return d.toISOString();
            }
            return new Date(today + 'T12:00:00').toISOString();
          };

          const groupTagMap = new Map<string, typeof todayExercises>();
          const standalone: typeof todayExercises = [];
          for (const ex of todayExercises) {
            if (ex.groupTag) {
              if (!groupTagMap.has(ex.groupTag)) groupTagMap.set(ex.groupTag, []);
              groupTagMap.get(ex.groupTag)!.push(ex);
            } else {
              standalone.push(ex);
            }
          }

          for (const exercise of standalone) {
            await db.runAsync(
              'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [entry.id, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, buildCreatedAt(exercise.scheduledTime)]
            );
          }

          for (const [, groupExercises] of groupTagMap) {
            const groupType = groupExercises.length >= 3 ? 'triset' : 'biset';
            const groupResult = await db.runAsync(
              'INSERT INTO exercise_groups (entry_id, group_type, rest_timer_seconds) VALUES (?, ?, ?)',
              [entry.id, groupType, 60]
            );
            const newGroupId = groupResult.lastInsertRowId;
            for (const exercise of groupExercises) {
              await db.runAsync(
                'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, group_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [entry.id, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, newGroupId, buildCreatedAt(exercise.scheduledTime)]
              );
            }
          }
        }
      }
    } catch (error) {
      console.error('Update workout error:', error);
    }
  },

  updateDiet: async (userId: number, planId: number, data: { name: string; days?: string[]; meals: Array<{ name: string; foods: string[]; calories?: number; scheduledTime?: string; day?: string }> }): Promise<void> => {
    try {
      const db = await getDatabase();
      const totalCalories = data.meals.reduce((sum, meal) => sum + (meal.calories ?? 0), 0);
      await db.runAsync('UPDATE diet_plans SET name = ?, total_calories = ?, days = ? WHERE id = ?', [data.name, totalCalories, data.days ? JSON.stringify(data.days) : null, planId]);
      // Delete old meals and re-insert
      await db.runAsync('DELETE FROM diet_meals WHERE plan_id = ?', [planId]);

      const meals: DietMeal[] = [];
      for (const meal of data.meals) {
        const mealResult = await db.runAsync(
          'INSERT INTO diet_meals (plan_id, name, foods, calories, scheduled_time, day) VALUES (?, ?, ?, ?, ?, ?)',
          [planId, meal.name, JSON.stringify(meal.foods), meal.calories ?? null, meal.scheduledTime ?? null, meal.day ?? null]
        );
        meals.push({
          id: mealResult.lastInsertRowId, planId, name: meal.name, foods: meal.foods,
          calories: meal.calories, scheduledTime: meal.scheduledTime, day: meal.day,
        });
      }

      const updatedPlan: DietPlan = { id: planId, userId, name: data.name, days: data.days, meals, totalCalories, isPreset: false };
      set((state) => ({
        customDiets: state.customDiets.map((d) => (d.id === planId ? updatedPlan : d)),
      }));

      // Sync today's unconfirmed meals if this is the active diet
      const { activeDietId } = get();
      if (activeDietId === planId) {
        const today = getLocalToday();
        const entry = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
          [userId, today, 'freestyle']
        );
        if (entry) {
          const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(today + 'T12:00:00').getDay()];

          // Delete unconfirmed meal items
          await db.runAsync(
            `DELETE FROM entry_items WHERE entry_id = ? AND kind = 'meal' AND confirmed_at IS NULL`,
            [entry.id]
          );

          // Re-insert from updated plan for today
          const todayMeals = data.meals.filter((m) => !m.day || m.day === dayOfWeek);

          const buildCreatedAt = (scheduledTime?: string | null) => {
            if (scheduledTime) {
              const [h, m] = scheduledTime.split(':').map(Number);
              const d = new Date(today + 'T12:00:00');
              d.setHours(h || 0, m || 0, 0, 0);
              return d.toISOString();
            }
            return new Date(today + 'T12:00:00').toISOString();
          };

          for (const meal of todayMeals) {
            await db.runAsync(
              'INSERT INTO entry_items (entry_id, kind, name, foods, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
              [entry.id, 'meal', meal.name, JSON.stringify(meal.foods), meal.calories ?? null, buildCreatedAt(meal.scheduledTime)]
            );
          }
        }
      }
    } catch (error) {
      console.error('Update diet error:', error);
    }
  },

  deleteWorkout: async (planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM plan_exercises WHERE plan_id = ?', [planId]);
      await db.runAsync('DELETE FROM workout_plans WHERE id = ?', [planId]);
      await db.runAsync("DELETE FROM active_plans WHERE plan_id = ? AND plan_type = 'workout'", [planId]);
      const { activeWorkoutId } = get();
      set((state) => ({
        customWorkouts: state.customWorkouts.filter((w) => w.id !== planId),
        presetWorkouts: state.presetWorkouts.filter((w) => w.id !== planId),
        activeWorkoutId: activeWorkoutId === planId ? null : activeWorkoutId,
      }));
    } catch (error) {
      console.error('Delete workout error:', error);
    }
  },

  deleteDiet: async (planId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM diet_meals WHERE plan_id = ?', [planId]);
      await db.runAsync('DELETE FROM diet_plans WHERE id = ?', [planId]);
      await db.runAsync("DELETE FROM active_plans WHERE plan_id = ? AND plan_type = 'diet'", [planId]);
      const { activeDietId } = get();
      set((state) => ({
        customDiets: state.customDiets.filter((d) => d.id !== planId),
        presetDiets: state.presetDiets.filter((d) => d.id !== planId),
        activeDietId: activeDietId === planId ? null : activeDietId,
      }));
    } catch (error) {
      console.error('Delete diet error:', error);
    }
  },
}));
