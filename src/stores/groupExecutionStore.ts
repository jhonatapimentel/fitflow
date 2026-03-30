import { create } from 'zustand';
import { getDatabase } from '../db/database';
import {
  getExerciseGroupById,
  getEntryItemsByGroup,
  getExerciseSetsByItem,
  createExerciseSet,
  updateExerciseSet,
  deleteExerciseSet,
  updateEntryItem,
  getExerciseWeightPerSide,
  setExerciseWeightPerSide,
  setEntryItemWeightPerSide,
} from '../db/database';
import { EntryItem, ExerciseSet, ExerciseGroup } from '../types';
import { estimateCaloriesFromSets, estimateIsometricCaloriesFromSets, CalorieEstimate } from '../utils/calories';

interface ExerciseState {
  item: EntryItem;
  sets: ExerciseSet[];
  notes: string;
}

interface GroupExecutionState {
  group: ExerciseGroup | null;
  exerciseStates: Map<number, ExerciseState>;
  weightPerSideMap: Map<number, boolean>;
  machineLoadMap: Map<number, number>;
  bodyweightModeMap: Map<number, boolean>;
  isometricMap: Map<number, boolean>;
  hasNewCompletions: boolean;

  // Round tracking
  currentRound: number;
  currentExerciseIndex: number;
  totalRounds: number;

  // Shared rest timer (only between rounds)
  restTimerSeconds: number;
  timerActive: boolean;
  timerRemaining: number;

  // Actions
  loadGroup: (groupId: number) => Promise<void>;

  // Weight per side toggle
  toggleWeightPerSide: (entryItemId: number) => Promise<void>;
  setMachineLoad: (entryItemId: number, value: number) => void;
  toggleBodyweightMode: (entryItemId: number) => void;
  toggleIsometricMode: (entryItemId: number) => void;

  // Round operations (affects all exercises)
  addRound: () => Promise<void>;
  removeRound: () => Promise<void>;

  // Set operations (scoped to a specific exercise)
  updateSet: (entryItemId: number, setId: number, fields: { reps?: number; weight?: number }) => void;
  completeSet: (entryItemId: number, setId: number) => Promise<void>;
  uncompleteSet: (entryItemId: number, setId: number) => Promise<void>;
  addSet: (entryItemId: number) => Promise<void>;
  removeSet: (entryItemId: number, setId: number) => Promise<void>;

  // Timer
  setRestTimer: (seconds: number) => void;
  tickTimer: () => void;
  startTimer: () => void;
  stopTimer: () => void;

  saveNotes: (entryItemId: number, notes: string) => Promise<void>;
  saveAll: (bodyWeight?: number) => Promise<void>;

  // Computed helpers
  getTotalVolume: (bodyWeight?: number) => number;
  getCompletedSetsCount: (entryItemId: number) => number;
  getTotalSetsCount: (entryItemId: number) => number;
  getAllCompletedCount: () => number;
  getAllSetsCount: () => number;
  getGroupCalorieEstimate: (bodyWeight: number) => CalorieEstimate;

  cleanup: () => void;
}

export const useGroupExecutionStore = create<GroupExecutionState>((set, get) => ({
  group: null,
  exerciseStates: new Map(),
  weightPerSideMap: new Map(),
  machineLoadMap: new Map(),
  bodyweightModeMap: new Map(),
  isometricMap: new Map(),
  hasNewCompletions: false,
  currentRound: 1,
  currentExerciseIndex: 0,
  totalRounds: 3,
  restTimerSeconds: 60,
  timerActive: false,
  timerRemaining: 0,

  loadGroup: async (groupId: number): Promise<void> => {
    try {
      const rawGroup = await getExerciseGroupById(groupId);
      if (!rawGroup) return;

      const rawItems = await getEntryItemsByGroup(groupId);
      const exerciseStates = new Map<number, ExerciseState>();
      let maxSets = 0;

      const parsedItems: EntryItem[] = [];

      for (const raw of rawItems) {
        const item: EntryItem = {
          id: raw.id,
          entryId: raw.entry_id,
          kind: raw.kind,
          name: raw.name,
          sets: raw.sets,
          reps: raw.reps,
          load: raw.load,
          machineLoad: raw.machine_load,
          notes: raw.notes,
          imagePath: raw.image_path,
          restTimerSeconds: raw.rest_timer_seconds ?? 60,
          groupId: raw.group_id,
          createdAt: raw.created_at,
        };

        // Load existing sets from DB
        const dbSets = await getExerciseSetsByItem(item.id);
        let sets: ExerciseSet[];

        if (dbSets.length > 0) {
          sets = dbSets.map((s: any) => ({
            id: s.id,
            entryItemId: s.entry_item_id,
            setNumber: s.set_number,
            reps: s.reps,
            weight: s.weight,
            completed: !!s.completed,
            completedAt: s.completed_at,
          }));
        } else {
          // Pre-populate from entry_item (default to 1 empty set)
          const numSets = item.sets || 1;
          const defaultReps = item.reps || 0;
          const defaultWeight = item.load || 0;
          sets = [];

          for (let i = 1; i <= numSets; i++) {
            const id = await createExerciseSet(item.id, i, defaultReps, defaultWeight);
            sets.push({
              id,
              entryItemId: item.id,
              setNumber: i,
              reps: defaultReps,
              weight: defaultWeight,
              completed: false,
            });
          }
        }

        if (sets.length > maxSets) maxSets = sets.length;

        exerciseStates.set(item.id, {
          item,
          sets,
          notes: item.notes || '',
        });

        parsedItems.push(item);
      }

      // Load per-item preferences
      const perSideMap = new Map<number, boolean>();
      const mlMap = new Map<number, number>();
      const bwMap = new Map<number, boolean>();
      const isoMap = new Map<number, boolean>();
      for (const item of parsedItems) {
        const rawItem = rawItems.find((r: any) => r.id === item.id);
        let perSide = !!(rawItem?.weight_per_side);
        if (!perSide) {
          perSide = await getExerciseWeightPerSide(item.name);
        }
        perSideMap.set(item.id, perSide);
        mlMap.set(item.id, rawItem?.machine_load ?? 0);
        bwMap.set(item.id, !!(rawItem?.bodyweight_mode));
        isoMap.set(item.id, !!(rawItem?.isometric));
      }

      const group: ExerciseGroup = {
        id: rawGroup.id,
        entryId: rawGroup.entry_id,
        groupType: rawGroup.group_type,
        restTimerSeconds: rawGroup.rest_timer_seconds ?? 60,
        createdAt: rawGroup.created_at,
        items: parsedItems,
      };

      set({
        group,
        exerciseStates,
        weightPerSideMap: perSideMap,
        machineLoadMap: mlMap,
        bodyweightModeMap: bwMap,
        isometricMap: isoMap,
        currentRound: 1,
        currentExerciseIndex: 0,
        totalRounds: maxSets,
        restTimerSeconds: group.restTimerSeconds,
        timerActive: false,
        timerRemaining: 0,
      });
    } catch (error) {
      console.error('Load group error:', error);
    }
  },

  toggleWeightPerSide: async (entryItemId: number): Promise<void> => {
    try {
      const { weightPerSideMap, exerciseStates } = get();
      const current = weightPerSideMap.get(entryItemId) ?? false;
      const newValue = !current;
      const es = exerciseStates.get(entryItemId);

      await setEntryItemWeightPerSide(entryItemId, newValue);
      if (es) {
        await setExerciseWeightPerSide(es.item.name, newValue);
      }

      const newMap = new Map(weightPerSideMap);
      newMap.set(entryItemId, newValue);
      set({ weightPerSideMap: newMap });
    } catch (error) {
      console.error('Toggle weight per side error:', error);
    }
  },

  setMachineLoad: (entryItemId: number, value: number): void => {
    const newMap = new Map(get().machineLoadMap);
    newMap.set(entryItemId, value);
    set({ machineLoadMap: newMap });
  },

  toggleBodyweightMode: (entryItemId: number): void => {
    const newMap = new Map(get().bodyweightModeMap);
    newMap.set(entryItemId, !(newMap.get(entryItemId) ?? false));
    set({ bodyweightModeMap: newMap });
  },

  toggleIsometricMode: (entryItemId: number): void => {
    const isoMap = new Map(get().isometricMap);
    const newValue = !(isoMap.get(entryItemId) ?? false);
    isoMap.set(entryItemId, newValue);
    // When enabling isometric, auto-enable bodyweight mode
    if (newValue) {
      const bwMap = new Map(get().bodyweightModeMap);
      bwMap.set(entryItemId, true);
      set({ isometricMap: isoMap, bodyweightModeMap: bwMap });
    } else {
      set({ isometricMap: isoMap });
    }
  },

  addRound: async (): Promise<void> => {
    try {
      const { group, exerciseStates, totalRounds } = get();
      if (!group) return;

      const newMap = new Map(exerciseStates);

      for (const item of group.items) {
        const es = newMap.get(item.id);
        if (!es) continue;

        const newNumber = es.sets.length + 1;
        const lastSet = es.sets[es.sets.length - 1];
        const reps = lastSet?.reps ?? item.reps ?? 0;
        const weight = lastSet?.weight ?? item.load ?? 0;

        const id = await createExerciseSet(item.id, newNumber, reps, weight);
        const newSet: ExerciseSet = {
          id,
          entryItemId: item.id,
          setNumber: newNumber,
          reps,
          weight,
          completed: false,
        };

        newMap.set(item.id, { ...es, sets: [...es.sets, newSet] });
      }

      set({ exerciseStates: newMap, totalRounds: totalRounds + 1 });
    } catch (error) {
      console.error('Add round error:', error);
    }
  },

  removeRound: async (): Promise<void> => {
    try {
      const { group, exerciseStates, totalRounds } = get();
      if (!group || totalRounds <= 1) return;

      const newMap = new Map(exerciseStates);

      for (const item of group.items) {
        const es = newMap.get(item.id);
        if (!es || es.sets.length === 0) continue;

        // Remove the last set
        const lastSet = es.sets[es.sets.length - 1];
        await deleteExerciseSet(lastSet.id);
        newMap.set(item.id, { ...es, sets: es.sets.slice(0, -1) });
      }

      set({ exerciseStates: newMap, totalRounds: totalRounds - 1 });
    } catch (error) {
      console.error('Remove round error:', error);
    }
  },

  updateSet: (entryItemId: number, setId: number, fields: { reps?: number; weight?: number }): void => {
    set((state) => {
      const newMap = new Map(state.exerciseStates);
      const exState = newMap.get(entryItemId);
      if (!exState) return state;
      newMap.set(entryItemId, {
        ...exState,
        sets: exState.sets.map((s) => (s.id === setId ? { ...s, ...fields } : s)),
      });
      return { exerciseStates: newMap };
    });
  },

  completeSet: async (entryItemId: number, setId: number): Promise<void> => {
    try {
      const { exerciseStates, group } = get();
      const exState = exerciseStates.get(entryItemId);
      if (!exState || !group) return;

      const setToComplete = exState.sets.find((s) => s.id === setId);
      if (!setToComplete) return;

      const now = new Date().toISOString();
      await updateExerciseSet(setId, {
        reps: setToComplete.reps,
        weight: setToComplete.weight,
        completed: 1,
        completed_at: now,
      });

      set((state) => {
        const newMap = new Map(state.exerciseStates);
        const es = newMap.get(entryItemId)!;
        newMap.set(entryItemId, {
          ...es,
          sets: es.sets.map((s) => (s.id === setId ? { ...s, completed: true, completedAt: now } : s)),
        });

        // Check if the current round is complete for ALL exercises
        const items = state.group!.items;
        const lastItemId = items[items.length - 1].id;
        const isLastExercise = entryItemId === lastItemId;

        let shouldStartTimer = false;
        if (isLastExercise) {
          // Check if all exercises have this round's set completed
          let roundComplete = true;
          for (const item of items) {
            const es2 = newMap.get(item.id);
            if (!es2) { roundComplete = false; break; }
            // Find the set for current round
            const roundSet = es2.sets[state.currentRound - 1];
            if (roundSet && !roundSet.completed) { roundComplete = false; break; }
          }
          if (roundComplete && state.currentRound < state.totalRounds) {
            shouldStartTimer = true;
          }
        }

        return {
          exerciseStates: newMap,
          hasNewCompletions: true,
          ...(shouldStartTimer
            ? { timerActive: true, timerRemaining: state.restTimerSeconds, currentRound: state.currentRound + 1, currentExerciseIndex: 0 }
            : {}),
        };
      });
    } catch (error) {
      console.error('Complete set error:', error);
    }
  },

  uncompleteSet: async (entryItemId: number, setId: number): Promise<void> => {
    try {
      await updateExerciseSet(setId, { completed: 0, completed_at: null });
      set((state) => {
        const newMap = new Map(state.exerciseStates);
        const exState = newMap.get(entryItemId);
        if (!exState) return state;
        newMap.set(entryItemId, {
          ...exState,
          sets: exState.sets.map((s) => (s.id === setId ? { ...s, completed: false, completedAt: undefined } : s)),
        });
        return { exerciseStates: newMap };
      });
    } catch (error) {
      console.error('Uncomplete set error:', error);
    }
  },

  addSet: async (entryItemId: number): Promise<void> => {
    try {
      const { exerciseStates } = get();
      const exState = exerciseStates.get(entryItemId);
      if (!exState) return;

      const newNumber = exState.sets.length + 1;
      const lastSet = exState.sets[exState.sets.length - 1];
      const reps = lastSet?.reps ?? exState.item.reps ?? 0;
      const weight = lastSet?.weight ?? exState.item.load ?? 0;

      const id = await createExerciseSet(entryItemId, newNumber, reps, weight);
      const newSet: ExerciseSet = {
        id,
        entryItemId,
        setNumber: newNumber,
        reps,
        weight,
        completed: false,
      };

      set((state) => {
        const newMap = new Map(state.exerciseStates);
        const es = newMap.get(entryItemId)!;
        newMap.set(entryItemId, { ...es, sets: [...es.sets, newSet] });
        // Update total rounds if needed
        const maxSets = Math.max(...Array.from(newMap.values()).map((v) => v.sets.length));
        return { exerciseStates: newMap, totalRounds: maxSets };
      });
    } catch (error) {
      console.error('Add set error:', error);
    }
  },

  removeSet: async (entryItemId: number, setId: number): Promise<void> => {
    try {
      await deleteExerciseSet(setId);
      set((state) => {
        const newMap = new Map(state.exerciseStates);
        const es = newMap.get(entryItemId)!;
        newMap.set(entryItemId, {
          ...es,
          sets: es.sets.filter((s) => s.id !== setId).map((s, i) => ({ ...s, setNumber: i + 1 })),
        });
        const maxSets = Math.max(...Array.from(newMap.values()).map((v) => v.sets.length));
        return { exerciseStates: newMap, totalRounds: maxSets };
      });
    } catch (error) {
      console.error('Remove set error:', error);
    }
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

  saveNotes: async (entryItemId: number, notes: string): Promise<void> => {
    try {
      await updateEntryItem(entryItemId, { notes });
      set((state) => {
        const newMap = new Map(state.exerciseStates);
        const es = newMap.get(entryItemId);
        if (!es) return state;
        newMap.set(entryItemId, { ...es, notes });
        return { exerciseStates: newMap };
      });
    } catch (error) {
      console.error('Save notes error:', error);
    }
  },

  saveAll: async (bodyWeight?: number): Promise<void> => {
    try {
      const { exerciseStates, restTimerSeconds, weightPerSideMap, machineLoadMap, bodyweightModeMap, isometricMap } = get();
      const db = await getDatabase();

      for (const [id, exState] of exerciseStates) {
        for (const s of exState.sets) {
          await updateExerciseSet(s.id, {
            reps: s.reps,
            weight: s.weight,
            completed: s.completed ? 1 : 0,
            completed_at: s.completedAt ?? null,
          });
        }

        const isoMode = isometricMap.get(id) ?? false;
        const multiplier = weightPerSideMap.get(id) ? 2 : 1;
        const ml = machineLoadMap.get(id) ?? 0;
        const bwMode = bodyweightModeMap.get(id) ?? false;
        const extraWeight = ml + (bwMode && bodyWeight ? bodyWeight : 0);

        // Update entry_item summary
        const completedSets = exState.sets.filter((s) => s.completed);
        const completedCount = completedSets.length;
        const totalReps = completedSets.reduce((sum, s) => sum + s.reps, 0);
        const totalVolume = isoMode ? 0 : completedSets.reduce((sum, s) => sum + s.reps * (s.weight * multiplier + extraWeight), 0);

        let estimatedCalories: number | null = null;
        if (bodyWeight && bodyWeight > 0) {
          if (isoMode) {
            const estimate = estimateIsometricCaloriesFromSets(exState.sets, bodyWeight);
            estimatedCalories = estimate.calories;
          } else {
            const effectiveSets = exState.sets.map((s) => ({ ...s, weight: s.weight * multiplier + extraWeight }));
            const estimate = estimateCaloriesFromSets(effectiveSets, bodyWeight, restTimerSeconds);
            estimatedCalories = estimate.calories;
          }
        }

        if (get().hasNewCompletions) {
          const now = new Date().toISOString();
          await db.runAsync(
            `UPDATE entry_items SET sets = ?, reps = ?, load = ?, notes = ?, rest_timer_seconds = ?, calories = ?, machine_load = ?, bodyweight_mode = ?, isometric = ?, confirmed_at = ? WHERE id = ?`,
            [completedCount, totalReps, totalVolume, exState.notes, restTimerSeconds, estimatedCalories, ml || null, bwMode ? 1 : 0, isoMode ? 1 : 0, now, exState.item.id]
          );
        } else {
          await db.runAsync(
            `UPDATE entry_items SET sets = ?, reps = ?, load = ?, notes = ?, rest_timer_seconds = ?, calories = ?, machine_load = ?, bodyweight_mode = ?, isometric = ? WHERE id = ?`,
            [completedCount, totalReps, totalVolume, exState.notes, restTimerSeconds, estimatedCalories, ml || null, bwMode ? 1 : 0, isoMode ? 1 : 0, exState.item.id]
          );
        }
      }
    } catch (error) {
      console.error('Save all error:', error);
    }
  },

  getTotalVolume: (bodyWeight?: number): number => {
    const { exerciseStates, weightPerSideMap, machineLoadMap, bodyweightModeMap, isometricMap } = get();
    let total = 0;
    for (const [id, es] of exerciseStates) {
      if (isometricMap.get(id)) continue; // isometric has no volume
      const multiplier = weightPerSideMap.get(id) ? 2 : 1;
      const ml = machineLoadMap.get(id) ?? 0;
      const bwMode = bodyweightModeMap.get(id) ?? false;
      const extraWeight = ml + (bwMode && bodyWeight ? bodyWeight : 0);
      total += es.sets.reduce((sum, s) => sum + s.reps * (s.weight * multiplier + extraWeight), 0);
    }
    return total;
  },

  getCompletedSetsCount: (entryItemId: number): number => {
    const { exerciseStates } = get();
    const es = exerciseStates.get(entryItemId);
    if (!es) return 0;
    return es.sets.filter((s) => s.completed).length;
  },

  getTotalSetsCount: (entryItemId: number): number => {
    const { exerciseStates } = get();
    const es = exerciseStates.get(entryItemId);
    if (!es) return 0;
    return es.sets.length;
  },

  getAllCompletedCount: (): number => {
    const { exerciseStates } = get();
    let total = 0;
    for (const [, es] of exerciseStates) {
      total += es.sets.filter((s) => s.completed).length;
    }
    return total;
  },

  getAllSetsCount: (): number => {
    const { exerciseStates } = get();
    let total = 0;
    for (const [, es] of exerciseStates) {
      total += es.sets.length;
    }
    return total;
  },

  getGroupCalorieEstimate: (bodyWeight: number): CalorieEstimate => {
    const { exerciseStates, restTimerSeconds, weightPerSideMap, machineLoadMap, bodyweightModeMap, isometricMap } = get();
    let totalCalories = 0;
    let totalDuration = 0;
    let maxIntensity: 'light' | 'moderate' | 'heavy' = 'light';
    let maxMet = 3.5;

    for (const [id, es] of exerciseStates) {
      let estimate: CalorieEstimate;
      if (isometricMap.get(id)) {
        estimate = estimateIsometricCaloriesFromSets(es.sets, bodyWeight);
      } else {
        const multiplier = weightPerSideMap.get(id) ? 2 : 1;
        const ml = machineLoadMap.get(id) ?? 0;
        const bwMode = bodyweightModeMap.get(id) ?? false;
        const extraWeight = ml + (bwMode ? bodyWeight : 0);
        const effectiveSets = es.sets.map((s) => ({ ...s, weight: s.weight * multiplier + extraWeight }));
        estimate = estimateCaloriesFromSets(effectiveSets, bodyWeight, restTimerSeconds);
      }
      totalCalories += estimate.calories;
      totalDuration += estimate.durationMinutes;
      if (estimate.met > maxMet) {
        maxMet = estimate.met;
        maxIntensity = estimate.intensity;
      }
    }

    return {
      calories: totalCalories,
      intensity: maxIntensity,
      met: maxMet,
      durationMinutes: totalDuration,
    };
  },

  cleanup: (): void => {
    set({
      group: null,
      exerciseStates: new Map(),
      weightPerSideMap: new Map(),
      machineLoadMap: new Map(),
      bodyweightModeMap: new Map(),
      isometricMap: new Map(),
      hasNewCompletions: false,
      currentRound: 1,
      currentExerciseIndex: 0,
      totalRounds: 3,
      restTimerSeconds: 60,
      timerActive: false,
      timerRemaining: 0,
    });
  },
}));
