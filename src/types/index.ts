export interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  height?: number;
  createdAt: string;
}

export type CardioType = 'walking' | 'running';

export interface CardioData {
  type: 'cardio';
  cardioType: CardioType;
  durationMin: number;
  distanceKm?: number;
  speedKmh: number;
  inclinePercent: number;
  met: number;
  userNotes?: string;
}

export interface BodyRecord {
  id: number;
  userId: number;
  weight: number;
  bodyFat?: number;
  bmi?: number;
  date: string;
}

export interface DayEntry {
  id: number;
  userId: number;
  date: string;
  type: 'freestyle' | 'workout';
  completed: boolean;
}

export type GroupType = 'biset' | 'triset';

export interface ExerciseGroup {
  id: number;
  entryId: number;
  groupType: GroupType;
  restTimerSeconds: number;
  createdAt: string;
  items: EntryItem[];
}

export interface FoodItem {
  name: string;
  calories: number;
  grams?: number;
  kcalPer100g?: number;
}

export interface EntryItem {
  id: number;
  entryId: number;
  kind: 'exercise' | 'meal';
  name: string;
  sets?: number;
  reps?: number;
  load?: number;
  machineLoad?: number;
  foods?: FoodItem[];
  calories?: number;
  notes?: string;
  imagePath?: string;
  restTimerSeconds?: number;
  groupId?: number;
  weightPerSide?: boolean;
  bodyweightMode?: boolean;
  isometric?: boolean;
  confirmedAt?: string;
  createdAt: string;
}

export interface ExerciseSet {
  id: number;
  entryItemId: number;
  setNumber: number;
  reps: number;
  weight: number;
  completed: boolean;
  completedAt?: string;
}

export interface ExerciseHistory {
  entryItemId: number;
  exerciseName: string;
  date: string;
  notes?: string;
  sets: ExerciseSet[];
  totalVolume: number;
}

export interface PlanExercise {
  id: number;
  planId: number;
  name: string;
  sets: number;
  reps: number;
  load?: number;
  day?: string;
  groupTag?: string;
  scheduledTime?: string;
}

export interface WorkoutPlan {
  id: number;
  userId: number;
  name: string;
  days: string[];
  exercises: PlanExercise[];
  isPreset: boolean;
}

export interface DietMeal {
  id: number;
  planId: number;
  name: string;
  foods: string[];
  calories?: number;
  scheduledTime?: string;
  day?: string;
}

export interface DietPlan {
  id: number;
  userId: number;
  name: string;
  days?: string[];
  meals: DietMeal[];
  totalCalories: number;
  isPreset: boolean;
}
