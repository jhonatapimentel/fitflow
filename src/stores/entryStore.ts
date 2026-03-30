import { create } from 'zustand';
import { getDatabase, createExerciseGroup, getExerciseGroupsByEntry, getEntryItemsByGroup, deleteExerciseGroup, setEntryItemGroupId, updateExerciseGroup } from '../db/database';
import { DayEntry, EntryItem, ExerciseGroup, GroupType, CardioData, FoodItem } from '../types';
import { getLocalToday } from '../utils/date';

export interface RecentExercise {
  name: string;
  sets: number;
  reps: number;
  load: number;
  machineLoad: number;
}

interface EntryState {
  todayEntry: DayEntry | null;
  todayItems: EntryItem[];
  todayGroups: ExerciseGroup[];
  exerciseNames: string[];
  recentExercises: RecentExercise[];
  loadTodayEntries: (userId: number, type: 'freestyle' | 'workout') => Promise<void>;
  loadEntriesByDate: (userId: number, type: 'freestyle' | 'workout', date: string) => Promise<void>;
  loadExerciseNames: () => Promise<void>;
  loadRecentExercises: (userId: number) => Promise<void>;
  addExercise: (userId: number, data: { name: string; sets?: number; reps?: number; load?: number; machineLoad?: number; notes?: string }) => Promise<void>;
  addCardio: (userId: number, data: CardioData & { calories: number }) => Promise<void>;
  addMeal: (userId: number, data: { name: string; foods?: FoodItem[]; calories?: number; notes?: string }) => Promise<void>;
  createGroup: (userId: number, groupType: GroupType, exerciseNames: string[], restTimerSeconds?: number) => Promise<number | null>;
  updateGroup: (groupId: number, groupType: GroupType, exerciseNames: string[], restTimerSeconds: number, createdAt?: string) => Promise<void>;
  deleteGroup: (groupId: number) => Promise<void>;
  deleteItem: (itemId: number) => Promise<void>;
  updateItem: (itemId: number, data: Partial<EntryItem>) => Promise<void>;
  confirmMeal: (itemId: number) => Promise<void>;
  unconfirmMeal: (itemId: number) => Promise<void>;
  completeDay: (entryId: number) => Promise<void>;
}

function getTodayDate(): string {
  return getLocalToday();
}

/** Parse foods JSON handling both old string[] and new FoodItem[] formats */
function parseFoods(raw: string | null | undefined): FoodItem[] | undefined {
  if (!raw) return undefined;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    // Old format: ["food1", "food2"]
    if (typeof arr[0] === 'string') {
      return arr.map((name: string) => ({ name, calories: 0 }));
    }
    // New format: [{name, calories}]
    return arr;
  } catch {
    return undefined;
  }
}

export const useEntryStore = create<EntryState>((set, get) => ({
  todayEntry: null,
  todayItems: [],
  todayGroups: [],
  exerciseNames: [],
  recentExercises: [],

  loadTodayEntries: async (userId: number, type: 'freestyle' | 'workout'): Promise<void> => {
    try {
      const db = await getDatabase();
      const today = getTodayDate();

      let entry = await db.getFirstAsync<DayEntry>(
        'SELECT * FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [userId, today, type]
      );

      if (!entry) {
        const result = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [userId, today, type, 0]
        );
        entry = {
          id: result.lastInsertRowId,
          userId,
          date: today,
          type,
          completed: false,
        };
      } else {
        entry = { ...entry, completed: !!entry.completed };
      }

      const items = await db.getAllAsync<EntryItem>(
        'SELECT * FROM entry_items WHERE entry_id = ? ORDER BY created_at ASC',
        [entry.id]
      );

      const parsedItems = items.map((item: any) => ({
        ...item,
        createdAt: item.created_at ?? item.createdAt,
        foods: parseFoods(item.foods as string),
        machineLoad: item.machine_load ?? undefined,
        imagePath: item.image_path ?? undefined,
        restTimerSeconds: item.rest_timer_seconds ?? 60,
        groupId: item.group_id ?? undefined,
        weightPerSide: !!(item.weight_per_side),
        isometric: !!(item.isometric),
        confirmedAt: item.confirmed_at ?? undefined,
      }));

      // Load exercise groups
      const rawGroups = await getExerciseGroupsByEntry(entry.id);
      const groups: ExerciseGroup[] = [];
      for (const g of rawGroups) {
        const groupItems = await getEntryItemsByGroup(g.id);
        groups.push({
          id: g.id,
          entryId: g.entry_id,
          groupType: g.group_type,
          restTimerSeconds: g.rest_timer_seconds ?? 60,
          createdAt: g.created_at,
          items: groupItems.map((item: any) => ({
            ...item,
            createdAt: item.created_at ?? item.createdAt,
            foods: parseFoods(item.foods as string),
            machineLoad: item.machine_load ?? undefined,
            imagePath: item.image_path ?? undefined,
            restTimerSeconds: item.rest_timer_seconds ?? 60,
            groupId: item.group_id ?? undefined,
            isometric: !!(item.isometric),
            confirmedAt: item.confirmed_at ?? undefined,
          })),
        });
      }

      set({ todayEntry: entry, todayItems: parsedItems, todayGroups: groups });
    } catch (error) {
      console.error('Load today entries error:', error);
    }
  },

  loadEntriesByDate: async (userId: number, type: 'freestyle' | 'workout', date: string): Promise<void> => {
    try {
      const db = await getDatabase();

      let entry = await db.getFirstAsync<DayEntry>(
        'SELECT * FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [userId, date, type]
      );

      // Only auto-populate from plans on FIRST access (entry doesn't exist yet).
      // If entry already exists (even with 0 items), respect the user's deletions.
      if (!entry) {
        const result = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [userId, date, type, 0]
        );
        entry = {
          id: result.lastInsertRowId,
          userId,
          date,
          type,
          completed: false,
        };

        const entryId = entry.id;
        const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
          new Date(date + 'T12:00:00').getDay()
        ];

        // Helper: build ISO timestamp for a given HH:mm on the target date
        const buildCreatedAt = (scheduledTime?: string | null) => {
          if (scheduledTime) {
            const [h, m] = scheduledTime.split(':').map(Number);
            const d = new Date(date + 'T12:00:00');
            d.setHours(h || 0, m || 0, 0, 0);
            return d.toISOString();
          }
          return new Date(date + 'T12:00:00').toISOString();
        };

        // --- Active workout plan ---
        const activeWorkout = await db.getFirstAsync<{ plan_id: number }>(
          'SELECT plan_id FROM active_plans WHERE user_id = ? AND plan_type = ?',
          [userId, 'workout']
        );
        if (activeWorkout) {
          const exercises = await db.getAllAsync<{ name: string; sets: number; reps: number; load: number | null; day: string | null; group_tag: string | null; scheduled_time: string | null }>(
            'SELECT * FROM plan_exercises WHERE plan_id = ?',
            [activeWorkout.plan_id]
          );
          const todayExercises = exercises.filter((e) => !e.day || e.day === dayOfWeek);

          // Separate grouped vs standalone
          const groupTagMap = new Map<string, typeof todayExercises>();
          const standalone: typeof todayExercises = [];
          for (const ex of todayExercises) {
            if (ex.group_tag) {
              if (!groupTagMap.has(ex.group_tag)) groupTagMap.set(ex.group_tag, []);
              groupTagMap.get(ex.group_tag)!.push(ex);
            } else {
              standalone.push(ex);
            }
          }

          for (const exercise of standalone) {
            await db.runAsync(
              'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [entryId, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, buildCreatedAt(exercise.scheduled_time)]
            );
          }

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
                [entryId, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, groupId, buildCreatedAt(exercise.scheduled_time)]
              );
            }
          }
        }

        // --- Active diet plan ---
        const activeDiet = await db.getFirstAsync<{ plan_id: number }>(
          'SELECT plan_id FROM active_plans WHERE user_id = ? AND plan_type = ?',
          [userId, 'diet']
        );
        if (activeDiet) {
          const meals = await db.getAllAsync<{ name: string; foods: string; calories: number | null; scheduled_time: string | null; day: string | null }>(
            'SELECT * FROM diet_meals WHERE plan_id = ?',
            [activeDiet.plan_id]
          );
          const todayMeals = meals.filter((m) => !m.day || m.day === dayOfWeek);

          for (const meal of todayMeals) {
            await db.runAsync(
              'INSERT INTO entry_items (entry_id, kind, name, foods, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
              [entryId, 'meal', meal.name, meal.foods, meal.calories ?? null, buildCreatedAt(meal.scheduled_time)]
            );
          }
        }
      }

      entry = { ...entry, completed: !!entry.completed };

      const items = await db.getAllAsync<EntryItem>(
        'SELECT * FROM entry_items WHERE entry_id = ? ORDER BY created_at ASC',
        [entry.id]
      );

      const parsedItems = items.map((item: any) => ({
        ...item,
        createdAt: item.created_at ?? item.createdAt,
        foods: parseFoods(item.foods as string),
        machineLoad: item.machine_load ?? undefined,
        imagePath: item.image_path ?? undefined,
        restTimerSeconds: item.rest_timer_seconds ?? 60,
        groupId: item.group_id ?? undefined,
        weightPerSide: !!(item.weight_per_side),
        isometric: !!(item.isometric),
        confirmedAt: item.confirmed_at ?? undefined,
      }));

      // Load exercise groups
      const rawGroups = await getExerciseGroupsByEntry(entry.id);
      const groups: ExerciseGroup[] = [];
      for (const g of rawGroups) {
        const groupItems = await getEntryItemsByGroup(g.id);
        groups.push({
          id: g.id,
          entryId: g.entry_id,
          groupType: g.group_type,
          restTimerSeconds: g.rest_timer_seconds ?? 60,
          createdAt: g.created_at,
          items: groupItems.map((item: any) => ({
            ...item,
            createdAt: item.created_at ?? item.createdAt,
            foods: parseFoods(item.foods as string),
            machineLoad: item.machine_load ?? undefined,
            imagePath: item.image_path ?? undefined,
            restTimerSeconds: item.rest_timer_seconds ?? 60,
            groupId: item.group_id ?? undefined,
            isometric: !!(item.isometric),
            confirmedAt: item.confirmed_at ?? undefined,
          })),
        });
      }

      set({ todayEntry: entry, todayItems: parsedItems, todayGroups: groups });
    } catch (error) {
      console.error('Load entries by date error:', error);
    }
  },

  loadExerciseNames: async (): Promise<void> => {
    try {
      const db = await getDatabase();
      const rows = await db.getAllAsync<{ name: string }>(
        'SELECT name FROM exercises ORDER BY name ASC'
      );
      set({ exerciseNames: rows.map((r) => r.name) });
    } catch (error) {
      console.error('Load exercise names error:', error);
    }
  },

  loadRecentExercises: async (userId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const rows = await db.getAllAsync<{ name: string; sets: number | null; reps: number | null; load: number | null; machine_load: number | null }>(
        `SELECT ei.name, ei.sets, ei.reps, ei.load, ei.machine_load
         FROM entry_items ei
         INNER JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.kind = 'exercise'
         ORDER BY ei.created_at DESC`,
        [userId]
      );
      const seen = new Set<string>();
      const recent: RecentExercise[] = [];
      for (const row of rows) {
        if (seen.has(row.name)) continue;
        seen.add(row.name);
        recent.push({
          name: row.name,
          sets: row.sets ?? 0,
          reps: row.reps ?? 0,
          load: row.load ?? 0,
          machineLoad: row.machine_load ?? 0,
        });
        if (recent.length >= 8) break;
      }
      set({ recentExercises: recent });
    } catch (error) {
      console.error('Load recent exercises error:', error);
    }
  },

  addExercise: async (userId: number, data: { name: string; sets?: number; reps?: number; load?: number; machineLoad?: number; notes?: string; imagePath?: string }): Promise<void> => {
    try {
      const { todayEntry } = get();
      if (!todayEntry) return;

      const db = await getDatabase();
      const now = new Date().toISOString();

      const result = await db.runAsync(
        'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, machine_load, notes, image_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [todayEntry.id, 'exercise', data.name, data.sets ?? null, data.reps ?? null, data.load ?? null, data.machineLoad ?? null, data.notes ?? null, data.imagePath ?? null, now]
      );

      // Save exercise name for autocomplete
      await db.runAsync(
        'INSERT OR IGNORE INTO exercises (name) VALUES (?)',
        [data.name]
      );
      const { exerciseNames } = get();
      if (!exerciseNames.includes(data.name)) {
        set((state) => ({ exerciseNames: [...state.exerciseNames, data.name].sort() }));
      }

      const newItem: EntryItem = {
        id: result.lastInsertRowId,
        entryId: todayEntry.id,
        kind: 'exercise',
        name: data.name,
        sets: data.sets,
        reps: data.reps,
        load: data.load,
        machineLoad: data.machineLoad,
        notes: data.notes,
        imagePath: data.imagePath,
        createdAt: now,
      };

      set((state) => ({ todayItems: [...state.todayItems, newItem] }));
    } catch (error) {
      console.error('Add exercise error:', error);
    }
  },

  addCardio: async (userId: number, data: CardioData & { calories: number }): Promise<void> => {
    try {
      const { todayEntry } = get();
      if (!todayEntry) return;

      const db = await getDatabase();
      const now = new Date().toISOString();
      const name = data.cardioType === 'walking' ? 'Caminhada' : 'Corrida';
      const notesJson = JSON.stringify(data);

      const result = await db.runAsync(
        'INSERT INTO entry_items (entry_id, kind, name, calories, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [todayEntry.id, 'exercise', name, data.calories, notesJson, now]
      );

      const newItem: EntryItem = {
        id: result.lastInsertRowId,
        entryId: todayEntry.id,
        kind: 'exercise',
        name,
        calories: data.calories,
        notes: notesJson,
        createdAt: now,
      };

      set((state) => ({ todayItems: [...state.todayItems, newItem] }));
    } catch (error) {
      console.error('Add cardio error:', error);
    }
  },

  addMeal: async (userId: number, data: { name: string; foods?: FoodItem[]; calories?: number; notes?: string }): Promise<void> => {
    try {
      const { todayEntry } = get();
      if (!todayEntry) return;

      const db = await getDatabase();
      const now = new Date().toISOString();
      const foodsJson = data.foods && data.foods.length > 0 ? JSON.stringify(data.foods) : null;

      const result = await db.runAsync(
        'INSERT INTO entry_items (entry_id, kind, name, foods, calories, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [todayEntry.id, 'meal', data.name, foodsJson, data.calories ?? null, data.notes ?? null, now]
      );

      const newItem: EntryItem = {
        id: result.lastInsertRowId,
        entryId: todayEntry.id,
        kind: 'meal',
        name: data.name,
        foods: data.foods && data.foods.length > 0 ? data.foods : undefined,
        calories: data.calories,
        notes: data.notes,
        createdAt: now,
      };

      set((state) => ({ todayItems: [...state.todayItems, newItem] }));
    } catch (error) {
      console.error('Add meal error:', error);
    }
  },

  createGroup: async (userId: number, groupType: GroupType, names: string[], restTimerSeconds: number = 60): Promise<number | null> => {
    try {
      const { todayEntry } = get();
      if (!todayEntry) return null;

      const db = await getDatabase();
      const groupId = await createExerciseGroup(todayEntry.id, groupType, restTimerSeconds);

      const newItems: EntryItem[] = [];
      for (const name of names) {
        const now = new Date().toISOString();
        const result = await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, group_id, created_at) VALUES (?, ?, ?, ?, ?)',
          [todayEntry.id, 'exercise', name, groupId, now]
        );
        // Save exercise name for autocomplete
        await db.runAsync('INSERT OR IGNORE INTO exercises (name) VALUES (?)', [name]);

        newItems.push({
          id: result.lastInsertRowId,
          entryId: todayEntry.id,
          kind: 'exercise',
          name,
          groupId,
          createdAt: now,
        });
      }

      const newGroup: ExerciseGroup = {
        id: groupId,
        entryId: todayEntry.id,
        groupType,
        restTimerSeconds,
        createdAt: new Date().toISOString(),
        items: newItems,
      };

      set((state) => ({
        todayItems: [...state.todayItems, ...newItems],
        todayGroups: [...state.todayGroups, newGroup],
      }));

      return groupId;
    } catch (error) {
      console.error('Create group error:', error);
      return null;
    }
  },

  updateGroup: async (groupId: number, groupType: GroupType, names: string[], restTimerSeconds: number, createdAt?: string): Promise<void> => {
    try {
      const db = await getDatabase();
      const { todayEntry, todayItems } = get();
      if (!todayEntry) return;

      // Update group metadata
      await updateExerciseGroup(groupId, { group_type: groupType, rest_timer_seconds: restTimerSeconds });

      // Get current items in the group
      const currentItems = todayItems.filter((i) => i.groupId === groupId);

      // Delete old exercise_sets and entry_items for this group
      for (const item of currentItems) {
        await db.runAsync('DELETE FROM exercise_sets WHERE entry_item_id = ?', [item.id]);
      }
      await db.runAsync('DELETE FROM entry_items WHERE group_id = ?', [groupId]);

      // Insert new items
      const newItems: EntryItem[] = [];
      const itemCreatedAt = createdAt ?? new Date().toISOString();
      for (const name of names) {
        const result = await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, group_id, created_at) VALUES (?, ?, ?, ?, ?)',
          [todayEntry.id, 'exercise', name, groupId, itemCreatedAt]
        );
        await db.runAsync('INSERT OR IGNORE INTO exercises (name) VALUES (?)', [name]);
        newItems.push({
          id: result.lastInsertRowId,
          entryId: todayEntry.id,
          kind: 'exercise',
          name,
          groupId,
          createdAt: itemCreatedAt,
        });
      }

      set((state) => ({
        todayItems: [
          ...state.todayItems.filter((i) => i.groupId !== groupId),
          ...newItems,
        ],
        todayGroups: state.todayGroups.map((g) =>
          g.id === groupId
            ? { ...g, groupType, restTimerSeconds, items: newItems }
            : g
        ),
      }));
    } catch (error) {
      console.error('Update group error:', error);
    }
  },

  deleteGroup: async (groupId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      // Delete all items in the group
      await db.runAsync('DELETE FROM entry_items WHERE group_id = ?', [groupId]);
      await deleteExerciseGroup(groupId);

      set((state) => ({
        todayItems: state.todayItems.filter((item) => item.groupId !== groupId),
        todayGroups: state.todayGroups.filter((g) => g.id !== groupId),
      }));
    } catch (error) {
      console.error('Delete group error:', error);
    }
  },

  deleteItem: async (itemId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const { todayItems, todayGroups } = get();
      const item = todayItems.find((i) => i.id === itemId);

      await db.runAsync('DELETE FROM entry_items WHERE id = ?', [itemId]);

      // If the item was in a group, check if the group should be dissolved
      if (item?.groupId) {
        const remainingInGroup = todayItems.filter((i) => i.groupId === item.groupId && i.id !== itemId);
        if (remainingInGroup.length < 2) {
          // Dissolve the group: unlink remaining items and delete group
          for (const remaining of remainingInGroup) {
            await setEntryItemGroupId(remaining.id, null);
          }
          await deleteExerciseGroup(item.groupId);
          set((state) => ({
            todayItems: state.todayItems
              .filter((i) => i.id !== itemId)
              .map((i) => i.groupId === item.groupId ? { ...i, groupId: undefined } : i),
            todayGroups: state.todayGroups.filter((g) => g.id !== item.groupId),
          }));
          return;
        }
      }

      set((state) => ({
        todayItems: state.todayItems.filter((i) => i.id !== itemId),
        todayGroups: state.todayGroups.map((g) =>
          g.items.some((i) => i.id === itemId)
            ? { ...g, items: g.items.filter((i) => i.id !== itemId) }
            : g
        ),
      }));
    } catch (error) {
      console.error('Delete item error:', error);
    }
  },

  updateItem: async (itemId: number, data: Partial<EntryItem>): Promise<void> => {
    try {
      const db = await getDatabase();
      const fields: string[] = [];
      const values: (string | number | null)[] = [];

      if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
      if (data.sets !== undefined) { fields.push('sets = ?'); values.push(data.sets); }
      if (data.reps !== undefined) { fields.push('reps = ?'); values.push(data.reps); }
      if (data.load !== undefined) { fields.push('load = ?'); values.push(data.load); }
      if (data.machineLoad !== undefined) { fields.push('machine_load = ?'); values.push(data.machineLoad); }
      if (data.imagePath !== undefined) { fields.push('image_path = ?'); values.push(data.imagePath); }
      if (data.foods !== undefined) { fields.push('foods = ?'); values.push(JSON.stringify(data.foods)); }
      if (data.calories !== undefined) { fields.push('calories = ?'); values.push(data.calories); }
      if (data.notes !== undefined) { fields.push('notes = ?'); values.push(data.notes); }
      if (data.createdAt !== undefined) { fields.push('created_at = ?'); values.push(data.createdAt); }

      if (fields.length === 0) return;

      values.push(itemId);
      await db.runAsync(`UPDATE entry_items SET ${fields.join(', ')} WHERE id = ?`, values);

      set((state) => ({
        todayItems: state.todayItems.map((item) =>
          item.id === itemId ? { ...item, ...data } : item
        ),
      }));
    } catch (error) {
      console.error('Update item error:', error);
    }
  },

  confirmMeal: async (itemId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const now = new Date().toISOString();
      await db.runAsync('UPDATE entry_items SET confirmed_at = ? WHERE id = ?', [now, itemId]);

      set((state) => ({
        todayItems: state.todayItems.map((item) =>
          item.id === itemId ? { ...item, confirmedAt: now } : item
        ),
      }));
    } catch (error) {
      console.error('Confirm meal error:', error);
    }
  },

  unconfirmMeal: async (itemId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync('UPDATE entry_items SET confirmed_at = NULL WHERE id = ?', [itemId]);

      set((state) => ({
        todayItems: state.todayItems.map((item) =>
          item.id === itemId ? { ...item, confirmedAt: undefined } : item
        ),
      }));
    } catch (error) {
      console.error('Unconfirm meal error:', error);
    }
  },

  completeDay: async (entryId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      await db.runAsync('UPDATE day_entries SET completed = ? WHERE id = ?', [1, entryId]);
      set((state) => ({
        todayEntry: state.todayEntry ? { ...state.todayEntry, completed: true } : null,
      }));
    } catch (error) {
      console.error('Complete day error:', error);
    }
  },
}));
