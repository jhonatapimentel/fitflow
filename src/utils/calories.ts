// ---------------------------------------------------------------------------
// Exercise calorie estimation — Net Hybrid V1.0
// ---------------------------------------------------------------------------
//
// Model designed to avoid "double counting" of effort and load, providing
// more accurate estimates.
//
// FORMULA:
//   Total Kcal = Kcal_Base + Kcal_Trabalho
//
// 1. BASE (time component):
//    Kcal_Base = (MET_FIXED × 3.5 × bodyWeight_kg × duration_min) / 200
//    MET_FIXED = 2.5 (metabolic cost of being active, no intensity variance)
//
// 2. WORK (mechanical component):
//    Kcal_Trabalho = Volume_Total × VOLUME_FACTOR
//    Volume_Total = Σ (reps × load_kg)
//    VOLUME_FACTOR = 0.012 kcal per kg of volume
//
//    For bodyweight exercises: load = user's body weight
//
// 3. FINAL = Kcal_Base + Kcal_Trabalho
//
// Intensity classification is kept for UI display only (light/moderate/heavy
// labels) but does NOT affect the calorie calculation.
//
// Duration estimation:
//   time_per_set = reps × 3 seconds (average rep tempo)
//   total_duration = sets × (time_per_set + rest_seconds)
// ---------------------------------------------------------------------------

export type IntensityLevel = 'light' | 'moderate' | 'heavy';

export interface CalorieEstimate {
  calories: number;
  intensity: IntensityLevel;
  met: number;
  durationMinutes: number;
}

const MET_VALUES: Record<IntensityLevel, number> = {
  light: 3.5,
  moderate: 5.0,
  heavy: 6.0,
};

// Net Hybrid V1.0: fixed MET for base calculation (no intensity variance)
const MET_FIXED = 2.5;

const SECONDS_PER_REP = 3;
const VOLUME_FACTOR = 0.012; // kcal per kg of total volume lifted (Net Hybrid V1.0)

export function getIntensity(exerciseLoad: number, bodyWeight: number): IntensityLevel {
  if (bodyWeight <= 0 || exerciseLoad <= 0) return 'light';
  const ratio = exerciseLoad / bodyWeight;
  if (ratio >= 0.7) return 'heavy';
  if (ratio >= 0.3) return 'moderate';
  return 'light';
}

export function estimateExerciseDuration(
  sets: number,
  reps: number,
  restSeconds: number = 60
): number {
  const timePerSet = reps * SECONDS_PER_REP;
  // Last set has no rest
  const totalSeconds = sets * timePerSet + Math.max(0, sets - 1) * restSeconds;
  return totalSeconds / 60;
}

export function estimateCalories(
  sets: number,
  reps: number,
  load: number,
  bodyWeight: number,
  restSeconds: number = 60
): CalorieEstimate {
  // Intensity kept for UI display only
  const intensity = getIntensity(load, bodyWeight);
  const durationMinutes = estimateExerciseDuration(sets, reps, restSeconds);

  // For bodyweight exercises (load=0), use body weight as load
  const effectiveLoad = load > 0 ? load : bodyWeight;

  // Net Hybrid V1.0: fixed MET base + volume work
  const baseCal = (MET_FIXED * 3.5 * bodyWeight * durationMinutes) / 200;
  const volume = sets * reps * effectiveLoad;
  const volumeCal = volume * VOLUME_FACTOR;

  const calories = Math.round(baseCal + volumeCal);

  return { calories, intensity, met: MET_FIXED, durationMinutes };
}

export function estimateCaloriesFromSets(
  setsData: Array<{ reps: number; weight: number; completed: boolean }>,
  bodyWeight: number,
  restSeconds: number = 60
): CalorieEstimate {
  const completedSets = setsData.filter((s) => s.completed);
  if (completedSets.length === 0) {
    return { calories: 0, intensity: 'light', met: MET_FIXED, durationMinutes: 0 };
  }

  const maxWeight = Math.max(...completedSets.map((s) => s.weight));
  const totalReps = completedSets.reduce((sum, s) => sum + s.reps, 0);
  const avgReps = Math.round(totalReps / completedSets.length);

  // Intensity kept for UI display only
  const intensity = getIntensity(maxWeight, bodyWeight);
  const durationMinutes = estimateExerciseDuration(completedSets.length, avgReps, restSeconds);

  // Net Hybrid V1.0: fixed MET base + volume work
  const baseCal = (MET_FIXED * 3.5 * bodyWeight * durationMinutes) / 200;

  // For bodyweight exercises (weight=0), use body weight as load
  const totalVolume = completedSets.reduce(
    (sum, s) => sum + s.reps * (s.weight > 0 ? s.weight : bodyWeight),
    0
  );
  const volumeCal = totalVolume * VOLUME_FACTOR;

  const calories = Math.round(baseCal + volumeCal);

  return { calories, intensity, met: MET_FIXED, durationMinutes };
}

// ---------------------------------------------------------------------------
// Isometric exercise calorie estimation (plank, wall sit, etc.)
// ---------------------------------------------------------------------------
//
// Uses a fixed MET of 3.5 (static muscle engagement, no dynamic movement).
// Duration is the actual hold time in seconds, not reps × tempo.
// No volume component — isometric exercises don't produce mechanical work
// in the traditional sense.
//
// Formula: Kcal = (MET × 3.5 × bodyWeight_kg × duration_min) / 200
// ---------------------------------------------------------------------------

const ISOMETRIC_MET = 3.5;

export function estimateIsometricCaloriesFromSets(
  setsData: Array<{ reps: number; completed: boolean }>,
  bodyWeight: number,
): CalorieEstimate {
  const completedSets = setsData.filter((s) => s.completed);
  if (completedSets.length === 0) {
    return { calories: 0, intensity: 'light', met: ISOMETRIC_MET, durationMinutes: 0 };
  }

  // reps = seconds for isometric exercises
  const totalSeconds = completedSets.reduce((sum, s) => sum + s.reps, 0);
  const durationMinutes = totalSeconds / 60;

  const calories = Math.round((ISOMETRIC_MET * 3.5 * bodyWeight * durationMinutes) / 200);

  return { calories, intensity: 'moderate', met: ISOMETRIC_MET, durationMinutes };
}

// ---------------------------------------------------------------------------
// Cardio MET calculation with speed and incline
// ---------------------------------------------------------------------------

export type CardioType = 'walking' | 'running';

export interface CardioCalorieEstimate {
  calories: number;
  met: number;
  durationMinutes: number;
  intensity: IntensityLevel;
}

// Walking MET data points (speed in km/h)
const WALKING_MET_FLAT = [
  { speed: 3.2, met: 2.5 },
  { speed: 4.8, met: 3.3 },
  { speed: 5.6, met: 3.8 },
  { speed: 6.4, met: 5.0 },
];

// Running MET data points (speed in km/h)
const RUNNING_MET_FLAT = [
  { speed: 8.0, met: 8.3 },
  { speed: 9.7, met: 9.8 },
  { speed: 11.3, met: 11.0 },
  { speed: 12.9, met: 11.8 },
  { speed: 14.5, met: 12.8 },
  { speed: 16.0, met: 14.5 },
];

function lerp(x: number, x0: number, x1: number, y0: number, y1: number): number {
  if (x1 === x0) return y0;
  return y0 + (x - x0) * (y1 - y0) / (x1 - x0);
}

function interpolateFromTable(table: Array<{ speed: number; met: number }>, speed: number): number {
  if (speed <= table[0].speed) return table[0].met;
  if (speed >= table[table.length - 1].speed) return table[table.length - 1].met;
  for (let i = 0; i < table.length - 1; i++) {
    if (speed >= table[i].speed && speed <= table[i + 1].speed) {
      return lerp(speed, table[i].speed, table[i + 1].speed, table[i].met, table[i + 1].met);
    }
  }
  return table[table.length - 1].met;
}

export function getWalkingMet(speedKmh: number, inclinePercent: number): number {
  let baseMet = interpolateFromTable(WALKING_MET_FLAT, speedKmh);
  if (inclinePercent > 0) baseMet += inclinePercent * 0.45;
  return Math.max(baseMet, 1.0);
}

export function getRunningMet(speedKmh: number, inclinePercent: number): number {
  let baseMet = interpolateFromTable(RUNNING_MET_FLAT, speedKmh);
  if (inclinePercent > 0) baseMet += inclinePercent * 0.25;
  return Math.max(baseMet, 1.0);
}

export function getCardioMet(cardioType: CardioType, speedKmh: number, inclinePercent: number): number {
  return cardioType === 'walking'
    ? getWalkingMet(speedKmh, inclinePercent)
    : getRunningMet(speedKmh, inclinePercent);
}

export function getCardioIntensity(met: number): IntensityLevel {
  if (met >= 8) return 'heavy';
  if (met >= 4) return 'moderate';
  return 'light';
}

export function estimateCardioCalories(
  cardioType: CardioType,
  speedKmh: number,
  inclinePercent: number,
  durationMin: number,
  bodyWeightKg: number,
): CardioCalorieEstimate {
  const met = getCardioMet(cardioType, speedKmh, inclinePercent);
  const calories = Math.round((met * 3.5 * bodyWeightKg * durationMin) / 200);
  const intensity = getCardioIntensity(met);
  return { calories, met, durationMinutes: durationMin, intensity };
}
