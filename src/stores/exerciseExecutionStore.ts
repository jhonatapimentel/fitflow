import { create } from 'zustand';
import { getDatabase } from '../db/database';
import {
  getExerciseSetsByItem,
  createExerciseSet,
  updateExerciseSet,
  deleteExerciseSet,
  getExerciseHistory,
  updateEntryItem,
  getExerciseWeightPerSide,
  setExerciseWeightPerSide,
  setEntryItemWeightPerSide,
} from '../db/database';
import { EntryItem, ExerciseSet, ExerciseHistory } from '../types';
import { estimateCaloriesFromSets, estimateIsometricCaloriesFromSets, CalorieEstimate } from '../utils/calories';

interface ExerciseExecutionState {
  currentItem: EntryItem | null;
  sets: ExerciseSet[];
  restTimerSeconds: number;
  notes: string;
  weightPerSide: boolean;
  machineLoad: number;
  bodyweightMode: boolean;
  isometricMode: boolean;
  hasNewCompletions: boolean;

  // Timer
  timerActive: boolean;
  timerRemaining: number;

  // History
  history: ExerciseHistory[];

  // Actions
  loadExercise: (entryItemId: number) => Promise<void>;
  loadHistory: (exerciseName: string, userId: number) => Promise<void>;

  addSet: () => Promise<void>;
  removeSet: (setId: number) => Promise<void>;
  updateSet: (setId: number, fields: { reps?: number; weight?: number }) => void;
  completeSet: (setId: number) => Promise<void>;
  uncompleteSet: (setId: number) => Promise<void>;

  toggleWeightPerSide: () => Promise<void>;
  setMachineLoad: (value: number) => void;
  toggleBodyweightMode: () => void;
  toggleIsometricMode: () => void;

  setRestTimer: (seconds: number) => void;
  tickTimer: () => void;
  startTimer: () => void;
  stopTimer: () => void;

  saveNotes: (notes: string) => Promise<void>;
  saveAllSets: (bodyWeight?: number) => Promise<void>;

  getTotalVolume: () => number;
  getEffectiveVolume: (bodyWeight?: number) => number;
  getCompletedCount: () => number;
  getCalorieEstimate: (bodyWeight: number) => CalorieEstimate;

  cleanup: () => void;
}

export const useExerciseExecutionStore = create<ExerciseExecutionState>((set, get) => ({
  currentItem: null,
  sets: [],
  restTimerSeconds: 60,
  notes: '',
  weightPerSide: false,
  machineLoad: 0,
  bodyweightMode: false,
  isometricMode: false,
  hasNewCompletions: false,
  timerActive: false,
  timerRemaining: 0,
  history: [],

  loadExercise: async (entryItemId: number): Promise<void> => {
    try {
      const db = await getDatabase();
      const item = await db.getFirstAsync<any>(
        'SELECT * FROM entry_items WHERE id = ?',
        [entryItemId]
      );
      if (!item) return;

      const parsedItem: EntryItem = {
        id: item.id,
        entryId: item.entry_id,
        kind: item.kind,
        name: item.name,
        sets: item.sets,
        reps: item.reps,
        load: item.load,
        machineLoad: item.machine_load,
        notes: item.notes,
        imagePath: item.image_path,
        restTimerSeconds: item.rest_timer_seconds ?? 60,
        createdAt: item.created_at,
      };

      // Load existing sets from DB
      const dbSets = await getExerciseSetsByItem(entryItemId);
      let exerciseSets: ExerciseSet[];

      if (dbSets.length > 0) {
        exerciseSets = dbSets.map((s: any) => ({
          id: s.id,
          entryItemId: s.entry_item_id,
          setNumber: s.set_number,
          reps: s.reps,
          weight: s.weight,
          completed: !!s.completed,
          completedAt: s.completed_at,
        }));
      } else {
        // Pre-populate from entry_item's sets/reps/load (default to 1 empty set)
        const numSets = parsedItem.sets || 1;
        const defaultReps = parsedItem.reps || 0;
        const defaultWeight = parsedItem.load || 0;
        exerciseSets = [];

        for (let i = 1; i <= numSets; i++) {
          const id = await createExerciseSet(entryItemId, i, defaultReps, defaultWeight);
          exerciseSets.push({
            id,
            entryItemId,
            setNumber: i,
            reps: defaultReps,
            weight: defaultWeight,
            completed: false,
          });
        }
      }

      // Load weight-per-side preference: first from entry_item, fallback to exercise preference
      let perSide = !!(item.weight_per_side);
      if (!perSide) {
        perSide = await getExerciseWeightPerSide(parsedItem.name);
      }

      set({
        currentItem: parsedItem,
        sets: exerciseSets,
        restTimerSeconds: parsedItem.restTimerSeconds ?? 60,
        notes: parsedItem.notes || '',
        weightPerSide: perSide,
        machineLoad: item.machine_load ?? 0,
        bodyweightMode: !!(item.bodyweight_mode),
        isometricMode: !!(item.isometric),
        timerActive: false,
        timerRemaining: 0,
      });
    } catch (error) {
      console.error('Load exercise error:', error);
    }
  },

  loadHistory: async (exerciseName: string, userId: number): Promise<void> => {
    try {
      const rawHistory = await getExerciseHistory(exerciseName, userId);
      const { currentItem } = get();

      const history: ExerciseHistory[] = rawHistory
        .filter((h: any) => h.id !== currentItem?.id)
        .map((h: any) => {
          const sets: ExerciseSet[] = (h.sets || []).map((s: any) => ({
            id: s.id,
            entryItemId: s.entry_item_id,
            setNumber: s.set_number,
            reps: s.reps,
            weight: s.weight,
            completed: !!s.completed,
            completedAt: s.completed_at,
          }));
          const totalVolume = sets.reduce((sum, s) => sum + s.reps * s.weight, 0);
          return {
            entryItemId: h.id,
            exerciseName: h.name,
            date: h.date,
            notes: h.notes,
            sets,
            totalVolume,
          };
        });

      set({ history });
    } catch (error) {
      console.error('Load history error:', error);
    }
  },

  addSet: async (): Promise<void> => {
    try {
      const { sets, currentItem } = get();
      if (!currentItem) return;

      const newNumber = sets.length + 1;
      const lastSet = sets[sets.length - 1];
      const reps = lastSet?.reps ?? currentItem.reps ?? 0;
      const weight = lastSet?.weight ?? currentItem.load ?? 0;

      const id = await createExerciseSet(currentItem.id, newNumber, reps, weight);
      const newSet: ExerciseSet = {
        id,
        entryItemId: currentItem.id,
        setNumber: newNumber,
        reps,
        weight,
        completed: false,
      };

      set((state) => ({ sets: [...state.sets, newSet] }));
    } catch (error) {
      console.error('Add set error:', error);
    }
  },

  removeSet: async (setId: number): Promise<void> => {
    try {
      await deleteExerciseSet(setId);
      set((state) => ({
        sets: state.sets
          .filter((s) => s.id !== setId)
          .map((s, i) => ({ ...s, setNumber: i + 1 })),
      }));
    } catch (error) {
      console.error('Remove set error:', error);
    }
  },

  updateSet: (setId: number, fields: { reps?: number; weight?: number }): void => {
    set((state) => ({
      sets: state.sets.map((s) =>
        s.id === setId ? { ...s, ...fields } : s
      ),
    }));
  },

  completeSet: async (setId: number): Promise<void> => {
    try {
      const now = new Date().toISOString();
      const { sets } = get();
      const setToComplete = sets.find((s) => s.id === setId);
      if (!setToComplete) return;

      // Persist current reps/weight + mark complete
      await updateExerciseSet(setId, {
        reps: setToComplete.reps,
        weight: setToComplete.weight,
        completed: 1,
        completed_at: now,
      });

      set((state) => ({
        sets: state.sets.map((s) =>
          s.id === setId ? { ...s, completed: true, completedAt: now } : s
        ),
        hasNewCompletions: true,
      }));

      // Auto-start rest timer if there are more incomplete sets
      const updatedSets = get().sets;
      const hasMore = updatedSets.some((s) => !s.completed);
      if (hasMore) {
        const { restTimerSeconds } = get();
        set({ timerRemaining: restTimerSeconds, timerActive: true });
      }
    } catch (error) {
      console.error('Complete set error:', error);
    }
  },

  uncompleteSet: async (setId: number): Promise<void> => {
    try {
      await updateExerciseSet(setId, { completed: 0, completed_at: null });
      set((state) => ({
        sets: state.sets.map((s) =>
          s.id === setId ? { ...s, completed: false, completedAt: undefined } : s
        ),
      }));
    } catch (error) {
      console.error('Uncomplete set error:', error);
    }
  },

  toggleWeightPerSide: async (): Promise<void> => {
    try {
      const { currentItem, weightPerSide } = get();
      if (!currentItem) return;
      const newValue = !weightPerSide;
      // Persist to entry_item and exercise preference
      await setEntryItemWeightPerSide(currentItem.id, newValue);
      await setExerciseWeightPerSide(currentItem.name, newValue);
      set({ weightPerSide: newValue });
    } catch (error) {
      console.error('Toggle weight per side error:', error);
    }
  },

  setMachineLoad: (value: number): void => {
    set({ machineLoad: value });
  },

  toggleBodyweightMode: (): void => {
    set((state) => ({ bodyweightMode: !state.bodyweightMode }));
  },

  toggleIsometricMode: (): void => {
    set((state) => {
      const newIsometric = !state.isometricMode;
      // When enabling isometric, auto-enable bodyweight mode
      if (newIsometric) {
        return { isometricMode: true, bodyweightMode: true };
      }
      return { isometricMode: false };
    });
  },

  setRestTimer: (seconds: number): void => {
    set({ restTimerSeconds: seconds });
  },

  tickTimer: (): void => {
    set((state) => {
      const next = state.timerRemaining - 1;
      if (next <= 0) {
        return { timerRemaining: 0, timerActive: false };
      }
      return { timerRemaining: next };
    });
  },

  startTimer: (): void => {
    const { restTimerSeconds } = get();
    set({ timerActive: true, timerRemaining: restTimerSeconds });
  },

  stopTimer: (): void => {
    set({ timerActive: false, timerRemaining: 0 });
  },

  saveNotes: async (notes: string): Promise<void> => {
    try {
      const { currentItem } = get();
      if (!currentItem) return;
      await updateEntryItem(currentItem.id, { notes });
      set({ notes });
    } catch (error) {
      console.error('Save notes error:', error);
    }
  },

  saveAllSets: async (bodyWeight?: number): Promise<void> => {
    try {
      const { sets, currentItem, notes, restTimerSeconds, weightPerSide, machineLoad, bodyweightMode, isometricMode } = get();
      if (!currentItem) return;

      for (const s of sets) {
        await updateExerciseSet(s.id, {
          reps: s.reps,
          weight: s.weight,
          completed: s.completed ? 1 : 0,
          completed_at: s.completedAt ?? null,
        });
      }

      const multiplier = weightPerSide ? 2 : 1;
      const extraWeight = machineLoad + (bodyweightMode && bodyWeight ? bodyWeight : 0);

      // Update the entry_item summary fields
      const db = await getDatabase();
      const completedSets = sets.filter((s) => s.completed);
      const completedCount = completedSets.length;
      const totalReps = completedSets.reduce((sum, s) => sum + s.reps, 0);
      const totalVolume = isometricMode ? 0 : completedSets.reduce((sum, s) => sum + s.reps * (s.weight * multiplier + extraWeight), 0);

      // Estimate calories using effective weight
      let estimatedCalories: number | null = null;
      if (bodyWeight && bodyWeight > 0) {
        if (isometricMode) {
          const estimate = estimateIsometricCaloriesFromSets(sets, bodyWeight);
          estimatedCalories = estimate.calories;
        } else {
          const effectiveSets = sets.map((s) => ({ ...s, weight: s.weight * multiplier + extraWeight }));
          const estimate = estimateCaloriesFromSets(effectiveSets, bodyWeight, restTimerSeconds);
          estimatedCalories = estimate.calories;
        }
      }

      // Update summary fields; never overwrite created_at (preserves scheduled order)
      // Only set confirmed_at when user completed new sets in this session
      const { hasNewCompletions } = get();
      if (hasNewCompletions) {
        const now = new Date().toISOString();
        await db.runAsync(
          `UPDATE entry_items SET sets = ?, reps = ?, load = ?, notes = ?, rest_timer_seconds = ?, calories = ?, machine_load = ?, bodyweight_mode = ?, isometric = ?, confirmed_at = ? WHERE id = ?`,
          [completedCount, totalReps, totalVolume, notes, restTimerSeconds, estimatedCalories, machineLoad || null, bodyweightMode ? 1 : 0, isometricMode ? 1 : 0, now, currentItem.id]
        );
      } else {
        await db.runAsync(
          `UPDATE entry_items SET sets = ?, reps = ?, load = ?, notes = ?, rest_timer_seconds = ?, calories = ?, machine_load = ?, bodyweight_mode = ?, isometric = ? WHERE id = ?`,
          [completedCount, totalReps, totalVolume, notes, restTimerSeconds, estimatedCalories, machineLoad || null, bodyweightMode ? 1 : 0, isometricMode ? 1 : 0, currentItem.id]
        );
      }
    } catch (error) {
      console.error('Save all sets error:', error);
    }
  },

  getTotalVolume: (): number => {
    const { sets } = get();
    return sets.reduce((sum, s) => sum + s.reps * s.weight, 0);
  },

  getEffectiveVolume: (bodyWeight?: number): number => {
    const { sets, weightPerSide, machineLoad, bodyweightMode, isometricMode } = get();
    if (isometricMode) return 0;
    const multiplier = weightPerSide ? 2 : 1;
    const extraWeight = machineLoad + (bodyweightMode && bodyWeight ? bodyWeight : 0);
    return sets.reduce((sum, s) => sum + s.reps * (s.weight * multiplier + extraWeight), 0);
  },

  getCompletedCount: (): number => {
    const { sets } = get();
    return sets.filter((s) => s.completed).length;
  },

  getCalorieEstimate: (bodyWeight: number): CalorieEstimate => {
    const { sets, restTimerSeconds, weightPerSide, machineLoad, bodyweightMode, isometricMode } = get();

    if (isometricMode) {
      return estimateIsometricCaloriesFromSets(sets, bodyWeight);
    }

    const multiplier = weightPerSide ? 2 : 1;
    const extraWeight = machineLoad + (bodyweightMode ? bodyWeight : 0);
    const effectiveSets = sets.map((s) => ({ ...s, weight: s.weight * multiplier + extraWeight }));
    return estimateCaloriesFromSets(effectiveSets, bodyWeight, restTimerSeconds);
  },

  cleanup: (): void => {
    set({
      currentItem: null,
      sets: [],
      restTimerSeconds: 60,
      notes: '',
      weightPerSide: false,
      machineLoad: 0,
      bodyweightMode: false,
      isometricMode: false,
      hasNewCompletions: false,
      timerActive: false,
      timerRemaining: 0,
      history: [],
    });
  },
}));
